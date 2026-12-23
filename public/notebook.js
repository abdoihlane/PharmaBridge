function noteError(error) {
  return error.name === 'Error' ? error.message : 'Could not save. Check browser storage and available space.';
}

function editNote(book, lesson, done) {
  const prior = book.entries[lesson.id] || {};
  const dialog = add(document.body,'dialog','','editor surface');
  dialog.setAttribute('aria-labelledby','note-title');
  add(dialog,'div','Personal note · This device only','kicker');
  add(dialog,'h2',lesson.title).id = 'note-title';
  const field = add(dialog,'textarea','','control');
  field.setAttribute('aria-label','Personal note');
  field.placeholder = 'What do you want to remember?';
  field.value = prior.note || '';
  field.autofocus = true;
  const error = add(dialog,'p','','status error');
  error.setAttribute('role','alert');
  const buttons = add(dialog,'div','','links');
  const save = add(buttons,'button','Save note','button');
  save.setAttribute('aria-keyshortcuts','Control+Enter Meta+Enter');
  const cancel = add(buttons,'button','Cancel','button quiet');
  async function commit(note) {
    for (const button of buttons.children) button.disabled = true;
    try {
      await book.save(lesson.id, {...prior,note});
    } catch (err) {
      error.textContent = noteError(err);
      for (const button of buttons.children) button.disabled = false;
      return;
    }
    dialog.close();
    done(note ? 'Note saved on this device.' : 'Note deleted.');
  }
  save.onclick = () => {
    if (!field.value.trim()) {
      error.textContent = 'Write a note before saving.';
      field.focus();
    } else commit(field.value.trim());
  };
  if (prior.note) {
    const remove = add(buttons,'button','Delete note','button quiet remove');
    remove.onclick = () => {
      if (confirm('Delete your note for this lesson?')) commit('');
    };
  }
  cancel.onclick = () => dialog.close();
  dialog.oncancel = event => {
    if (save.disabled || (field.value !== (prior.note || '') && !confirm('Discard unsaved changes?'))) event.preventDefault();
  };
  dialog.onclose = () => dialog.remove();
  field.onkeydown = event => {
    if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
      event.preventDefault();
      save.click();
    }
  };
  dialog.showModal();
}

function noteButtons(parent, book, lesson, changed, status) {
  const prior = book.entries[lesson.id] || {};
  const mark = add(parent,'button','','button quiet bookmark');
  mark.title = prior.bookmark ? 'Remove bookmark' : 'Bookmark lesson';
  mark.setAttribute('aria-pressed',String(!!prior.bookmark));
  mark.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M6 3h12v18l-6-4-6 4z"/></svg>';
  mark.append(prior.bookmark ? 'Bookmarked' : 'Bookmark');
  const edit = add(parent,'button', prior.note ? 'Edit note' : 'Add note','button quiet write-note');
  edit.onclick = () => editNote(book,lesson, msg => changed(msg,'.write-note'));
  mark.onclick = async () => {
    mark.disabled = edit.disabled = true;
    try {
      await book.save(lesson.id, {...prior, bookmark:!prior.bookmark});
    } catch (err) {
      mark.disabled = edit.disabled = false;
      status.textContent = noteError(err);
      return;
    }
    changed(prior.bookmark ? 'Bookmark removed.' : 'Bookmarked on this device.', '.bookmark');
  };
}

async function openBook(parent, lesson) {
  const login = lesson ? 'login.html?lesson=' + encodeURIComponent(lesson.id) : 'login.html?next=notebook';
  if (student) {
    try {
      // Use an existing authenticated read to check the session. No notebook
      // data is sent, even when the student edits or deletes a note.
      await studyProgress();
      return await notebookStore.open();
    } catch (err) {
      parent.replaceChildren();
      if (![401,403].includes(err.status) && (!crypto.subtle || sessionValue(notebookStore.session))) {
        retry(parent,'Notebook unavailable. Check your connection and browser storage. Existing entries are unchanged.');
        return;
      }
    }
  }
  parent.replaceChildren();
  link(parent, student ? 'Log in again to unlock your notebook' : 'Log in to save notes and bookmarks', login);
}

async function attachNotebook(parent,lesson) {
  const book = await openBook(parent, lesson);
  if (!book) return;
  const tools = add(parent,'div','','links');
  const status = add(parent,'small','Saved on this device only.');
  status.setAttribute('role','status');
  function render(message, target) {
    tools.replaceChildren();
    noteButtons(tools,book,lesson,render,status);
    link(tools,'Notebook →','notebook.html');
    if (message) status.textContent = message;
    if (target) tools.querySelector(target).focus({preventScroll:true});
  }
  render();
}

async function showNotebook(root) {
  const book = await openBook(root);
  if (!book) return;
  const {courses} = await getJSON('/data/courses.json');
  const lessons = courses.flatMap(course => course.lessons.map(lesson => ({...lesson, course:course.title})));
  root.replaceChildren();
  const controls = add(root,'div','','filters');
  const search = add(controls,'input','','control');
  search.type = 'search';
  search.placeholder = 'Search notes, lessons or subjects';
  search.setAttribute('aria-label', search.placeholder);
  const filter = add(controls,'select','','control');
  filter.setAttribute('aria-label','Filter notebook');
  for (const [value,label] of [['','All entries'],['bookmark','Bookmarks'],['note','Notes']]) {
    add(filter,'option',label).value = value;
  }
  const status = add(root,'p','','status');
  status.setAttribute('role','status');
  const list = add(root,'div');
  function render(message = '', focusId, target) {
    const saved = lessons.filter(l => book.entries[l.id]);
    controls.hidden = !saved.length;
    const query = search.value.trim().toLowerCase();
    const matches = saved.filter(lesson => {
      const entry = book.entries[lesson.id];
      return (!filter.value || entry[filter.value]) &&
        [lesson.title,lesson.course,entry.note].join(' ').toLowerCase().includes(query);
    }).sort((a,b) => book.entries[b.id].updated - book.entries[a.id].updated);
    list.replaceChildren();
    status.textContent = message || (matches.length === 1 ? '1 entry' : matches.length + ' entries');
    if (!saved.length) {
      add(list,'h2','Your first page is ready.');
      add(list,'p','Open a lesson to add a personal note or bookmark it for later.');
      link(list,'Choose a lesson →','courses.html','button');
    } else if (!matches.length) {
      add(list,'p','No entries match your search or filter.');
      add(list,'button','Clear filters','button quiet').onclick = () => {
        search.value = filter.value = '';
        render();
        search.focus();
      };
    }
    let restore;
    for (const lesson of matches) {
      const entry = book.entries[lesson.id];
      const page = add(list,'article','','journal-page');
      add(page,'small',lesson.course,'term');
      lessonLink(add(page,'h2'),lesson,lesson.title,'');
      if (entry.note) add(page,'p',entry.note,'handnote');
      const actions = add(page,'div','','links');
      noteButtons(actions,book,lesson,(msg,selector) => render(msg,lesson.id,selector),status);
      if (lesson.id === focusId) restore = actions.querySelector(target);
    }
    if (focusId) (restore || (saved.length ? search : list.querySelector('a'))).focus();
  }
  search.oninput = filter.onchange = () => render();
  render();
}
const journal = document.querySelector('#journal-body');
if (journal) showNotebook(journal).catch(() => retry(journal,'Could not load the lesson index.'));
