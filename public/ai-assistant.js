const field = document.querySelector('#chatInput');
const log = document.querySelector('#chatBox');
const form = document.querySelector('form');
const clear = document.querySelector('#clear');

clear.onclick = () => {
  log.replaceChildren();
  clear.hidden = true;
  field.focus();
};
document.querySelectorAll('#prompts button').forEach(button => {
  button.onclick = () => {
    field.value = button.textContent;
    form.requestSubmit();
  };
});

async function suggest(query, reply) {
  reply.textContent = 'Looking through your lessons…';
  log.scrollTop = log.scrollHeight;
  try {
    const {courses} = await getJSON('/data/courses.json');
    const keywords = query.toLowerCase()
      .replace(/\b(i|can|you|the|a|an|what|is|are|about|me|show|teach|explain|lessons?|on|find|please|where|study|do|learn|to|want)\b/g, ' ')
      .trim();
    const matches = keywords ? courses.flatMap(course => findLessons(course, keywords)) : [];
    reply.replaceChildren();
    if (!matches.length) {
      add(reply, 'p', 'I couldn’t find a match. Try a shorter keyword, like aspirin or ADME.');
      link(reply, 'Browse all courses →', 'courses.html');
    } else {
      add(reply, 'p', matches.length === 1 ? 'I found one lesson.' : 'These lessons cover your topic.');
      for (const lesson of matches) {
        const row = lessonLink(reply, lesson, '');
        const text = add(row, 'span');
        add(text, 'strong', lesson.title);
        add(text, 'small', lesson.goals.join(' · '));
      }
    }
  } catch {
    retry(reply, 'Could not load lessons.', () => {
      field.focus();
      suggest(query, reply);
    });
    link(reply, 'Browse courses', 'courses.html');
  }
  if (reply.parentElement === log.lastElementChild) log.scrollTop = log.scrollHeight;
}
form.onsubmit = event => {
  event.preventDefault();
  const query = field.value.trim();
  field.value = '';
  if (!query) return field.reportValidity();
  const turn = add(log, 'section');
  add(turn, 'p', query, 'query');
  clear.hidden = false;
  suggest(query, add(turn,'div'));
  field.focus();
};
