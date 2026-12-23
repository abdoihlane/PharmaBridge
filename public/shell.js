// Keep catalog and account strings as text, including in dynamically built links.
function add(parent, tag, text = '', css = '') {
  const node = document.createElement(tag);
  node.className = css;
  node.textContent = text;
  parent.append(node);
  return node;
}
function link(parent, title, href, css) {
  const node = add(parent, 'a', title, css);
  node.href = href;
  return node;
}
function lessonLink(parent, lesson, label = lesson.title, css = 'row') {
  return link(parent, label, 'lesson.html?id=' + encodeURIComponent(lesson.lessonId || lesson.id), css);
}
function courseLink(parent, course, label, css = 'row') {
  return link(parent, label, 'lesson.html?course=' + encodeURIComponent(course.id), css);
}
function retry(parent, message, action = () => location.reload()) {
  parent.replaceChildren();
  add(parent, 'p', message, 'status error');
  add(parent, 'button', 'Try again', 'button quiet').onclick = action;
}
async function getJSON(url, headers) {
  const response = await fetch(url, {headers});
  if (!response.ok) throw Object.assign(new Error('Request failed'), {status: response.status});
  return response.json();
}
function byAccuracy(a, b) {
  return a.correct / a.total - b.correct / b.total;
}
function topicLink(parent, topic) {
  const row = lessonLink(parent, topic, '');
  row.hash = "review";
  const title = add(row, 'span');
  add(title, 'strong', topic.title);
  if (topic.total) add(title, 'small', topic.correct + ' of ' + topic.total + ' correct');
  return row;
}
function coursePhoto(parent, id) {
  if (!['s1','s2'].includes(id)) return;
  const img = add(parent, 'img');
  img.alt = '';
  img.src = id + '-study.webp';
}
function sessionValue(key) {
  try { return localStorage.getItem(key); } catch { return null; }
}
const student = sessionValue('token') && sessionValue('username');

let progressRequest;
function studyProgress() {
  if (!progressRequest) {
    progressRequest = getJSON('/api/results/progress', {Authorization:'Bearer ' + sessionValue('token')});
  }
  return progressRequest;
}

(() => {
  const page = location.pathname.split('/').pop().split('.')[0] || 'index';
  const links = [['index','Home'],['courses','Courses'],['exams','Exams'],['dashboard','Progress'],['ai-assistant','Assistant']];
  const active = ({lesson:'courses','exam-taking':'exams'})[page] || page;
  const header = document.createElement('header');
  header.innerHTML = `<a class="skip" href="#main">Skip to content</a><div class="wrap bar">
    <a class="brand" href="index.html"><svg aria-hidden="true" viewBox="0 0 40 40">
      <path fill="currentColor" stroke="none" d="M2 17h35c-1 8-6 14-13 15v2h4v3H11v-3h4v-2C8 30 3 25 2 17Z"/>
      <path d="M7 21q2 6 9 8" stroke="var(--bg)" stroke-width="1.8"/>
      <path fill="currentColor" d="M21 13 32 2c3-3 8 2 5 5l-9 6ZM16 14Q5 14 5 4q12 0 11 10Z"/>
      <path d="M18 3v6m-3-3h6" stroke-width="2.3"/></svg>Pharma Lab</a>
    <nav aria-label="Main">${links.map(([path,label]) =>
      `<a ${active===path?'aria-current="page"':''} href="${path==='dashboard'&&!student?'login.html?next=progress':path+'.html'}">${label}</a>`).join('')}</nav>
    <div class="actions">
    ${student?`<a href="notebook.html" class="book-link" aria-label="My notebook" title="My notebook" ${page==='notebook'?'aria-current="page"':''}>
      <svg aria-hidden="true" viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="18" rx="2"/><path d="M9 3v18M2 8h4m-4 4h4m-4 4h4M13 8h4m-4 4h3"/></svg> <span>Notebook</span></a>`:''}
    <button class="button quiet" id="theme" aria-label="Dark mode" title="Toggle dark mode">
      <svg class="moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/></svg>
      <svg class="sun" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg>
    </button>
    ${student?`<details class="profile"><summary aria-label="Student profile"><span></span></summary>
      <section class="surface"><small>Signed in as</small><strong></strong>
      <a href="dashboard.html">My progress</a>
      <a href="index.html#recent">Recent lessons</a>
      <button class="button quiet" id="logout">Log out</button></section></details>`
    :'<a class="button quiet" href="login.html">Log in</a><a class="button" href="register.html">Register</a>'}
    </div></div>`;
  document.body.prepend(header);
  document.addEventListener('DOMContentLoaded', () => {
    const content = document.querySelector('main');
    content.id = 'main';
    content.tabIndex = -1;
  });
  const account = sessionValue('token');
  function refreshSession() {
    // Reloading a timed exam as a different account would start a fresh timer.
    if (page === 'exam-taking') location.replace('exams.html');
    else location.reload();
  }
  window.addEventListener('pageshow', e => {
    if (e.persisted && (account !== sessionValue('token') || ['index','dashboard','lesson','courses','notebook'].includes(page))) {
      document.body.replaceChildren();
      refreshSession();
    }
  });
  window.addEventListener('storage', e => {
    if ((!e.key || e.key === 'token') && account !== sessionValue('token')) {
      document.body.replaceChildren();
      refreshSession();
    }
  });
  if (!student) return;
  const profile = header.querySelector('.profile');
  profile.querySelector('strong').textContent = student;
  profile.querySelector('span').textContent = Array.from(student)[0].toUpperCase();
  document.addEventListener('click', e => { if (!profile.contains(e.target)) profile.open = false; });
  document.addEventListener('keydown', e => {
    if (profile.open && e.key === 'Escape') {
      profile.open = false;
      profile.querySelector('summary').focus();
    }
  });
  header.querySelector('#logout').onclick = () => {
    localStorage.removeItem('pharmalab.notebook.session');
    localStorage.removeItem('username');
    localStorage.removeItem('token');
    location.href = 'index.html';
  };
})();
