// Apply the system preference before paint unless the student chose a theme.
(() => {
  const system = matchMedia('(prefers-color-scheme: dark)');
  const key = 'pharmabridge.theme';
  let choice;
  try { choice = localStorage.getItem(key); } catch {}
  function render() {
    const dark = choice === 'dark' || (choice !== 'light' && system.matches);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('#theme')?.setAttribute('aria-pressed', String(dark));
  }
  render();
  system.addEventListener('change', render);
  document.addEventListener('DOMContentLoaded', () => {
    render();
    document.querySelector('#theme')?.addEventListener('click', () => {
      choice = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(key, choice); } catch {}
      render();
    });
  });
})();
