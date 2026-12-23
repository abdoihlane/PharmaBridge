function readingControls(page,course,lesson,article) {
  const owner = JSON.stringify(student || null);
  const sizeKey = 'pharmalab.type:' + owner;
  const focusKey = 'pharmalab.focus:' + owner;
  const bar = document.createElement('div');
  bar.className = 'reading-bar';
  page.prepend(bar);
  const outline = add(bar,'details','','outline');
  const handle = add(outline,'summary','Outline');
  const contents = add(outline,'div','','surface');
  add(contents,'p',course.title,'term');
  for (const [index,item] of course.lessons.entries()) {
    const row = lessonLink(contents,item,'','row');
    add(row,'small',String(index+1).padStart(2,'0'));
    add(row,'span',item.title);
    if (item === lesson) row.setAttribute('aria-current','page');
  }
  add(contents,'small','In focus mode, press [ or ] for the previous or next lesson. Escape exits focus mode.');
  document.addEventListener('click', event => {
    if (!outline.contains(event.target)) outline.open = false;
  });
  outline.addEventListener('focusout', event => {
    if (event.relatedTarget && !outline.contains(event.relatedTarget)) outline.open = false;
  });

  const sizes = [90,100,115,130,150];
  let size = Number(sessionValue(sizeKey));
  if (!sizes.includes(size)) size = 100;
  const group = add(bar,'div','','type-size');
  const smaller = add(group,'button','A−','button quiet');
  const level = add(group,'output');
  const larger = add(group,'button','A+','button quiet');
  smaller.setAttribute('aria-label','Decrease reading text size');
  larger.setAttribute('aria-label','Increase reading text size');
  const toggle = add(bar,'button','','button quiet focus-toggle');
  const progress = add(bar,'progress');
  progress.max = 100;
  progress.setAttribute('aria-label','Reading progress');
  function updateProgress() {
    const box = article.getBoundingClientRect();
    const start = page.querySelector('h1').getBoundingClientRect().top;
    const end = Math.min(innerHeight * .75, innerHeight - 32);
    const range = Math.max(1,box.bottom - start - end + bar.offsetHeight);
    progress.value = box.bottom <= end || scrollY + innerHeight >= document.documentElement.scrollHeight - 1
      ? 100 : Math.min(99,Math.round(100 * Math.max(0,bar.offsetHeight-start) / range));
    progress.title = progress.value + '% through the lesson';
  }
  function setSize() {
    page.style.setProperty('--scale',size / 100);
    level.textContent = size + '%';
    smaller.disabled = size === sizes[0];
    larger.disabled = size === sizes.at(-1);
  }
  function setFocus(active) {
    document.body.classList.toggle('focused',active);
    toggle.textContent = active ? 'Exit focus' : 'Focus';
    toggle.setAttribute('aria-pressed',String(active));
  }
  // Keep the same passage in view as the header or type size changes.
  function reflow(change) {
    const anchor = [...page.querySelectorAll('.goals,article p,.reference,.turns')]
      .find(node => node.getBoundingClientRect().bottom > bar.offsetHeight);
    const before = anchor?.getBoundingClientRect().top;
    const reading = scrollY > 0 && before < innerHeight;
    change();
    if (reading) window.scrollBy(0,anchor.getBoundingClientRect().top - before);
    updateProgress();
  }
  function adjust(delta) {
    size = sizes[sizes.indexOf(size)+delta];
    reflow(setSize);
    try { localStorage.setItem(sizeKey,String(size)); } catch {}
  }
  smaller.onclick = () => adjust(-1);
  larger.onclick = () => adjust(1);
  toggle.onclick = () => {
    const active = !document.body.classList.contains('focused');
    reflow(() => setFocus(active));
    try { sessionStorage.setItem(focusKey,String(active)); } catch {}
    toggle.focus({preventScroll:true});
  };
  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey ||
        event.target.closest('input,textarea,select,dialog,[contenteditable]')) return;
    if (outline.open && event.key === 'Escape') {
      outline.open = false;
      handle.focus();
      return;
    }
    if (!document.body.classList.contains('focused')) return;
    if (event.key === 'Escape') toggle.click();
    if (event.key === '[' || event.key === ']') {
      const index = course.lessons.indexOf(lesson) + (event.key === '[' ? -1 : 1);
      contents.querySelectorAll('a')[index]?.click();
    }
  });
  let active = false;
  try { active = sessionStorage.getItem(focusKey) === 'true'; } catch {}
  setFocus(active);
  setSize();
  window.addEventListener('scroll',updateProgress,{passive:true});
  window.addEventListener('resize',updateProgress);
  new ResizeObserver(updateProgress).observe(article);
  updateProgress();
}
