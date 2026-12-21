const catalog = document.querySelector('#exam-list');
if (!localStorage.getItem('token')) {
  document.querySelector('#guide').append(' Guest scores are not saved.');
}
fetch('/api/exams').then(res => {
  if (!res.ok) throw new Error();
  return res.json();
}).then(({ exams }) => {
  catalog.textContent = exams.length ? '' : 'No quizzes available.';
  for (const exam of exams) {
    const entry = document.createElement('section');
    entry.className = 'rule line';
    entry.innerHTML = '<div class="stack"><h2></h2><p></p><strong></strong></div><a class="button">Start or resume →</a>';
    entry.querySelector('h2').textContent = exam.title;
    entry.querySelector('p').textContent = exam.description;
    entry.querySelector('strong').textContent = exam.duration + ' min · ' + exam.questionCount + ' questions · Pass at ' + exam.passingScore + '%';
    entry.querySelector('a').href = 'exam-taking.html?id=' + encodeURIComponent(exam.id);
    catalog.append(entry);
  }
}).catch(() => {
  catalog.className = 'status error';
  catalog.textContent = 'Could not load quizzes. Refresh to try again.';
});
