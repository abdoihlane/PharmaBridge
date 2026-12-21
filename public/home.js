const username = localStorage.getItem('username');
if (localStorage.getItem('token') && username) {
  document.querySelector('#welcome').textContent = 'Welcome, ' + username;
  const note = document.querySelector('#suggestion');
  document.querySelector('#note').hidden = true;
  document.querySelector('#progress').href = 'dashboard.html';
  document.querySelector('#progress small').textContent = 'See your scores and topics to review.';
  fetch('/api/results/progress', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } })
    .then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(({topics}) => {
      const review = topics.filter(t => t.total && t.correct < t.total)
        .sort((a,b) => a.correct/a.total - b.correct/b.total)[0];
      if (!review) return;
      const link = document.createElement('a');
      link.href = 'lesson.html?id=' + encodeURIComponent(review.lessonId);
      link.textContent = review.title;
      note.append('Review next · ', link, ' · ' + review.correct + ' of ' + review.total + ' correct');
      note.hidden = false;
    }).catch(() => { /* The progress page handles retry and session recovery. */ });
}

function showPlace(courses) {
  const lessons = courses.flatMap(course => course.lessons);
  const last = lessons.find(lesson => lesson.id === readingPlace.get());
  const lesson = last || lessons[0];
  if (!lesson) return;
  const next = document.querySelector('#next');
  next.href = 'lesson.html?id=' + encodeURIComponent(lesson.id);
  next.textContent = last ? 'Continue studying →' : 'Start studying →';
  const course = courses.find(item => item.lessons.includes(lesson));
  document.querySelector('#place').textContent = lesson.title + ' · ' + lesson.duration;
  document.querySelector('.desk .kicker').textContent = course.title;
}

async function loadCourses() {
  const list = document.querySelector('#courses');
  try {
    const response = await fetch('/data/courses.json');
    if (!response.ok) throw new Error();
    const { courses } = await response.json();
    if (!courses.length) {
      list.firstElementChild.textContent = 'No courses available yet.';
      return;
    }
    showPlace(courses);
    list.replaceChildren(...courses.map(course => {
      const link = document.createElement('a');
      link.className = 'row';
      link.href = 'lesson.html?course=' + encodeURIComponent(course.id);
      link.innerHTML = '<span><span class="term"></span><strong></strong><small></small></span>';
      if (['s1','s2'].includes(course.id)) {
        const image = new Image();
        image.alt = '';
        image.src = course.id + '.webp';
        link.prepend(image);
      }
      const parts = course.title.split(': ');
      if (parts.length > 1) link.querySelector('.term').textContent = parts.shift();
      link.querySelector('strong').textContent = parts.join(': ');
      const count = course.lessons.length;
      link.querySelector('small').textContent = count + (count === 1 ? ' lesson' : ' lessons');
      return link;
    }));
  } catch {
    list.firstElementChild.className = 'status error';
    list.firstElementChild.textContent = 'Courses could not load. Refresh the page to try again.';
  }
}
loadCourses();

// Back may restore an older account or reading position from the page cache.
window.addEventListener('pageshow', event => {
  if (event.persisted) location.reload();
});
