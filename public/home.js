const username = localStorage.getItem('username');
if (localStorage.getItem('token') && username) {
  document.querySelector('#login').hidden = document.querySelector('#register').hidden = true;
  document.querySelector('#logout').hidden = false;
  document.querySelector('#welcome').textContent = 'Welcome, ' + username;
  document.querySelector('#note').textContent = 'Choose a lesson, take a timed quiz or check your progress for topics to review.';
  document.querySelector('#progress').href = 'dashboard.html';
  document.querySelector('#progress small').textContent = 'See your scores and topics to review.';
}
document.querySelector('#logout').addEventListener('click', () => {
  localStorage.removeItem('token');
  localStorage.removeItem('username');
  location.href = 'index.html';
});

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
      link.innerHTML = '<svg aria-hidden="true"><use href="#book"/></svg><span><span class="term"></span><strong></strong><small></small></span>';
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
