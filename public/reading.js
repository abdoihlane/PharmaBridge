// Keep the original last-lesson key for students returning from older versions.
const readingPlace = (() => {
  const account = JSON.stringify(student || null);
  const lastKey = 'pharmabridge.lastLesson:' + account;
  const recentKey = 'pharmabridge.recent:' + account;
  const positionKey = id => 'pharmabridge.position:' + account + ':' + id;

  function recent() {
    const last = sessionValue(lastKey);
    let ids;
    try { ids = JSON.parse(sessionValue(recentKey)); } catch {}
    return [...new Set([last, ...(Array.isArray(ids) ? ids : [])])].filter(Boolean).slice(0, 4);
  }
  function save(id) {
    const ids = [id, ...recent().filter(item => item !== id)].slice(0, 4);
    try {
      localStorage.setItem(lastKey, id);
      localStorage.setItem(recentKey, JSON.stringify(ids));
      return true;
    } catch { return false; }
  }
  function track(id, sections) {
    const key = positionKey(id);
    // Save a section and the fraction read so changes in viewport or type size
    // don't strand readers on an arbitrary pixel after a reload.
    let saved;
    try { saved = JSON.parse(sessionValue(key)); } catch {}
    if (location.hash !== '#review' && sections[saved?.index] && Number.isFinite(saved.fraction)) {
      const section = sections[saved.index];
      window.scrollTo(0, section.offsetTop + section.offsetHeight * saved.fraction);
    }
    let changed = false;
    function persist() {
      if (!changed) return;
      changed = false;
      const index = sections.findLastIndex(node => node.offsetHeight && node.offsetTop <= scrollY);
      const section = sections[index];
      try {
        if (!section || scrollY < 24) localStorage.removeItem(key);
        else localStorage.setItem(key, JSON.stringify({index,
          fraction:(scrollY - section.offsetTop) / Math.max(1, section.offsetHeight)}));
      } catch {}
    }
    let task;
    window.addEventListener('scroll', () => {
      changed = true;
      clearTimeout(task);
      task = setTimeout(persist, 150);
    }, {passive:true});
    window.addEventListener('pagehide', persist);
    document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });
  }
  return {recent, save, track};
})();

function findLessons(course, query) {
  const words = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  if (!query.trim()) return course.lessons;
  if (!words.length) return [];
  function matches(value) {
    const text = value.toLowerCase();
    return words.every(word => text.includes(word) ||
      (word.length > 4 && word.endsWith('s') && text.includes(word.slice(0,-1))));
  }
  // A lesson about the term comes before a passing mention in another lesson.
  return course.lessons.filter(lesson =>
    matches([course.title, lesson.title, ...lesson.goals, ...lesson.paragraphs].join(' ')))
    .sort((a,b) => Number(matches(b.title)) - Number(matches(a.title)));
}
