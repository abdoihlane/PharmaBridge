const main = document.querySelector('main');
const params = new URLSearchParams(location.search);
function add(parent, tag, text, css = '') {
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
function lessonLink(parent, lesson, label, css) {
  return link(parent, label, 'lesson.html?id=' + encodeURIComponent(lesson.id), css);
}
function indexEntry(course) {
  const section = add(main, 'section', '', 'subject');
  const head = add(section, 'div', '');
  if (['s1','s2'].includes(course.id)) {
    const photo = add(head, 'img', '');
    photo.alt = '';
    photo.src = course.id + '.webp';
  }
  add(head, 'div', course.lessons.length + ' lessons', 'kicker');
  const title = add(head, 'h2', '');
  link(title, course.title, 'lesson.html?course=' + encodeURIComponent(course.id));
  add(head, 'p', course.description);
  const list = add(section, 'div', '');
  course.lessons.forEach((lesson,i) => {
    const row = lessonLink(list, lesson, '', 'row');
    add(row, 'span', String(i+1).padStart(2,'0'), 'term');
    add(row, 'strong', lesson.title);
    add(row, 'small', lesson.duration);
  });
}
async function quizInfo(parent, id) {
  const box = add(parent, 'aside', 'Loading quiz details…', 'quiz-note stack');
  try {
    const response = await fetch('/api/exams');
    const exam = (await response.json()).exams.find(e => e.id === id);
    if (!exam) throw new Error();
    box.replaceChildren();
    add(box, 'h2', exam.title);
    add(box, 'p', exam.description);
    add(box, 'p', exam.questionCount + ' questions · ' + exam.duration + ' min · Pass at ' + exam.passingScore + '%');
    add(box, 'small', 'The timer keeps running if you leave. Return in this tab to resume.');
    quizAction(add(box, 'a', '', 'button'), id);
  } catch {
    box.textContent = 'Quiz details unavailable. ';
    link(box, 'Browse practice', 'exams.html');
  }
}
function readLesson(course, lesson) {
  const page = add(main, 'div', '', 'reader');
  readingPlace.save(lesson.id);
  const crumbs = add(page, 'div', '', 'crumbs');
  crumbs.setAttribute('role', 'navigation');
  crumbs.setAttribute('aria-label', 'Breadcrumb');
  link(crumbs, 'Courses', 'courses.html');
  crumbs.append(' / ');
  const outline = 'lesson.html?course=' + encodeURIComponent(course.id);
  link(crumbs, course.title, outline);
  add(page, 'h1', lesson.title);
  document.title = lesson.title + ' · Pharma Lab';
  const index = course.lessons.indexOf(lesson);
  add(page, 'small', 'Lesson ' + (index+1) + ' of ' + course.lessons.length + ' · ' + lesson.duration);
  const goals = add(page,'section','','goals');
  add(goals,'h2','Learning objectives');
  const items = add(goals,'ul','');
  lesson.goals.forEach(goal => add(items,'li',goal));
  const text = add(page,'article','','stack');
  // Emphasize only exact phrases already present in the objectives and text.
  const terms = lesson.goals.flatMap(goal => goal.split(/ vs\. | and /i))
    .filter(term => term.length >= 4 && /^[a-z ]+$/i.test(term));
  const pattern = terms.length && new RegExp('\\b(' + terms.join('|') + ')\\b', 'ig');
  const seen = new Set();
  for (const para of lesson.paragraphs) {
    const line = add(text,'p','',/for example/i.test(para) ? 'example' : '');
    const parts = pattern ? para.split(pattern) : [para];
    parts.forEach((part,i) => {
      if (i % 2 && !seen.has(part.toLowerCase())) {
        add(line,'strong',part);
        seen.add(part.toLowerCase());
      } else line.append(part);
    });
  }
  const source = add(page,'div','','reference');
  add(source,'h2','Reference','kicker');
  link(source,lesson.source.title,lesson.source.url);
  const turn = add(page,'div','','line');
  const prev = course.lessons[index-1], next = course.lessons[index+1];
  if (prev) lessonLink(turn,prev,'← Previous · '+prev.title);
  if (next) lessonLink(turn,next,'Next · '+next.title+' →');
  link(page, 'Back to course outline', outline, 'back');
  quizInfo(page,lesson.examId);
}
async function loadStudy() {
  const response = await fetch('/data/courses.json');
  if (!response.ok) throw new Error();
  const { courses } = await response.json();
  main.replaceChildren();
  if (location.pathname.endsWith('courses.html')) {
    add(main,'div','Study materials','kicker');
    add(main,'h1','Course index');
    courses.forEach(indexEntry);
    if (!courses.length) add(main,'p','No courses available yet.');
    return;
  }
  const id = params.get('id');
  const course = courses.find(c => id ? c.lessons.some(l => l.id===id) : c.id===params.get('course'));
  if (course && id) return readLesson(course,course.lessons.find(l => l.id===id));
  link(main,'← All courses','courses.html');
  add(main,'h1',course ? 'Course outline' : 'Lesson or course not found');
  if (course) indexEntry(course);
}
loadStudy().catch(() => {
  main.replaceChildren();
  add(main,'p','Could not load study material.','status error');
  link(main,'Return to courses','courses.html');
});
