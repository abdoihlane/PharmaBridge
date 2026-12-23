const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const code = fs.readFileSync(require.resolve('../public/revision.js'),'utf8');
test('revision sorts real misses by accuracy, respects local review and requeues on a new miss',()=>{
  const data = new Map();
  function open(student) {
    return vm.runInNewContext(code + '\nrevision',{
      student, sessionValue:key => data.get(key),byAccuracy:(a,b) => a.correct/a.total - b.correct/b.total,
      localStorage:{setItem:(k,v) => data.set(k,v),removeItem:k => data.delete(k)},
      add:() => ({setAttribute(){}})
    });
  }
  const page = open('Ana');
  const topics = [[0,0],[1,1],[3,4],[0,1],[1,4]].map(([correct,total],lessonId) => ({lessonId,correct,total}));
  const ids = p => Array.from(p.queue(topics).pending,t => t.lessonId);
  assert.deepEqual(ids(page),[3,4,2]);
  const click = () => page.toggleButton({},topics[3],()=>{}).onclick();
  click();
  assert.deepEqual(ids(open('Ana')),[4,2]);
  assert.deepEqual(ids(open('Jo')),[3,4,2]);
  click();
  assert.deepEqual(ids(page),[3,4,2]);
  click();
  topics[3].total++;
  topics[3].correct++;
  assert.deepEqual(ids(page),[4,2]);
  topics[3].total++;
  assert.deepEqual(ids(page),[4,3,2]);
});
