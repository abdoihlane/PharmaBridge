// Study decisions stay local. Counts always come from the signed-in progress API.
const revision = (() => {
  const key = topic => 'pharmalab.review:' + JSON.stringify([student,topic.lessonId]);
  const misses = topic => topic.total - topic.correct;
  const reviewed = topic => sessionValue(key(topic)) === String(misses(topic));
  function queue(topics) {
    const weak = topics.filter(t => misses(t) > 0).sort((a,b) => byAccuracy(a,b) || misses(b)-misses(a));
    return {pending:weak.filter(t => !reviewed(t)), done:weak.filter(reviewed)};
  }
  function toggleButton(parent, topic, refresh, status) {
    const done = reviewed(topic);
    const button = add(parent,'button',done ? 'Undo review' : 'Mark reviewed','button quiet');
    button.setAttribute('aria-label',button.textContent + ' · ' + topic.title);
    button.onclick = () => {
      try {
        if (done) localStorage.removeItem(key(topic));
        else localStorage.setItem(key(topic),String(misses(topic)));
      } catch {
        status.textContent = 'Could not update your queue. Check browser storage.';
        return;
      }
      refresh();
    };
    return button;
  }
  async function lessonPanel(parent, id) {
    if (!student) return;
    let topics;
    try { ({topics} = await studyProgress()); } catch { return; }
    const current = topics.find(t => t.lessonId === id);
    if (!current || !misses(current)) return;
    const panel = add(parent,'section','','review-panel');
    function render(restore) {
      const done = reviewed(current);
      panel.replaceChildren();
      const status = add(panel,'p',done ? 'Reviewed on this device' : 'In your revision queue','term');
      status.setAttribute('role','status');
      add(panel,'p',current.correct + ' of ' + current.total + ' correct across saved quizzes.');
      const tools = add(panel,'div','','links');
      const button = toggleButton(tools,current,() => render(true),status);
      const next = queue(topics).pending[0];
      if (done && next) lessonLink(tools,next,'Review next · ' + next.title,'').hash = 'review';
      link(tools,'View queue','dashboard.html');
      if (restore) button.focus({preventScroll:true});
    }
    render(false);
  }
  return {queue,toggleButton,lessonPanel};
})();
