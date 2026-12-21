
let exam, attempt, deadline, timerInterval, payload, pending = false;
const userAnswers = {};
const token = localStorage.getItem('token');
const headers = { 'Content-Type': 'application/json' };
if (token) headers.Authorization = 'Bearer ' + token;
const examId = new URLSearchParams(location.search).get('id');
const draftKey = quizDraftKey(examId);
const button = document.getElementById('submit-btn');
const status = document.getElementById('submit-status');

(async function init() {
  if (!examId) return showError('Select an exam from the catalog first.');
  try {
    const draft = readQuizDraft(examId);
    const res = draft?.attemptId
      ? await fetch('/api/exams/attempts/' + encodeURIComponent(draft.attemptId), { headers })
      : await fetch('/api/exams/' + encodeURIComponent(examId) + '/attempts', { method: 'POST', headers });
    if (res.status === 401 || res.status === 403) {
      localStorage.removeItem('token');
      clearDraft();
      return showError('Your session expired. Sign in again or return to the catalog to practice as a guest.');
    }
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 404 || res.status === 410) clearDraft();
      throw new Error(data.error || 'Could not start the exam.');
    }
    if (data.result) {
      document.getElementById('loading').classList.add('hidden');
      return showResult(data.result);
    }
    attempt = data;
    Object.assign(userAnswers, draft?.answers);
    exam = attempt.exam;
    const timing = performance.now();
    deadline = timing + Math.max(0, attempt.expiresAt - attempt.serverTime);
    document.title = exam.title + ' | PharmaBridge';
    renderExam();
    saveDraft();
    timerInterval = setInterval(updateTimerDisplay, 250);
    updateTimerDisplay();
  } catch (err) {
    showError(err.message);
  }
})();

/* ── Render ── */
function renderExam() {
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('exam-container').classList.remove('hidden');

  document.getElementById('exam-title').textContent = exam.title;
  document.getElementById('exam-desc').textContent = exam.description;
  document.getElementById('exam-question-count').textContent = exam.questions.length + ' questions';
  document.getElementById('exam-duration').textContent = exam.duration + ' min';
  document.getElementById('exam-passing').textContent = 'Pass: ' + exam.passingScore + '%';

  const form = document.getElementById('questions-form');
  form.innerHTML = '';

  exam.questions.forEach((q, idx) => {
    const card = document.createElement('fieldset');
    card.className = 'question';
    card.id = 'question-card-' + idx;

    let optionsHtml = '';
    q.options.forEach((opt, oi) => {
      const inputId = 'q' + idx + '_o' + oi;
      optionsHtml += `
        <label for="${inputId}">
        <input type="radio" id="${inputId}" name="q${idx}" value="${oi}"
          ${userAnswers[idx] === oi ? 'checked' : ''} onchange="selectAnswer(${idx}, ${oi})">
        <span>${escapeHtml(opt)}</span>
      </label>`;
    });
    card.innerHTML = `
      <legend><span class="term">Question ${idx + 1} <span class="answer-state"></span></span>${escapeHtml(q.question)}</legend>
      ${optionsHtml}`;
    form.appendChild(card);
  });
  updateCount();
}

function updateCount() {
  document.querySelectorAll('.answer-state').forEach((label, i) => {
    label.textContent = userAnswers[i] == null ? '· Unanswered' : '· ✓ Answer selected';
  });
  const missing = exam.questions.findIndex((_,i) => userAnswers[i] == null);
  const count = exam.questions.filter((_,i) => userAnswers[i] != null).length;
  document.querySelector('#count').textContent = count + ' of ' + exam.questions.length + ' answered';
  const jump = document.querySelector('#jump');
  jump.disabled = missing < 0;
  jump.textContent = missing < 0 ? 'All answered' : 'Unanswered · Q' + (missing+1);
  jump.onclick = () => {
    const field = document.getElementById('question-card-' + missing);
    field.querySelector('input').focus({preventScroll:true});
    field.scrollIntoView({block:'start'});
  };
  status.textContent = missing < 0 ? 'Ready to submit.' : (exam.questions.length-count) + ' unanswered. You can still submit.';
}

function selectAnswer(questionIndex, optionIndex) {
  userAnswers[questionIndex] = optionIndex;
  updateCount();
  saveDraft();
}

function saveDraft() {
  try { sessionStorage.setItem(draftKey, JSON.stringify({ attemptId: attempt.attemptId, answers: userAnswers })); } catch {}
}

function clearDraft() {
  try { sessionStorage.removeItem(draftKey); } catch {}
}

