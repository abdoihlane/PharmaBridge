const main = document.querySelector('main');
const params = new URLSearchParams(location.search);
function indexEntry(parent, course, lessons, outline = false) {
  const section = add(parent, 'section', '', 'subject');
  const head = add(section, 'div');
  coursePhoto(head, course.id);
  const [semester, subject] = course.title.split(': ');
  add(head, 'div', semester + ' · ' + course.lessons.length + ' lessons', 'kicker');
  if (outline) {
    add(head, 'h1', subject || semester);
    document.title = course.title + ' · Pharma Lab';
  } else {
    courseLink(add(head, 'h2'), course, subject || semester, '');
  }
  add(head, 'p', course.description);
  const list = add(section, 'div');
  const last = readingPlace.recent()[0];
  for (const lesson of lessons) {
    const row = lessonLink(list, lesson, '');
    add(row, 'span', String(course.lessons.indexOf(lesson)+1).padStart(2,'0'), 'term');
    const title = add(row, 'span');
    add(title, 'strong', lesson.title);
    add(title, 'small', lesson.goals.join(' · '));
    if (lesson.id === last) add(title, 'small', 'Last opened', 'last');
    add(row, 'small', lesson.duration);
  }
  if (outline && lessons.length) {
    const start = lessons.find(l => l.id === last);
    lessonLink(head, start || lessons[0], start ? 'Resume reading →' : 'Start course →', 'button');
    quizInfo(list, lessons[0].examId);
  }
}
function indexPage(courses) {
  const top = add(main, 'div', '', 'line');
  add(top, 'h1', 'Courses');
  if (!courses.length) return add(main, 'p', 'No courses available yet.');
  const search = add(top, 'input', '', 'control');
  search.type = 'search';
  search.placeholder = 'Search lessons, topics or drugs';
  search.setAttribute('aria-label', search.placeholder);
  const results = add(main, 'div');
  results.setAttribute('aria-live', 'polite');
  function filter() {
    results.replaceChildren();
    for (const course of courses) {
      const matches = findLessons(course, search.value);
      if (matches.length) indexEntry(results, course, matches);
    }
    if (!results.childElementCount) {
      add(results, 'p', 'No lessons found. Try a different term.', 'status');
      add(results, 'button', 'Clear search', 'button quiet').onclick = () => {
        search.value = '';
        filter();
        search.focus();
      };
    }
  }
  search.oninput = filter;
  filter();
}
async function quizInfo(parent, id) {
  const box = add(parent, 'aside', 'Loading quiz details…', 'quiz-note stack');
  try {
    const {exams} = await getJSON('/api/exams');
    const exam = exams.find(e => e.id === id);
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
  const stored = readingPlace.save(lesson.id);
  const crumbs = add(page, 'div', '', 'crumbs');
  crumbs.setAttribute('role', 'navigation');
  crumbs.setAttribute('aria-label', 'Breadcrumb');
  link(crumbs, 'Courses', 'courses.html');
  crumbs.append(' / ');
  const outline = 'lesson.html?course=' + encodeURIComponent(course.id);
  link(crumbs, course.title.split(': ').pop(), outline);
  add(page, 'h1', lesson.title);
  document.title = lesson.title + ' · Pharma Lab';
  const index = course.lessons.indexOf(lesson);
  add(page, 'small', 'Lesson ' + (index+1) + ' of ' + course.lessons.length + ' · ' + lesson.duration);
  const notebookReady = attachNotebook(add(page,'div','','note-tools'),lesson);
  if (!stored) add(page,'p','Browser storage unavailable. Your place will not be saved.','status error');
  const goals = add(page,'section','','goals');
  add(goals,'h2','Learning objectives');
  const items = add(goals,'ul','');
  lesson.goals.forEach(goal => add(items,'li',goal));
  const text = add(page,'article','','stack');
  // Emphasize only exact phrases already present in the objectives and text.
  const terms = lesson.goals.flatMap(goal => goal.split(/ vs\. | and /i))
    .concat(['mass number','aspirin','acetylsalicylic acid','2-acetyloxybenzoic acid','covalent bond',
      'hydroxyl group','ADME','agonist','antagonist','affinity','efficacy'])
    .filter(term => term.length >= 4 && /^[a-z0-9 -]+$/i.test(term));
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
  const review = revision.lessonPanel(source, lesson.id);
  const turn = add(page,'div','','line turns');
  const prev = course.lessons[index-1], next = course.lessons[index+1];
  if (prev) lessonLink(turn,prev,'← Previous · '+prev.title,'');
  if (next) lessonLink(turn,next,'Next · '+next.title+' →','');
  link(page, 'Back to course outline', outline, 'back');
  const top = add(page,'button','Back to top ↑','button quiet');
  top.onclick = () => {
    window.scrollTo(0,0);
    main.focus({preventScroll:true});
  };
  readingControls(page,course,lesson,text);
  const details = quizInfo(page, lesson.examId);
  // The initial layout may only have requested the header fonts. Wait for
  // the reader's fonts and the final page height before restoring scroll.
  Promise.all([details, review, notebookReady, document.fonts.load('500 32px Source'), document.fonts.load('400 20px Source')])
    .catch(() => {}) // Reading works with fallback fonts too.
    .then(() => document.fonts.ready)
    .then(() => {
      readingPlace.track(lesson.id, [page, goals, ...text.children, source, turn, page.lastElementChild]);
    });
}
async function loadStudy() {
  const {courses} = await getJSON('/data/courses.json');
  main.replaceChildren();
  if (location.pathname.endsWith('courses.html')) return indexPage(courses);
  const id = params.get('id');
  const course = courses.find(c => id ? c.lessons.some(l => l.id===id) : c.id===params.get('course'));
  if (course && id) return readLesson(course,course.lessons.find(l => l.id===id));
  link(main,'← All courses','courses.html','back');
  if (course) indexEntry(main, course, course.lessons, true);
  else add(main,'h1','Lesson or course not found');
}
loadStudy().catch(() => retry(main, 'Could not load study material.'));
