let exam, attempt, deadline, timerInterval, payload, pending = false;
const userAnswers = {};
const token = sessionValue('token');
const headers = { 'Content-Type': 'application/json' };
if (token) headers.Authorization = 'Bearer ' + token;
const examId = new URLSearchParams(location.search).get('id');
const resultId = new URLSearchParams(location.search).get('result');
const draftKey = quizDraftKey(examId);
const button = document.getElementById('submit-btn');
const status = document.getElementById('submit-status');

const nav = document.querySelector('#navigator');
const questions = document.querySelector('#questions-form');
const taking = document.querySelector('#taking');
const summary = document.querySelector('#summary');
const previous = document.querySelector('#previous');
const nextQuestion = document.querySelector('#next');
const jump = document.querySelector('#jump');
const check = document.querySelector('#check');
let current = 0;
button.onclick = submitExam;
previous.onclick = () => showQuestion(current - 1);
nextQuestion.onclick = () => current + 1 < exam.questions.length ? showQuestion(current + 1) : reviewAnswers();
check.onclick = reviewAnswers;
jump.onclick = () => showQuestion(exam.questions.findIndex((_, i) => userAnswers[i] == null));

function sessionEnded() {
  clearInterval(timerInterval);
  // Keep this account's draft available if the student logs in before expiry.
  localStorage.removeItem('token');
  location.replace('login.html?expired');
}

(async function init() {
  window.addEventListener('pageshow', e => {
    if (e.persisted && !history.state?.submitted) location.reload();
  });
  if (!examId) return showError('Select an exam from the catalog first.');
  try {
    // A reload of the results view must not start another timed attempt.
    const draft = resultId ? {attemptId:resultId} : history.state?.submitted || readQuizDraft(examId);
    const res = draft?.attemptId
      ? await fetch('/api/exams/attempts/' + encodeURIComponent(draft.attemptId), { headers })
      : await fetch('/api/exams/' + encodeURIComponent(examId) + '/attempts', { method: 'POST', headers });
    if (res.status === 401 || res.status === 403) {
      return sessionEnded();
    }
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 404 || res.status === 410) clearDraft();
      throw new Error(data.error || 'Could not start the exam.');
    }
    if (data.result) {
      attempt = draft;
      document.getElementById('loading').classList.add('hidden');
      return showResult(data.result);
    }
    if (resultId || history.state?.submitted) return showError('This attempt has no submitted result.');
    attempt = data;
    data.exam.questions.forEach((question,i) => {
      const choice = draft?.answers?.[i];
      if (Number.isInteger(choice) && question.options[choice] != null) userAnswers[i] = choice;
    });
    exam = attempt.exam;
    const timing = performance.now();
    deadline = timing + Math.max(0, attempt.expiresAt - attempt.serverTime);
    document.title = exam.title + ' · Pharma Lab';
    renderExam(draft);
    timerInterval = setInterval(updateTimerDisplay, 250);
    updateTimerDisplay();
  } catch (err) {
    showError(err instanceof TypeError ? 'Could not reach the exam server. Check your connection.' : err.message);
  }
})();

function renderExam(draft) {
  document.getElementById('loading').classList.add('hidden');
  document.getElementById('exam-container').classList.remove('hidden');
  document.querySelector('#exam-title').textContent = exam.title;
  document.querySelector('#exam-info').textContent = (attempt.savedToAccount ? 'Timed practice' : 'Guest practice')
    + ' · ' + exam.duration + ' min · Pass at ' + exam.passingScore + '%';
  exam.questions.forEach((q, i) => {
    const step = add(nav, 'button', String(i + 1));
    step.onclick = () => showQuestion(i);
    const field = add(questions, 'fieldset', '', 'question');
    const legend = add(field, 'legend');
    legend.tabIndex = -1;
    add(legend, 'span', 'Question ' + (i + 1) + ' of ' + exam.questions.length, 'term');
    legend.append(q.question);
    q.options.forEach((option, j) => {
      const label = add(field, 'label');
      const radio = add(label, 'input');
      radio.type = 'radio';
      radio.name = 'q' + i;
      radio.value = j;
      radio.checked = userAnswers[i] === j;
      radio.onchange = () => {
        userAnswers[i] = j;
        updateCount();
        saveDraft();
      };
      add(label, 'span', option);
    });
  });
  updateCount();
  showQuestion(Number.isInteger(draft?.current) && exam.questions[draft.current] ? draft.current : 0, false);
  if (draft?.review) reviewAnswers();
}