function updateTimerDisplay() {
  const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const display = [Math.floor(seconds / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const el = document.getElementById('timer');
  el.textContent = display;
  if (seconds <= 60) el.classList.add('urgent');
  if (!seconds) {
    clearInterval(timerInterval);
    // A pending or uncertain submission can still recover the original result.
    if (!payload) expireAttempt();
  }
}

function expireAttempt() {
  clearInterval(timerInterval);
  clearDraft();
  document.querySelector('#exam-container').classList.add('hidden');
  showError('Time is up. This attempt was not scored. Return to practice to start again.');
  document.querySelector('#error a').focus();
}

async function submitExam() {
  if (pending || (!payload && performance.now() >= deadline)) return;
  if (!payload) {
    payload = JSON.stringify({ answers: exam.questions.map((_, i) => userAnswers[i] ?? null) });
    document.querySelectorAll('#questions-form input').forEach(input => { input.disabled = true; });
  }
  document.querySelector('#jump').disabled = true;
  pending = true;
  button.disabled = true;
  status.textContent = 'Submitting your answers…';

  try {
    const res = await fetch('/api/exams/attempts/' + encodeURIComponent(attempt.attemptId) + '/submit', {
      method: 'POST', headers, body: payload,
    });
    const data = await res.json();
    if (res.status === 410) return expireAttempt();
    if (!res.ok && res.status >= 400 && res.status < 500) {
      status.textContent = res.status === 401 || res.status === 403
        ? 'Your session expired. Sign in again and start a new attempt.' : data.error;
      return;
    }
    if (!res.ok) throw new Error('Submission not confirmed.');
    clearInterval(timerInterval);
    showResult(data);
  } catch {
    status.textContent = 'Submission not confirmed. Retry to check the same attempt without creating a duplicate.';
    button.textContent = 'Retry submission';
    button.disabled = false;
  } finally {
    pending = false;
  }
}

function showResult(result) {
  clearDraft();
  document.getElementById('exam-container').classList.add('hidden');
  document.getElementById('result-card').classList.remove('hidden');
  const heading = document.querySelector('#result-heading');
  heading.textContent = result.passed ? 'Quiz passed' : 'Practice complete';
  document.querySelector('#result-title').textContent = result.examTitle;
  heading.focus();
  document.querySelector('#result-score').textContent = result.score + '%';
  document.querySelector('#result-detail').textContent = result.correct + ' of ' + result.total + ' correct · Pass at ' + result.passingScore + '%';
  document.querySelector('#result-save-note').textContent = result.saved ? 'Saved to your exam history.' : 'Guest practice. Log in before your next attempt to save progress.';
  document.querySelector('#review').hidden = !result.saved;
  if (result.topics?.length) renderTopics(result.topics);
}

// Topic totals come from the scored attempt. The catalog only supplies labels.
async function renderTopics(topics) {
  const list = document.querySelector('#topic-results');
  const links = new Map();
  const ranked = [...topics].sort((a,b) => a.correct/a.total - b.correct/b.total);
  const needsReview = ranked[0].correct < ranked[0].total;
  if (!needsReview) document.querySelector('#breakdown h2').textContent = 'Your lessons';
  for (const topic of ranked) {
    const row = document.createElement('a');
    row.className = 'row';
    row.href = 'lesson.html?id=' + encodeURIComponent(topic.lessonId);
    const title = document.createElement('strong');
    title.textContent = 'Lesson ' + topic.lessonId;
    const count = document.createElement('small');
    count.textContent = topic.correct + ' / ' + topic.total + ' correct';
    const text = document.createElement('span');
    if (needsReview && topic === ranked[0]) {
      const first = document.createElement('small');
      first.className = 'term';
      first.textContent = 'Start here';
      text.append(first);
    }
    text.append(title, count);
    row.append(text);
    list.append(row);
    links.set(topic.lessonId, title);
  }
  document.querySelector('#breakdown').hidden = false;
  try {
    const response = await fetch('/data/courses.json');
    if (!response.ok) return;
    const { courses } = await response.json();
    for (const lesson of courses.flatMap(course => course.lessons)) {
      const title = links.get(lesson.id);
      if (title) title.textContent = lesson.title;
    }
  } catch {
    // Keep the lesson IDs and counts visible if the catalog is unavailable.
  }
}

/* ── Helpers ── */
function showError(msg) {
  document.getElementById('loading').classList.add('hidden');
  const el = document.getElementById('error');
  el.classList.remove('hidden');
  document.getElementById('error-msg').textContent = msg;
}

function escapeHtml(str) {
  const d = document.createElement('div');
  d.appendChild(document.createTextNode(str));
  return d.innerHTML;
}
