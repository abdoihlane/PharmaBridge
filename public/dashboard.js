
const token = localStorage.getItem('token');
const username = localStorage.getItem('username');
const history = document.getElementById('resultsContainer');
const note = document.getElementById('progress-note');
const list = document.getElementById('progress-list');

function make(tag, message, css, parent) {
  const el = document.createElement(tag);
  el.textContent = message;
  el.className = css;
  parent.append(el);
  return el;
}

async function read(url) {
  const res = await fetch(url, { headers: { Authorization: 'Bearer ' + token } });
  if (res.status === 401 || res.status === 403) {
    localStorage.removeItem('token');
    location.replace('login.html?next=progress');
    throw new Error('Session ended');
  }
  if (!res.ok) throw new Error('Could not load dashboard');
  return res.json();
}

if (!token) {
  location.replace('login.html?next=progress');
} else {
  document.querySelector('#userGreeting').textContent = 'Progress · ' + (username || 'Student');
  read('/api/results').then(results => {
    history.replaceChildren();
    if (!results.length) make('p', 'No saved attempts yet.', '', history);
    for (const r of results) {
      const entry = make('article', '', 'rule', history);
      make('h3', r.exam_title, '', entry);
      if (r.submitted_at) make('small', new Date(r.submitted_at).toLocaleString(), '', entry);
      const line = make('div', '', 'line', entry);
      make('strong', r.score + '%', 'measure', line);
      if (r.verified) {
        make('span', r.correct_count + ' / ' + r.total_questions + ' correct', '', line);
        make('span', r.passed ? '✓ Passed' : 'Below pass mark', 'badge', line);
      } else {
        make('small', 'Legacy result · not verified or counted in progress', 'legacy', entry);
      }
    }
  }).catch(() => { history.textContent = 'Could not load quiz history.'; });

  read('/api/results/progress').then(({ attempts, topics }) => {
    const review = topics.filter(t => t.total > t.correct);
    note.textContent = !attempts ? 'Finish a quiz to see review suggestions.'
      : review.length ? 'Lowest accuracy first, across your submitted quizzes.' : 'No missed questions so far.';
    topics.sort((a,b) => a.correct/(a.total || 1) - b.correct/(b.total || 1) || a.title.localeCompare(b.title));
    for (const t of topics) {
      const group = !t.total ? document.querySelector('#new')
        : t.correct === t.total ? document.querySelector('#complete') : list;
      group.hidden = false;
      const row = make('a', '', 'row', group);
      row.href = 'lesson.html?id=' + encodeURIComponent(t.lessonId);
      const label = make('span', '', '', row);
      make('strong', t.title, '', label);
      if (t.total) make('small', t.correct + ' / ' + t.total + ' correct', '', label);
    }
  }).catch(() => { note.textContent = 'Could not load your study progress.'; });
}
