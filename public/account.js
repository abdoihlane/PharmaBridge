const form = document.querySelector('form');
const password = document.querySelector('#password');
const username = document.querySelector('#username');
const reveal = document.querySelector('#reveal');
const message = document.querySelector('#message');
const submit = form.querySelector('[type=submit]');
reveal.onclick = () => {
  password.type = password.type === 'password' ? 'text' : 'password';
  reveal.textContent = password.type === 'text' ? 'Hide' : 'Show';
};
const params = new URLSearchParams(location.search);
const progress = params.get('next') === 'progress';
if (progress) {
  const alternate = form.querySelector('a');
  alternate.search = '?next=progress';
  if (form.dataset.action === 'login') {
    document.querySelector('.account section p').textContent = 'Log in to see your quiz history and topics to review.';
  }
}
if (params.has('created')) {
  message.className = 'success';
  message.textContent = '✓ Account created. Log in to start studying.';
}
form.onsubmit = async event => {
  event.preventDefault();
  if (submit.disabled) return;
  message.className = '';
  message.textContent = '';
  if (!username.value.trim()) {
    message.textContent = 'Enter a username.';
    username.focus();
    return;
  }
  submit.disabled = true;
  try {
    const res = await fetch('/api/auth/' + form.dataset.action, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({username:username.value.trim(), password:password.value})
    });
    const data = await res.json();
    if (!res.ok) {
      message.textContent = res.status === 409 ? 'Username already taken. Try another.'
        : res.status === 401 ? 'Check your username and password.' : 'Could not complete your request. Try again.';
      return;
    }
    if (form.dataset.action === 'register') {
      location.href = progress ? 'login.html?created&next=progress' : 'login.html?created';
    } else {
      localStorage.setItem('token', data.token);
      localStorage.setItem('username', data.username);
      location.href = progress ? 'dashboard.html' : 'index.html';
    }
  } catch {
    message.textContent = 'Unable to sign in or register. Check your connection and browser storage.';
  } finally {
    submit.disabled = false;
  }
};
