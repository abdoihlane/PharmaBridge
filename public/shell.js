(() => {
  const signed = !!(localStorage.getItem('token') && localStorage.getItem('username'));
  const page = location.pathname.split('/').pop().split('.')[0] || 'index';
  const links = [['index','Home'],['courses','Courses'],['exams','Practice'],['dashboard','Progress'],['ai-assistant','Assistant']];
  const active = ({lesson:'courses','exam-taking':'exams'})[page] || page;
  const header = document.createElement('header');
  header.innerHTML = `<div class="wrap bar">
    <a class="brand" href="index.html"><svg aria-hidden="true" viewBox="0 0 32 32"><path d="M11 3h10m-8 0v10L5 26q-1 3 3 3h16q4 0 3-3l-8-13V3M9 20q4-2 7 0t7 0"/><path d="M24 6h6m-3-3v6" stroke="var(--accent)"/></svg>Pharma Lab</a>
    <nav aria-label="Main">${links.map(([path,label]) =>
      `<a ${active===path?'aria-current="page"':''} href="${path==='dashboard'&&!signed?'login.html?next=progress':path+'.html'}">${label}</a>`).join('')}</nav>
    <div class="actions">
    <button class="button quiet" id="theme" aria-label="Dark mode" title="Toggle dark mode">
      <svg class="moon" aria-hidden="true" viewBox="0 0 24 24"><path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10Z"/></svg>
      <svg class="sun" aria-hidden="true" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/></svg>
    </button>
    ${signed?'<button class="button quiet" id="logout">Log out</button>':'<a class="button quiet" href="login.html">Log in</a><a class="button" href="register.html">Register</a>'}
    </div></div>`;
  document.body.prepend(header);
  header.querySelector('#logout')?.addEventListener('click', () => {
    localStorage.removeItem('token');
    localStorage.removeItem('username');
    location.href = 'index.html';
  });
})();
