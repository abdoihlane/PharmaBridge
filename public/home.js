const username = localStorage.getItem('username');
if (localStorage.getItem('token') && username) {
  document.querySelector('#welcome').textContent = 'Welcome, ' + username;
  const note = document.querySelector('#note');
  const next = document.querySelector('#next');
  note.textContent = 'Choose a course to read or start a timed quiz.';
  document.querySelector('#progress').href = 'dashboard.html';
  document.querySelector('#progress small').textContent = 'See your scores and topics to review.';
  fetch('/api/results/progress', { headers: { Authorization: 'Bearer ' + localStorage.getItem('token') } })
    .then(response => {
      if (!response.ok) throw new Error();
      return response.json();
    }).then(({topics}) => {
      const review = topics.filter(t => t.total && t.correct < t.total)
        .sort((a,b) => a.correct/a.total - b.correct/b.total)[0];
      const topic = review || topics.find(t => !t.total);
      if (!topic) return;
      note.textContent = review ? topic.title + ' · ' + topic.correct + ' of ' + topic.total + ' correct. Review this lesson before your next quiz.'
        : 'Not practiced yet · ' + topic.title;
      next.textContent = review ? 'Review lesson →' : 'Open lesson →';
      next.href = 'lesson.html?id=' + encodeURIComponent(topic.lessonId);
    }).catch(() => { note.textContent = 'Progress unavailable. You can still browse the courses.'; });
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
