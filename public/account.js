const form = document.querySelector('form');
const password = document.querySelector('#password');
const username = document.querySelector('#username');
const reveal = document.querySelector('#reveal');
const message = document.querySelector('#message');
const submit = form.querySelector('[type=submit]');
function clearFeedback() {
  message.className = '';
  message.textContent = '';
  for (const field of [username, password]) {
    field.removeAttribute('aria-invalid');
    field.removeAttribute('aria-describedby');
  }
}
function correct(field, text) {
  message.textContent = text;
  field.setAttribute('aria-invalid', 'true');
  field.setAttribute('aria-describedby', 'message');
  field.focus();
  field.select();
}
form.addEventListener('input', clearFeedback);
reveal.setAttribute('aria-label', 'Show password');
reveal.onclick = () => {
  password.type = password.type === 'password' ? 'text' : 'password';
  reveal.textContent = password.type === 'text' ? 'Hide' : 'Show';
  reveal.setAttribute('aria-label', reveal.textContent + ' password');
};
const params = new URLSearchParams(location.search);
const progress = params.get('next') === 'progress';
const notebook = params.get('next') === 'notebook';
const lesson = params.get('lesson');
const next = progress ? 'dashboard.html' : notebook ? 'notebook.html'
  : lesson ? 'lesson.html?id=' + encodeURIComponent(lesson) : 'index.html';
const forward = new URLSearchParams();
if (progress || notebook) forward.set('next',params.get('next'));
else if (lesson) forward.set('lesson',lesson);
form.querySelector('a').search = forward.toString();
if (notebook || lesson) document.querySelector('.account section p').textContent =
  'Your notebook is saved only in this browser on this device.';
if (progress) {
  if (form.dataset.action === 'login') {
    document.querySelector('.account section p').textContent = 'Log in to see your quiz history and topics to review.';
  }
}
if (params.has('expired')) {
  message.textContent = 'Your session ended. Log in again to continue.';
}
if (params.has('created') && form.dataset.action === 'login') {
  message.className = 'success';
  message.textContent = '✓ Account created. Log in to start studying.';
}
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  clearFeedback();
  if (!username.value.trim()) return correct(username, 'Enter a username.');
  if (!password.value) return correct(password, 'Enter your password.');
  const secret = password.value;
  const label = submit.textContent;
  submit.textContent = form.dataset.action === 'register' ? 'Creating account…' : 'Logging in…';
  submit.disabled = true;
  try {
    const res = await fetch('/api/auth/' + form.dataset.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({username:username.value.trim(), password:secret})
    });
    const data = await res.json();
    if (!res.ok) {
      if (res.status === 400) return correct(data.error.includes('shorter password') ? password : username, data.error);
      if (res.status === 413) return correct(username, 'Your details are too long. Shorten your username or password.');
      if (res.status === 409) return correct(username, 'That username is taken. Choose another or log in.');
      if (res.status === 401) return correct(password, 'Check your username and password, then try again.');
      message.textContent = 'Could not complete your request. Please try again.';
      return;
    }
    if (form.dataset.action === 'register') {
      location.href = 'login.html?created' + (forward.size ? '&' + forward : '');
    } else {
      // Notebook availability must never block a successful sign-in.
      const envelope = await notebookStore.unlock(data, secret).catch(() => null);
      localStorage.removeItem(notebookStore.session);
      localStorage.setItem('username', data.username);
      localStorage.setItem('token', data.token);
      if (envelope) {
        try { localStorage.setItem(notebookStore.session, envelope); } catch {}
      }
      location.href = next;
    }
  } catch {
    message.textContent = 'Unable to sign in or register. Check your connection and browser storage.';
  } finally {
    submit.textContent = label;
    submit.disabled = false;
  }
};
