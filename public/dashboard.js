const token = sessionValue('token');
const resultsList = document.querySelector('#resultsContainer');
const note = document.querySelector('#progress-note');
const list = document.querySelector('#progress-list');

async function read(url) {
  try {
    return await getJSON(url, {Authorization:'Bearer ' + token});
  } catch (err) {
    if (err.status === 401 || err.status === 403) {
      localStorage.removeItem('token');
      location.replace('login.html?next=progress&expired');
    }
    throw err;
  }
}
function showHistory(results) {
  resultsList.replaceChildren();
  if (!results.length) add(resultsList, 'p', 'No saved attempts yet.');
  for (const r of results) {
    const entry = add(resultsList, 'article', '', 'rule');
    add(entry, 'h3', r.exam_title);
    if (r.submitted_at) add(entry, 'small', new Date(r.submitted_at).toLocaleString());
    const line = add(entry, 'div', '', 'line');
    add(line, 'strong', r.score + '%', 'measure');
    if (r.verified) {
      add(line, 'span', r.correct_count + ' of ' + r.total_questions + ' correct');
      add(line, 'span', r.passed ? 'Passed' : 'Below pass mark');
      const query = new URLSearchParams({id:r.exam_id, result:r.id});
      link(entry, 'Review this attempt →', 'exam-taking.html?' + query);
    } else {
      add(entry, 'small', 'Legacy result · not verified or counted in progress', 'legacy');
    }
  }
}
function showTopics({attempts, topics}) {
  const review = topics.filter(t => t.total > t.correct).sort(byAccuracy);
  note.textContent = !attempts ? 'Finish a quiz to see review suggestions.'
    : review.length ? 'Based on all saved quizzes, with the lowest accuracy first.' : 'No missed questions so far.';
  for (const topic of review) topicLink(list, topic);
  for (const topic of topics.filter(t => t.correct === t.total)) {
    const group = document.querySelector(topic.total ? '#complete' : '#new');
    group.hidden = false;
    topicLink(group, topic);
  }
}
if (!token) {
  location.replace('login.html?next=progress');
} else {
  document.querySelector('#userGreeting').textContent = 'Progress · ' + (student || 'Student');
  read('/api/results').then(showHistory).catch(() => retry(resultsList, 'Could not load quiz history.'));
  read('/api/results/progress').then(showTopics).catch(() => retry(note, 'Could not load your study progress.'));
}
