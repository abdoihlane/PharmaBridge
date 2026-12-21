// The catalog remains the source of lesson names. Persist only an ID, never a token.
const readingPlace = (() => {
  const account = localStorage.getItem('token') ? localStorage.getItem('username') : null;
  const key = 'pharmabridge.lastLesson:' + JSON.stringify(account);
  return {
    get() {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    save(id) {
      try { localStorage.setItem(key, id); } catch { /* Reading works without storage. */ }
    }
  };
})();
