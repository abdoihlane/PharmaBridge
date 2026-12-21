// The tab stores a pointer and selections. Only the server decides whether
// an attempt can still be resumed and how much time remains.
function quizDraftKey(id) {
  const user = localStorage.getItem('token') ? localStorage.getItem('username') : null;
  return 'pharmabridge-attempt:' + JSON.stringify([user, id]);
}

function readQuizDraft(id) {
  try {
    return JSON.parse(sessionStorage.getItem(quizDraftKey(id)));
  } catch {
    return null;
  }
}

function quizAction(anchor, id) {
  anchor.dataset.quiz = id;
  anchor.href = 'exam-taking.html?id=' + encodeURIComponent(id);
  anchor.textContent = readQuizDraft(id)?.attemptId ? 'Resume attempt →' : 'Start timed quiz →';
}

// Back/forward navigation can restore a catalog rendered before submission.
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    document.querySelectorAll('a[data-quiz]').forEach(a => quizAction(a, a.dataset.quiz));
  }
});