function focusHeading(node) {
  node.focus({preventScroll:true});
  if (node.getBoundingClientRect().top < 135 || node.getBoundingClientRect().bottom > innerHeight) node.scrollIntoView({block:'start'});
}
function showQuestion(i, focus = true) {
  if (payload || !Number.isInteger(i) || !exam.questions[i]) return;
  current = i;
  taking.hidden = false;
  summary.hidden = true;
  previous.hidden = !i;
  const last = i === exam.questions.length - 1;
  nextQuestion.textContent = last ? 'Review answers →' : 'Next question →';
  check.hidden = last;
  exam.questions.forEach((_, index) => {
    questions.children[index].hidden = i !== index;
    nav.children[index].setAttribute('aria-current', index === i ? 'step' : 'false');
  });
  if (focus) focusHeading(questions.children[i].querySelector('legend'));
  saveDraft();
}
function updateCount() {
  let count = 0;
  exam.questions.forEach((_, i) => {
    const answered = userAnswers[i] != null;
    if (answered) count++;
    const step = nav.children[i];
    step.setAttribute('aria-label','Question ' + (i+1) + (answered ? ', answered' : ', unanswered'));
    step.textContent = (answered ? '✓ ' : '') + (i+1);
  });
  document.querySelector('#count').textContent = count + ' of ' + exam.questions.length + ' answered';
  const missing = exam.questions.findIndex((_,i) => userAnswers[i] == null);
  jump.hidden = missing < 0;
  jump.textContent = 'Unanswered · Q' + (missing + 1);
}
function reviewAnswers() {
  if (payload) return;
  taking.hidden = true;
  summary.hidden = false;
  const responses = document.querySelector('#responses');
  responses.replaceChildren();
  let blank = 0;
  exam.questions.forEach((q, i) => {
    nav.children[i].removeAttribute('aria-current');
    const row = add(responses, 'button', '', 'row');
    const body = add(row, 'span');
    add(body, 'strong', (i+1) + '. ' + q.question);
    const choice = q.options[userAnswers[i]];
    if (choice == null) blank++;
    add(body, 'span', choice ?? 'Unanswered', choice == null ? 'blank' : '');
    add(row, 'span', 'Edit');
    row.onclick = () => showQuestion(i);
  });
  document.querySelector('#remaining').textContent = blank
    ? blank + ' unanswered. Blank answers count as incorrect.'
    : 'All questions answered. You can still change your choices.';
  focusHeading(summary.querySelector('h2'));
  saveDraft();
}
function saveDraft() {
  try {
    sessionStorage.setItem(draftKey, JSON.stringify({
      attemptId: attempt.attemptId, answers: userAnswers, current, review: !summary.hidden
    }));
  } catch {
    document.querySelector('#draft-status').textContent = 'Storage unavailable. Stay on this page to keep your answers.';
  }
}

function clearDraft() {
  if (resultId || history.state?.submitted) return;
  try { sessionStorage.removeItem(draftKey); } catch {}
}

function updateTimerDisplay() {
  const seconds = Math.max(0, Math.ceil((deadline - performance.now()) / 1000));
  const display = [Math.floor(seconds / 60), seconds % 60]
    .map(n => String(n).padStart(2, '0')).join(':');
  const el = document.getElementById('timer');
  el.textContent = display;
  if (seconds <= 60 && !el.classList.contains('urgent')) {
    el.classList.add('urgent');
    if (!payload) status.textContent = 'One minute or less left. Submit before time runs out.';
  }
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
  showError('Time is up. This attempt was not scored. Return to exams to start again.');
  document.querySelector('#error a').focus();
}

async function submitExam() {
  if (pending || summary.hidden || (!payload && performance.now() >= deadline)) return;
  if (!payload) {
    payload = JSON.stringify({ answers: exam.questions.map((_, i) => userAnswers[i] ?? null) });
    document.querySelectorAll('#questions-form input').forEach(input => { input.disabled = true; });
  }
  document.querySelectorAll('#navigator button, #responses button').forEach(b => { b.disabled = true; });
  pending = true;
  button.disabled = true;
  status.textContent = 'Submitting your answers…';

  try {
    const res = await fetch('/api/exams/attempts/' + encodeURIComponent(attempt.attemptId) + '/submit', {
      method: 'POST', headers, body: payload,
    });
    const data = await res.json();
    if ([401,403].includes(res.status)) return sessionEnded();
    if (res.status === 410) return expireAttempt();
    if (!res.ok && res.status >= 400 && res.status < 500) {
      clearInterval(timerInterval);
      clearDraft();
      document.querySelector('#exam-container').classList.add('hidden');
      showError(data.error);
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
  history.replaceState({submitted:{attemptId:attempt.attemptId}}, '');
  document.title = 'Results · ' + result.examTitle + ' · Pharma Lab';
  window.scrollTo(0,0);
  document.getElementById('exam-container').classList.add('hidden');
  document.getElementById('result-card').classList.remove('hidden');
  const heading = document.querySelector('#result-heading');
  heading.textContent = result.passed ? 'Quiz passed' : 'Practice complete';
  document.querySelector('#result-title').textContent = result.examTitle;
  heading.focus({preventScroll:true});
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
  const ranked = [...topics].sort(byAccuracy);
  const needsReview = ranked[0].correct < ranked[0].total;
  document.querySelector('#result-advice').textContent = needsReview
    ? 'Open a lesson to review a missed topic. Your lowest accuracy appears first.'
    : 'You answered every question correctly. Revisit a lesson whenever you like.';
  if (!needsReview) document.querySelector('#breakdown h2').textContent = 'Your lessons';
  for (const topic of ranked) {
    const row = topicLink(list, {...topic, title:'Lesson ' + topic.lessonId});
    const title = row.querySelector('strong');
    if (needsReview && topic === ranked[0]) {
      const first = add(title.parentNode, 'small', 'Start here', 'term');
      title.before(first);
    }
    links.set(topic.lessonId, title);
  }
  document.querySelector('#breakdown').hidden = false;
  try {
    const {courses} = await getJSON('/data/courses.json');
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
  if (!msg.includes('Time is up') && examId && !resultId) {
    add(el.querySelector('.links'), 'button', 'Try again', 'button quiet').onclick = () => location.reload();
  }
}
