const express = require('express');
const { randomUUID } = require('node:crypto');
const { exams } = require('../data/exams.json');
const auth = require('../middleware/auth');
const { get, run, asyncRoute } = require('../lib/sqlite');
const router = express.Router();

function summary(exam) {
  return {
    id: exam.id,
    title: exam.title,
    description: exam.description,
    duration: exam.duration,
    passingScore: exam.passingScore,
    questionCount: exam.questions.length,
  };
}

function optionalAuth(req, res, next) {
  // Record arrival after parsing the complete body, before account/database lookups.
  req.receivedAt = Date.now();
  if (req.headers.authorization !== undefined) return auth(req, res, next);
  next();
}

router.get('/', (req, res) => {
  res.json({ exams: exams.map(summary) });
});

router.post('/:examId/attempts', optionalAuth, asyncRoute(async (req, res) => {
  if (Array.isArray(req.body)) return res.status(400).json({ error:'Expected a JSON object' });
  const exam = exams.find(candidate => candidate.id === req.params.examId);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const now = Date.now();
  // Drop old anonymous practice and unfinished attempts; keep signed-in results.
  await run(`DELETE FROM exam_attempts WHERE expires_at < ?
    AND (user_id IS NULL OR submitted_at IS NULL)`, now - 86400000);
  const attemptId = randomUUID();
  const expiresAt = now + exam.duration * 60000;
  await run(`INSERT INTO exam_attempts (id, user_id, exam_id, exam_snapshot, expires_at)
             VALUES (?, ?, ?, ?, ?)`, attemptId, req.userId ?? null, exam.id, JSON.stringify(exam), expiresAt);
  res.status(201).json(attemptView(attemptId, expiresAt, req.userId != null, exam));
}));

function attemptView(attemptId, expiresAt, savedToAccount, exam) {
  return {
    attemptId, expiresAt, serverTime: Date.now(), savedToAccount,
    exam: {
      ...summary(exam),
      questions: exam.questions.map(({ question, options }) => ({ question, options })),
    },
  };
}

router.get('/attempts/:attemptId', optionalAuth, asyncRoute(async (req, res) => {
  const row = await get('SELECT * FROM exam_attempts WHERE id = ? AND user_id IS ?',
    req.params.attemptId, req.userId ?? null);
  if (!row) return res.status(404).json({ error: 'Attempt not found' });
  if (row.result_json) return res.json({ result: JSON.parse(row.result_json) });
  if (Date.now() >= row.expires_at) {
    return res.status(410).json({ error: 'Time is up. Start a new attempt to try again.' });
  }
  res.json(attemptView(row.id, row.expires_at, row.user_id !== null, JSON.parse(row.exam_snapshot)));
}));

router.post('/attempts/:attemptId/submit', optionalAuth, asyncRoute(async (req, res) => {
  const receivedAt = req.receivedAt;
  const owner = req.userId ?? null;
  const row = await get('SELECT * FROM exam_attempts WHERE id = ? AND user_id IS ?', req.params.attemptId, owner);
  if (!row) return res.status(404).json({ error: 'Attempt not found' });
  if (row.result_json) return res.json(JSON.parse(row.result_json)); // Same result on retry.
  if (row.expires_at <= receivedAt) return res.status(410).json({ error: 'Time is up. Start a new attempt to try again.' });

  const exam = JSON.parse(row.exam_snapshot);
  const { answers } = req.body || {};
  if (!Array.isArray(answers) || answers.length !== exam.questions.length ||
      !answers.every((choice, i) => choice === null ||
        (Number.isInteger(choice) && choice >= 0 && choice < exam.questions[i].options.length))) {
    return res.status(400).json({ error: 'Send one valid choice or null for every question' });
  }

  let correct = 0;
  const topics = new Map();
  exam.questions.forEach((q, i) => {
    const isCorrect = answers[i] === q.correct;
    if (isCorrect) correct++;
    if (!q.lessonId) return;
    const topic = topics.get(q.lessonId) || { lessonId: q.lessonId, correct: 0, total: 0 };
    topic.total++;
    if (isCorrect) topic.correct++;
    topics.set(q.lessonId, topic);
  });
  const total = exam.questions.length;
  const score = Math.round(100 * correct / total);
  const result = {
    examId: exam.id,
    examTitle: exam.title,
    correct,
    total,
    score,
    passed: correct * 100 >= exam.passingScore * total,
    passingScore: exam.passingScore,
    saved: owner !== null,
    submittedAt: new Date(receivedAt).toISOString(),
    topics: [...topics.values()],
  };

  // One atomic write to persist both the result and topic counts. No duplicate
  // history rows, even if two submissions reach this attempt at the same time.
  const updated = await run(`UPDATE exam_attempts SET submitted_at = ?, result_json = ?
      WHERE id = ? AND user_id IS ? AND result_json IS NULL AND expires_at > ?`,
    receivedAt, JSON.stringify(result), row.id, owner, receivedAt);
  if (!updated) {
    const existing = await get('SELECT result_json FROM exam_attempts WHERE id = ? AND user_id IS ?', row.id, owner);
    if (existing?.result_json) return res.json(JSON.parse(existing.result_json));
    return res.status(410).json({ error: 'This attempt is no longer available.' });
  }
  res.json(result);
}));

module.exports = router;
