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
  if (!query) return field.focus();
  field.value = '';
  const response = document.createElement('section');
  const label = document.createElement('strong');
  label.textContent = query;
  const reply = document.createElement('p');
  response.append(label,reply);
  log.append(response);
  const id = /\b(pharmacology|receptors?|agonists?|antagonists?)\b/i.test(query) ? 's2'
    : /\b(chemistry|atoms?|bonding|aspirin)\b/i.test(query) ? 's1' : null;
  if (!id) {
    reply.textContent = 'No match. Try chemistry or pharmacology.';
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
      reply.textContent = 'Lessons unavailable. Try the course index.';
    }
  }
  log.scrollTop = log.scrollHeight;
};
