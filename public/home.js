const date = new Date();
document.querySelector('time').textContent = date.toLocaleDateString('en-US', {weekday:'long',month:'long',day:'numeric'});

async function suggestReview() {
  const section = document.querySelector('#suggestion');
  try {
    const {topics} = await studyProgress();
    const {pending,done} = revision.queue(topics);
    if (!pending.length && !done.length) return;
    section.hidden = false;
    const line = add(section,'div','','line');
    add(line,'h2',pending.length ? 'Review next' : 'Queue complete');
    link(line,'View queue →','dashboard.html');
    if (pending.length) topicLink(section,pending[0]);
  } catch (error) {
    section.hidden = false;
    if ([401,403].includes(error.status)) {
      link(section, 'Log in again to see your progress', 'login.html?next=progress');
    } else retry(section, 'Could not load review suggestions.');
  }
}
if (student) {
  const heading = document.querySelector('#welcome');
  heading.textContent = 'Welcome, ';
  add(heading, 'em', student);
  document.querySelector('#progress').href = 'dashboard.html';
  document.querySelector('#progress small').textContent = 'See quiz scores and topics to review.';
  suggestReview();
}

function showPlace(courses) {
  const lessons = courses.flatMap(course => course.lessons);
  const recent = readingPlace.recent().map(id => lessons.find(l => l.id === id)).filter(Boolean);
  const lesson = recent[0] || lessons[0];
  const place = document.querySelector('#place');
  if (!lesson) {
    place.textContent = 'No lessons available yet.';
    return;
  }
  const next = document.querySelector('#next');
  next.href = 'lesson.html?id=' + encodeURIComponent(lesson.id);
  next.textContent = recent.length ? 'Resume reading' : 'Start studying';
  place.textContent = (recent.length ? 'Last opened' : 'First lesson') + ' · ' + lesson.title + ' · ' + lesson.duration.replace(" "," ");
  if (recent.length) {
    const section = document.querySelector('#recent');
    section.hidden = false;
    for (const item of recent) {
      const row = lessonLink(section.querySelector('div'), item, '');
      const label = add(row, 'span');
      add(label, 'strong', item.title);
      add(label, 'small', item.duration + ' read');
    }
    if (location.hash === '#recent') section.scrollIntoView();
  } else if (student) {
    const section = document.querySelector('#recent');
    section.hidden = false;
    add(section, 'p', 'Lessons you open in this browser will appear here.');
  }
}

async function loadCourses() {
  const list = document.querySelector('#courses');
  try {
    const {courses} = await getJSON('/data/courses.json');
    showPlace(courses);
    list.textContent = courses.length ? '' : 'No courses available yet.';
    for (const course of courses) {
      const row = courseLink(list, course, '');
      coursePhoto(row, course.id);
      const label = add(row, 'span');
      const [semester, subject] = course.title.split(': ');
      if (subject) add(label, 'span', semester, 'term');
      add(label, 'strong', subject || semester);
      const count = course.lessons.length;
      add(label, 'small', count + (count === 1 ? ' lesson' : ' lessons'));
    }
  } catch {
    document.querySelector('#place').textContent = 'Browse your subjects or try loading your lessons again.';
    retry(list, 'Could not load courses.');
  }
}
loadCourses();
