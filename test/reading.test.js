const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const {courses} = require('../data/courses.json');
const script = fs.readFileSync(require.resolve('../public/reading.js'), 'utf8');

function open(student, data = new Map()) {
  const events = {};
  const window = {
    addEventListener(name, handler) { events[name] = handler; },
    scrollTo(x, y) { window.restored = y; }
  };
  const context = vm.createContext({
    student, location:{hash:""}, sessionValue:key => data.get(key),
    localStorage:{setItem:(k,v) => data.set(k,v), removeItem:k => data.delete(k)},
    document:window, window, scrollY:0, setTimeout, clearTimeout
  });
  const api = vm.runInContext(script + '\n({readingPlace,findLessons})', context);
  return {...api, events, context, window};
}

test('last-lesson migration and recents preserve account isolation and visit order', () => {
  const data = new Map([['pharmabridge.lastLesson:"student"','s1-l2']]);
  const {readingPlace} = open('student', data);
  assert.equal(readingPlace.recent()[0], 's1-l2');
  for (const id of ['s2-l1','s1-l3','s1-l2']) readingPlace.save(id);
  assert.deepEqual([...open('student',data).readingPlace.recent()], ['s1-l2','s1-l3','s2-l1']);
  assert.equal(open(null,data).readingPlace.recent().length, 0);
  assert.equal(open('other',data).readingPlace.recent().length, 0);
});
test('page exit flushes the reading position and reflows it on another width', () => {
  const data = new Map();
  const first = open(null,data);
  first.readingPlace.track('s1-l2', [{offsetTop:150,offsetHeight:200}]);
  first.context.scrollY = 200;
  first.events.scroll();
  first.events.pagehide();
  const second = open(null,data);
  second.readingPlace.track('s1-l2', [{offsetTop:190,offsetHeight:400}]);
  assert.equal(second.window.restored, 290);
  second.events.scroll();
  second.events.pagehide();
  const third = open(null,data);
  third.readingPlace.track('s1-l2', [{offsetTop:190,offsetHeight:400}]);
  assert.equal(third.window.restored, undefined);
});
test('catalog filter finds terms in the source text and handles empty matches', () => {
  const {findLessons} = open(null);
  assert.equal(findLessons(courses[0], 'ASPIRIN acid')[0].id, 's1-l2');
  assert.equal(findLessons(courses[1], 'adme')[0].id, 's2-l1');
  assert.equal(findLessons(courses[1], 'Receptors')[0].id, 's2-l2');
  assert.equal(findLessons(courses[1], 'unknown').length, 0);
  assert.equal(findLessons(courses[0], '').length, courses[0].lessons.length);
});

test('review links open the lesson from the start instead of jumping back to the quiz', () => {
  const data = new Map([['pharmabridge.position:null:s1-l2','{"index":0,"fraction":0.8}']]);
  const page = open(null, data);
  page.context.location.hash = '#review';
  page.readingPlace.track('s1-l2', [{offsetTop:190,offsetHeight:400}]);
  assert.equal(page.window.restored, undefined);
});
