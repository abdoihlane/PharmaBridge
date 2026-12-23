// The notebook stays in this browser. Each successful login unlocks its own
// device-local data key. The session envelope only works with the current token.
const notebookStore = (() => {
  const utf8 = new TextEncoder();
  const session = 'pharmalab.notebook.session';
  const prefix = name => 'pharmalab.notebook.v1:' + JSON.stringify(name);
  const bytes = data => Uint8Array.from(atob(data), c => c.charCodeAt(0));
  function encode(buffer) {
    const raw = new Uint8Array(buffer);
    let str = '';
    for (let i = 0; i < raw.length; i += 8192) str += String.fromCharCode(...raw.subarray(i,i+8192));
    return btoa(str);
  }
  const aes = key => crypto.subtle.importKey('raw', key, 'AES-GCM', false, ['encrypt','decrypt']);
  async function sessionKey(token) {
    return aes(await crypto.subtle.digest('SHA-256', utf8.encode(token)));
  }
  async function seal(key, name, data) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const payload = await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:utf8.encode(name)},key,data);
    return JSON.stringify([encode(iv),encode(payload)]);
  }
  function unseal(key, name, value) {
    const [iv, payload] = JSON.parse(value);
    return crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv),additionalData:utf8.encode(name)},key,bytes(payload));
  }
  async function unlock({username, token}, password) {
    const name = prefix(username);
    const saltKey = name + ':salt';
    const salt = localStorage.getItem(saltKey) || encode(crypto.getRandomValues(new Uint8Array(16)));
    localStorage.setItem(saltKey, salt);
    const material = await crypto.subtle.importKey('raw', utf8.encode(password), 'PBKDF2', false, ['deriveBits']);
    const key = await crypto.subtle.deriveBits({name:'PBKDF2', hash:'SHA-256', iterations:600000, salt:bytes(salt)}, material, 256);
    return seal(await sessionKey(token), name, key);
  }
  async function open() {
    const token = sessionValue('token');
    const name = prefix(student);
    const envelope = sessionValue(session);
    if (!student || !token || !envelope) throw new Error('Sign in to unlock this notebook.');
    const key = await aes(await unseal(await sessionKey(token), name, envelope));
    function checkSession() {
      if (sessionValue('token') !== token || sessionValue('username') !== student) {
        throw new Error('Account changed. Reopen your notebook.');
      }
    }
    let raw = localStorage.getItem(name);
    const entries = raw ? JSON.parse(new TextDecoder().decode(await unseal(key, name, raw))) : {};
    checkSession();
    async function save(id, entry) {
      const updated = {...entries};
      if (entry.note || entry.bookmark) updated[id] = {...entry, updated:Date.now()};
      else delete updated[id];
      const value = await seal(key, name, utf8.encode(JSON.stringify(updated)));
      checkSession();
      if (localStorage.getItem(name) !== raw) throw new Error('Notebook changed in another tab. Copy your text and reload.');
      localStorage.setItem(name,value);
      raw = value;
      if (updated[id]) entries[id] = updated[id];
      else delete entries[id];
    }
    return {entries,save};
  }
  return {session,unlock,open};
})();
