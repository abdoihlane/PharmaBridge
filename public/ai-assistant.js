const field = document.querySelector('#chatInput');
const log = document.querySelector('#chatBox');
const form = document.querySelector('form');
document.querySelectorAll('#prompts button').forEach(button => {
  button.onclick = () => {
    field.value = button.textContent;
    form.requestSubmit();
  };
});
form.onsubmit = async event => {
  event.preventDefault();
  const query = field.value.trim();
  if (!query) {
    field.value = '';
    field.reportValidity();
    return;
  }
  field.value = '';
  const response = document.createElement('section');
  const label = document.createElement('strong');
  label.textContent = query;
  const reply = document.createElement('p');
  response.append(label,reply);
  log.append(response);
  const id = /\b(pharmacology|receptors?|agonists?|antagonists?)\b/i.test(query) ? 's2'
    : /\b(chemistry|atoms?|bonding|aspirin)\b/i.test(query) ? 's1' : null;
  const browse = document.createElement('a');
  browse.href = 'courses.html';
  browse.textContent = 'Browse all courses →';
  if (!id) {
    reply.textContent = 'Try a keyword like chemistry or pharmacology.';
    response.append(browse);
  } else {
    reply.textContent = 'Finding lessons…';
    try {
      const res = await fetch('/data/courses.json');
      const course = (await res.json()).courses.find(c => c.id === id);
      reply.textContent = course.title;
      for (const lesson of course.lessons) {
        const link = document.createElement('a');
        link.href = 'lesson.html?id=' + encodeURIComponent(lesson.id);
        link.textContent = lesson.title;
        response.append(link);
      }
    } catch {
      reply.textContent = 'Could not load lessons.';
      const retry = document.createElement('button');
      retry.className = 'button quiet';
      retry.textContent = 'Try again';
      retry.onclick = () => {
        const draft = field.value;
        field.value = query;
        response.remove();
        form.requestSubmit();
        field.value = draft;
        field.focus();
      };
      response.append(retry, browse);
    }
  }
  log.scrollTop = log.scrollHeight;
};
