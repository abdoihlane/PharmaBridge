const catalog = document.querySelector('#exam-list');
if (!student) {
  document.querySelector('#guide').append(' Guest scores are not saved.');
}
getJSON('/api/exams').then(({exams}) => {
  catalog.textContent = exams.length ? '' : 'No quizzes available.';
  for (const exam of exams) {
    const entry = add(catalog, 'section', '', 'rule line');
    const text = add(entry, 'div', '', 'stack');
    add(text, 'h2', exam.title);
    add(text, 'p', exam.description);
    add(text, 'strong', exam.duration + ' min · ' + exam.questionCount + ' questions · Pass at ' + exam.passingScore + '%');
    quizAction(add(entry, 'a', '', 'button'), exam.id);
  }
}).catch(() => retry(catalog, 'Could not load quizzes.'));
