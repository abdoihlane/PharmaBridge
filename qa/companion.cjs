const assert = require('node:assert/strict');
const {randomBytes} = require('node:crypto');
const path = require('node:path');

module.exports = async function companion(browser, baseURL) {
  const context = await browser.newContext({baseURL,viewport:{width:320,height:740},colorScheme:'dark'});
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  const secret = randomBytes(12).toString('hex');
  const note = 'Revisit the diagram <b>tomorrow</b>';
  const capture = async name => {
    await page.evaluate(() => document.fonts.ready);
    const width = page.viewportSize().width;
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width,name);
    if (process.env.QA_SCREENSHOTS) await page.screenshot({
      path:path.join(process.env.QA_SCREENSHOTS,width+'-'+name+'.jpg'),fullPage:true,animations:'disabled'
    });
  };
  async function login(username) {
    await page.goto('/login.html?next=notebook');
    await page.fill('#username', username);
    await page.fill('#password', secret);
    await page.click('button[type=submit]');
    await page.waitForSelector('.filters',{state:'attached'});
  }
  async function logout() {
    await page.click('.profile summary');
    await page.click('#logout');
    await page.waitForSelector('[href="register.html"]');
  }
  for (const username of ['Ana','Jo']) {
    const response = await page.request.post('/api/auth/register',{data:{username,password:secret}});
    assert.equal(response.status(),201);
  }
  await login('Ana');
  await page.getByText('Your first page is ready.').waitFor();
  await capture('empty-notebook');
  await page.goto('/lesson.html?id=s1-l1');
  await page.click('.bookmark');
  await page.waitForSelector('.bookmark[aria-pressed=true]');
  await page.click('.write-note');
  await page.fill('textarea',note);
  await capture('editor');
  await page.keyboard.press('Control+Enter');
  await page.getByText('Edit note').waitFor();
  await page.reload();
  await page.waitForSelector('.bookmark[aria-pressed=true]');
  await page.click('.book-link');
  await page.waitForSelector('.handnote');
  assert.equal(await page.innerText('.handnote'), note);
  assert.equal(await page.locator('.handnote b').count(),0);
  assert.equal(await page.evaluate(value => JSON.stringify(localStorage).includes(value),note),false);
  await page.fill('input[type=search]','tomorrow');
  await page.selectOption('select','bookmark');
  await capture('notebook');
  for (const width of [390,768,1366]) {
    await page.setViewportSize({width,height:740});
    await page.emulateMedia({colorScheme:'light'});
    await capture('notebook');
  }
  await page.setViewportSize({width:320,height:740});
  await page.emulateMedia({colorScheme:'dark'});
  await page.click('.write-note');
  await page.fill('textarea','Revised text');
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function(key,value) {
      if (key.startsWith('pharmalab.notebook.')) {
        Storage.prototype.setItem = original;
        throw new DOMException('Full','QuotaExceededError');
      }
      return original.call(this,key,value);
    };
  });
  await page.click('.editor .button');
  await page.getByText(/Could not save/).waitFor();
  assert.equal(await page.inputValue('textarea'),'Revised text');
  await page.click('.editor .button');
  await page.getByText('Clear filters').click();
  await page.getByText('Revised text').waitFor();
  const other = await page.context().newPage();
  await other.goto('/notebook.html');
  await other.waitForSelector('.handnote');
  await logout();
  await other.waitForSelector('main a[href*="login"]');
  assert.equal(await other.locator('.handnote').count(),0);
  await other.close();
  await login('Jo');
  assert.equal(await page.locator('.journal-page').count(),0);
  await logout();
  await login('Ana');
  await page.getByText('Revised text').waitFor();
  await page.selectOption('select','note');
  await page.click('.journal-page h2 a');
  await page.waitForURL('**/lesson.html?id=s1-l1');
  await page.click('.write-note');
  page.once('dialog', dialog => dialog.accept());
  await page.click('.editor .remove');
  await page.getByText('Add note').waitFor();
  await page.click('.book-link');
  await page.click('.bookmark');
  await page.getByText('Your first page is ready.').waitFor();
  assert.deepEqual(errors,[]);
  console.log('Notebook, switching accounts, returning login and cross-tab logout passed');
  await page.goto('/dashboard.html');
  await page.getByText('Finish a quiz to build your revision queue.').waitFor();
  async function blankPractice() {
    await page.goto('/exams.html');
    await page.locator('[data-quiz]').last().click();
    await page.click('#check');
    await page.click('#submit-btn');
    await page.click('#review');
    await page.waitForSelector('.revision-row');
  }
  await blankPractice();
  await capture('queue');
  await page.click('#progress-list a.button');
  await page.click('.review-panel button');
  await page.click('.review-panel a[href="dashboard.html"]');
  await page.waitForSelector('#reviewed button');
  await page.reload();
  await page.click('#reviewed button');
  assert.equal(await page.locator('#progress-list .revision-row').count(),2);
  await page.locator('#progress-list button').first().click();
  await blankPractice();
  assert.equal(await page.locator('#progress-list .revision-row').count(),2);
  assert.deepEqual(errors,[]);
  console.log('Revision queue, lesson links, undo and requeue passed');
  await page.goto('/lesson.html?id=s1-l1');
  await page.click('.focus-toggle');
  await page.click('[aria-label="Increase reading text size"]');
  await page.click('.outline summary');
  await capture('outline-focus');
  await page.keyboard.press('Escape');
  assert.equal(await page.isVisible('.outline .surface'),false);
  await page.keyboard.press(']');
  await page.waitForURL('**/lesson.html?id=s1-l2');
  await page.waitForSelector('.focused .reader');
  assert.equal(await page.innerText('output'),'115%');
  assert.equal(await page.isVisible('header'),false);
  const lesson = require('../data/courses.json').courses[0].lessons[1];
  assert.deepEqual(await page.locator('.reader article p').allTextContents(),lesson.paragraphs);
  await page.evaluate(() => scrollTo(0,document.body.scrollHeight));
  await page.waitForFunction(() => document.querySelector('progress').value === 100);
  await page.waitForFunction(() => Object.keys(localStorage).some(k => k.endsWith(':s1-l2')));
  await page.reload();
  await page.waitForFunction(() => scrollY > 0);
  await page.evaluate(() => scrollTo(0,0));
  for (const width of [320,390,768,1366]) {
    await page.setViewportSize({width,height:740});
    await page.emulateMedia({colorScheme:width === 320 ? 'dark' : 'light'});
    await capture('focus');
  }
  await page.keyboard.press('[');
  await page.waitForURL('**/lesson.html?id=s1-l1');
  await page.waitForSelector('.focused .reader');
  await page.keyboard.press('Escape');
  await page.waitForSelector('header');
  await page.click('[aria-label="Decrease reading text size"]');
  assert.equal(await page.innerText('output'),'100%');
  assert.deepEqual(errors,[]);
  console.log('Focus, keyboard, text size, reading progress, resume and content parity passed');
  await context.close();
};
