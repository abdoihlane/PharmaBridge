const express = require('express');
const auth = require('../middleware/auth');
const { all, asyncRoute } = require('../lib/sqlite');
const { courses } = require('../data/courses.json');
const router = express.Router();

router.use(auth);

router.post('/', (req, res) => {
  res.status(405).set('Allow', 'GET').json({ error: 'Submit answers through an exam attempt instead' });
});

router.get('/', asyncRoute(async (req, res) => {
  const [legacy, attempts] = await Promise.all([
    all(`SELECT id, exam_id, exam_title, score, total_questions, passed,
                strftime('%Y-%m-%dT%H:%M:%fZ', submitted_at) AS submitted_at
         FROM exam_results WHERE user_id = ?`, req.userId),
    all(`SELECT id, result_json FROM exam_attempts
         WHERE user_id = ? AND submitted_at IS NOT NULL`, req.userId),
  ]);
  const scored = attempts.map(({ id, result_json }) => {
    const r = JSON.parse(result_json);
    return {
      id, exam_id: r.examId, exam_title: r.examTitle, score: r.score,
      correct_count: r.correct, total_questions: r.total, passed: r.passed,
      submitted_at: r.submittedAt, verified: true,
    };
  });
  res.json([...scored, ...legacy.map(row => ({ ...row, verified: false }))]
    .sort((a, b) => (b.submitted_at || '').localeCompare(a.submitted_at || '')));
}));

router.get('/progress', asyncRoute(async (req, res) => {
  const rows = await all(`SELECT result_json FROM exam_attempts
       WHERE user_id = ? AND submitted_at IS NOT NULL`, req.userId);
  const totals = new Map();
  for (const { result_json } of rows) {
    for (const { lessonId, correct, total } of JSON.parse(result_json).topics) {
      const counts = totals.get(lessonId) || { correct: 0, total: 0 };
      counts.correct += correct;
      counts.total += total;
      totals.set(lessonId, counts);
    }
  }
  const topics = courses.flatMap(course => course.lessons.map(lesson => {
    const counts = totals.get(lesson.id) || { correct: 0, total: 0 };
    return { lessonId: lesson.id, title: lesson.title, ...counts };
  }));
  res.json({ attempts: rows.length, topics });
}));

module.exports = router;
