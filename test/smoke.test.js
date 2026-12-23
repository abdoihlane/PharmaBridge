const test = require('node:test');
const assert = require('node:assert/strict');
const { spawn, spawnSync } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');

const sqlite3 = require('sqlite3');

const serverPath = path.join(__dirname, '..', 'server.js');

test('startup refuses an empty JWT secret before opening SQLite', async (t) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'pharmabridge-config-'));
  t.after(() => rm(cwd, { recursive: true, force: true }));
  const result = spawnSync(process.execPath, [serverPath], {
    cwd,
    env: { ...process.env, JWT_SECRET: '', DATABASE_PATH: path.join(cwd, 'unused.sqlite') },
    encoding: 'utf8',
    timeout: 5000,
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Set JWT_SECRET/);
  await assert.rejects(require('node:fs/promises').access(path.join(cwd, 'unused.sqlite')), { code: 'ENOENT' });
});

test('serves pages and isolates saved history by account', { timeout: 30000 }, async (t) => {
  const cwd = await mkdtemp(path.join(tmpdir(), 'pharmabridge-smoke-'));
  const databasePath = path.join(cwd, 'db', 'test.sqlite');
  const secret = randomBytes(32).toString('hex');
  const child = spawn(process.execPath, [serverPath], {
    cwd,
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '0',
      JWT_SECRET: secret,
      DATABASE_PATH: databasePath,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
  });

  let log = '';
  for (const stream of [child.stdout,child.stderr]) stream.on('data',chunk => { log += chunk; });
  const closed = new Promise(resolve => child.once('close', resolve));
  t.after(async () => {
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    await rm(cwd, { recursive: true, force: true });
  });

  const port = await new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Server startup timed out')), 5000);
    const fail = (err) => { clearTimeout(timer); reject(err); };
    let output = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => {
      output += chunk;
      const match = output.match(/PharmaBridge running on http:\/\/127\.0\.0\.1:(\d+)/);
      if (match) { clearTimeout(timer); resolve(match[1]); }
    });
    child.once('error', fail);
    child.once('exit', () => fail(new Error('Server exited before it was ready')));
  });
  const base = 'http://127.0.0.1:' + port;
  const request = (pathname, method = 'GET', body, token) => {
    const headers = {};
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    if (token) headers.Authorization = 'Bearer ' + token;
    return fetch(base + pathname, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  };

  await t.test('existing pages and catalog files are served', async () => {
    const pages = {
      '/': /<title>PharmaBridge/i,
      '/courses.html': /<title>Courses/i,
      '/lesson.html': /<title>Lesson/i,
      '/exams.html': /<title>Exams/i,
      '/exam-taking.html': /<title>Take Exam/i,
      '/dashboard.html': /<title>Dashboard/i,
      '/notebook.html': /<title>My notebook/i,
    };
    for (const [page, expectedTitle] of Object.entries(pages)) {
      const response = await request(page);
      assert.equal(response.status, 200, page);
      assert.match(response.headers.get('content-type'), /^text\/html/, page);
      assert.match(await response.text(), expectedTitle, page);
    }
    const courses = await request('/data/courses.json');
    assert.equal(courses.status, 200);
    assert.ok((await courses.json()).courses.every(c => c.lessons.every(l => l.paragraphs.length && l.source.url && l.examId)));
    assert.equal((await request('/data/exams.json')).status, 404);
    assert.equal((await request('/pharma.db')).status, 404);
    const catalog = await request('/api/exams');
    assert.equal(catalog.status, 200);
    for (const entry of (await catalog.json()).exams) {
      assert.deepEqual(Object.keys(entry).sort(), ['description', 'duration', 'id', 'passingScore', 'questionCount', 'title']);
    }
  });

  const password = randomBytes(16).toString('hex');
  const alice = { username: 'synthetic-alice', password };
  const bob = { username: 'synthetic-bob', password };
  let aliceToken, bobToken;
  await t.test('registration and login work', async () => {
    for (const account of [alice, bob]) {
      assert.equal((await request('/api/auth/register', 'POST', account)).status, 201);
    }
    const invalid = await request('/api/auth/login', 'POST', { ...alice, password: 'not-the-test-password' });
    assert.equal(invalid.status, 401);
    async function login(account) {
      const response = await request('/api/auth/login', 'POST', account);
      assert.equal(response.status, 200);
      const body = await response.json();
      assert.equal(typeof body.token, 'string');
      return body.token;
    }
    aliceToken = await login(alice);
    bobToken = await login(bob);
  });

  async function start(token, examId = 'chem-midterm') {
    const res = await request('/api/exams/' + examId + '/attempts', 'POST', undefined, token);
    assert.equal(res.status, 201);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    const data = await res.json();
    for (const q of data.exam.questions) assert.deepEqual(Object.keys(q).sort(), ['options', 'question']);
    return data;
  }

  const pathFor = id => '/api/exams/attempts/' + id;
  const submit = (id, answers, token, extras = {}) => request(pathFor(id) + '/submit', 'POST', { answers, ...extras }, token);

  await t.test('credentials reject malformed input and registration limits without interrupting login', async () => {
    for (const endpoint of ['register','login']) {
      for (const invalid of [undefined,[],{username:42,password},{username:'   ',password},
        {username:'bad\0name',password},{...alice,password:['bad']},{...alice,password:{}}]) {
        const response = await request('/api/auth/' + endpoint,'POST',invalid);
        assert.equal(response.status,400);
      }
    }
    assert.equal((await request('/api/auth/register','POST',{username:'x'.repeat(257),password})).status,400);
    assert.equal((await request('/api/auth/register','POST',{username:'new',password:'é'.repeat(37)})).status,400);
    assert.equal((await request('/api/auth/register','POST',alice)).status,409);
    assert.equal((await request('/api/auth/login','POST',alice)).status,200);
  });

  await t.test('invalid media, malformed JSON and excessive bodies fail cleanly', async () => {
    for (const [type,body,expected] of [
      ['text/plain','{}',415],['application/json','{"username":',400],
      ['application/json; charset=unsupported','{}',415],
      ['application/json',JSON.stringify({username:'x'.repeat(17000)}),413]
    ]) {
      const res = await fetch(base + '/api/auth/login',{method:'POST',headers:{'Content-Type':type},body});
      assert.equal(res.status,expected);
      assert.ok((await res.json()).error);
    }
    assert.equal((await request('/api/exams/chem-midterm/attempts','POST',[])).status,400);
  });

  await t.test('expired, incomplete and mismatched sessions cannot access accounts or guest attempts', async () => {
    const jwt = require('jsonwebtoken');
    const {userId,username} = jwt.decode(aliceToken);
    const guest = await start();
    const owned = await start(aliceToken);
    const expired = jwt.sign({userId,username}, secret, {expiresIn:-60});
    for (const token of [expired, jwt.sign({username},secret,{expiresIn:60}),
      jwt.sign({userId,username:bob.username},secret,{expiresIn:60}), jwt.sign({userId,username},secret)]) {
      assert.equal((await request('/api/results','GET',undefined,token)).status,403);
      assert.equal((await request('/api/results/progress','GET',undefined,token)).status,403);
      assert.equal((await request('/api/exams/chem-midterm/attempts','POST',undefined,token)).status,403);
      for (const row of [guest,owned]) {
        assert.equal((await request(pathFor(row.attemptId),'GET',undefined,token)).status,403);
        assert.equal((await submit(row.attemptId,[null,null,null],token)).status,403);
      }
    }
    assert.equal((await request(pathFor(owned.attemptId),'GET',undefined,aliceToken)).status,200);
    assert.equal((await request(pathFor(guest.attemptId))).status,200);
  });

  await t.test('results need login and the legacy score-writing route is disabled', async () => {
    assert.equal((await request('/api/results')).status, 401);
    assert.equal((await request('/api/results/progress')).status, 401);
    assert.equal((await request('/api/results', 'POST', { score: 100 }, aliceToken)).status, 405);
    assert.equal((await request('/api/exams/chem-midterm/attempts', 'POST', undefined, 'invalid-session')).status, 403);
    assert.equal((await request('/api/exams/unknown/attempts', 'POST')).status, 404);
  });

  await t.test('only the owner can resume or submit; resuming keeps the deadline', async () => {
    const attempt = await start(aliceToken);
    assert.equal(attempt.savedToAccount, true);
    for (const token of [undefined, bobToken]) {
      assert.equal((await request(pathFor(attempt.attemptId), 'GET', undefined, token)).status, 404);
      assert.equal((await submit(attempt.attemptId, [0, 1, 0], token)).status, 404);
    }
    const resumed = await request(pathFor(attempt.attemptId), 'GET', undefined, aliceToken);
    assert.equal(resumed.status, 200);
    const data = await resumed.json();
    assert.equal(data.expiresAt, attempt.expiresAt);
    assert.deepEqual(data.exam, attempt.exam);
  });

  await t.test('server validates choices, grades answers and makes retries idempotent', async () => {
    const { attemptId } = await start(aliceToken);
    for (const bad of [[0], [0, -1, 0], [0, '1', 0], [0, 1, 4], { 0: 0 }]) {
      assert.equal((await submit(attemptId, bad, aliceToken)).status, 400);
    }
    const responses = await Promise.all([
      submit(attemptId, [0, 2, 0], aliceToken, { score: 100, passed: true }),
      submit(attemptId, [0, 2, 0], aliceToken),
    ]);
    assert.ok(responses.every(r => r.status === 200));
    const results = await Promise.all(responses.map(r => r.json()));
    assert.deepEqual(results[0], results[1]);
    assert.equal(results[0].score, 67);
    assert.equal(results[0].passed, false);
    assert.equal(results[0].saved, true);
    const altered = await submit(attemptId, [0, 1, 0], aliceToken);
    assert.deepEqual(await altered.json(), results[0]);
    const resume = await request(pathFor(attemptId), 'GET', undefined, aliceToken);
    assert.deepEqual(await resume.json(), { result: results[0] });
  });

  await t.test('guest blank submission is scored but never saved to an account', async () => {
    const { attemptId } = await start(undefined);
    assert.equal((await submit(attemptId, [null, null, null], aliceToken)).status, 404);
    const result = await submit(attemptId, [null, null, null]);
    assert.equal(result.status, 200);
    const data = await result.json();
    assert.equal(data.correct, 0);
    assert.equal(data.saved, false);
    assert.equal(data.passed, false);
  });

  function changeFixture(sql, ...args) {
    return new Promise((resolve, reject) => {
      const fixture = new sqlite3.Database(databasePath);
      fixture.run(sql, args, err => fixture.close(closeErr => {
        if (err || closeErr) reject(err || closeErr);
        else resolve();
      }));
    });
  }

  await t.test('a past server deadline rejects submissions and cannot be reset by resuming', async () => {
    const { attemptId } = await start(aliceToken);
    await changeFixture('UPDATE exam_attempts SET expires_at = 0 WHERE id = ?', attemptId);
    assert.equal((await request(pathFor(attemptId), 'GET', undefined, aliceToken)).status, 410);
    assert.equal((await submit(attemptId, [0, 1, 0], aliceToken)).status, 410);
  });

  await t.test('history and topic counts exclude other users, guests and unverified legacy results', async () => {
    const { attemptId } = await start(bobToken, 'pharm-practice');
    assert.equal((await submit(attemptId, [1, 2, 0], bobToken)).status, 200);
    await changeFixture(`INSERT INTO exam_results (user_id, exam_id, exam_title, score, total_questions, passed)
      SELECT id, 'legacy-id', 'Legacy demo', 100, 3, 1 FROM users WHERE username = ?`, alice.username);
    const results = async token => (await request('/api/results', 'GET', undefined, token)).json();
    const aliceHistory = await results(aliceToken);
    assert.equal(aliceHistory.length, 2);
    assert.deepEqual(aliceHistory.map(r => [r.exam_id, r.verified]).sort(), [['chem-midterm', true], ['legacy-id', false]]);
    assert.deepEqual((await results(bobToken)).map(r => r.exam_id), ['pharm-practice']);
    const progress = async token => (await request('/api/results/progress', 'GET', undefined, token)).json();
    const aliceProgress = await progress(aliceToken);
    assert.equal(aliceProgress.attempts, 1);
    assert.deepEqual(aliceProgress.topics.map(t => [t.lessonId, t.correct, t.total]), [
      ['s1-l1', 1, 1], ['s1-l2', 1, 1], ['s1-l3', 0, 1], ['s2-l1', 0, 0], ['s2-l2', 0, 0],
    ]);
    const bobProgress = await progress(bobToken);
    assert.equal(bobProgress.attempts, 1);
    assert.equal(bobProgress.topics.find(t => t.lessonId === 's2-l2').correct, 2);
  });

  await t.test('conflicting concurrent submissions preserve a single owner result even after expiry', async () => {
    const {attemptId} = await start(bobToken);
    const choices = [[null,null,null],[0,1,0],[0,2,0]];
    const responses = await Promise.all(choices.map(answers => submit(attemptId,answers,bobToken)));
    const rows = await Promise.all(responses.map(r => {
      assert.equal(r.status,200);
      return r.json();
    }));
    for (const row of rows) assert.deepEqual(row,rows[0]);
    await changeFixture('UPDATE exam_attempts SET expires_at = 0 WHERE id = ?',attemptId);
    assert.deepEqual(await (await submit(attemptId,choices[0],bobToken)).json(),rows[0]);
    assert.equal((await submit(attemptId,choices[0],aliceToken)).status,404);
    assert.equal((await request(pathFor(attemptId),'GET',undefined,aliceToken)).status,404);
    const history = await (await request('/api/results','GET',undefined,bobToken)).json();
    assert.equal(history.filter(r => r.id === attemptId).length,1);
  });

  await t.test('a failed submission write preserves the original deadline and can be retried', async () => {
    const attempt = await start(aliceToken);
    await changeFixture(`CREATE TRIGGER reject_update BEFORE UPDATE ON exam_attempts
      BEGIN SELECT RAISE(FAIL, 'private-database-detail'); END`);
    const choices = [0,2,0];
    const failed = await submit(attempt.attemptId,choices,aliceToken);
    assert.equal(failed.status,500);
    assert.doesNotMatch(await failed.text(),/private-database-detail|sqlite/i);
    await changeFixture('DROP TRIGGER reject_update');
    const resumed = await request(pathFor(attempt.attemptId),'GET',undefined,aliceToken);
    assert.equal((await resumed.json()).expiresAt,attempt.expiresAt);
    const accepted = await submit(attempt.attemptId,choices,aliceToken);
    assert.equal(accepted.status,200);
    assert.equal((await accepted.json()).score,67);
  });

  await t.test('database failures omit private details, leave the app running and permit recovery', async () => {
    await changeFixture(`CREATE TRIGGER reject_insert BEFORE INSERT ON users
      BEGIN SELECT RAISE(FAIL, 'private-database-detail'); END`);
    const account = {username:'synthetic-recovery',password};
    const response = await request('/api/auth/register','POST',account);
    assert.equal(response.status,500);
    assert.deepEqual(await response.json(),{error:'Something went wrong. Please try again.'});
    await changeFixture('DROP TRIGGER reject_insert');
    assert.equal((await request('/api/auth/register','POST',account)).status,201);
    for (const value of ['private-database-detail',password,account.username,aliceToken,bobToken]) {
      assert.ok(!log.includes(value));
    }
  });
});
