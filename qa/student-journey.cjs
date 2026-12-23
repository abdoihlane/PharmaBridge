// Optional browser regression suite. See README for external tooling.
const { chromium } = require('playwright-core');
const { spawn } = require('node:child_process');
const { randomBytes } = require('node:crypto');
const { mkdtemp, rm } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

async function journey(browser, baseURL, width) {
  const dark = [320, 768].includes(width);
  const page = await browser.newPage({
    baseURL, viewport:{width, height:800},
    colorScheme:dark ? 'dark' : 'light',
    reducedMotion:width === 390 ? 'reduce' : 'no-preference'
  });
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const username = 'Sam' + width;
  const password = randomBytes(12).toString('hex');
  const click = selector => page.locator(selector).first().click();
  const see = selector => page.locator(selector).first().waitFor({state:'visible'});
  const screen = async name => {
    await page.evaluate(() => document.fonts.ready);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, name);
    if (process.env.QA_SCREENSHOTS) {
      await page.screenshot({path:path.join(process.env.QA_SCREENSHOTS, width + '-' + name + '.jpg'),
        fullPage:true, animations:'disabled'});
    }
  };

  await page.goto('/');
  await see('#courses a');
  await screen('home');
  await click('[href="register.html"]');
  await screen('register');
  await click('[type=submit]');
  await see('#username[aria-invalid=true]');
  await page.fill('#username',username);
  await click('[type=submit]');
  await see('#password[aria-invalid=true]');
  await page.fill('#password',password);
  await click('#reveal');
  assert.equal(await page.getAttribute('#password','type'),'text');
  await click('#reveal');
  await click('[type=submit]');
  await see('#message.success');
  await screen('login');
  await page.fill('#username',username);
  await page.fill('#password','wrong');
  await click('[type=submit]');
  await see('#password[aria-invalid=true]');
  await page.fill('#password',password);
  await click('[type=submit]');
  await see('.profile');
  await see('#courses a');
  assert.match(await page.innerText('#welcome'),new RegExp(username));
  await click('nav [href="dashboard.html"]');
  await page.getByText('No saved attempts yet.').waitFor();
  await screen('empty');
  await click('nav [href="courses.html"]');
  await see('.subject');
  await screen('courses');
  await page.fill('input[type=search]', 'aspirin');
  assert.equal(await page.locator('.subject .row').count(),1);
  await page.fill('input[type=search]', '');
  await click('.subject h2 a');
  await see('.quiz-note a');
  await screen('outline');
  await click('.subject .row');
  await see('.turns a');
  await click('.turns a');
  await see('.quiz-note a');
  await screen('reader');
  await page.evaluate(() => scrollTo(0,300));
  await page.waitForFunction(() => Object.keys(localStorage).some(key => key.endsWith(':s1-l2')));
  await page.goto('/');
  await see('#recent a');
  assert.equal(await page.locator('#recent a').count(),2);
  await click('#next');
  await page.waitForFunction(() => Math.abs(scrollY - 300) < 2);
  await click('.quiz-note a');
  await see('#timer');
  await page.locator('input:visible').first().press('Space');
  await see('input:checked');
  await screen('question');
  await click('#next');
  const before = await page.innerText('#timer');
  await page.reload();
  await see('#previous');
  assert.ok((await page.innerText('#timer')) <= before);
  await click('#previous');
  await see('input:checked');
  await click('#check');
  assert.equal(await page.locator('#responses .blank').count(),2);
  await screen('review');
  await page.locator('#responses button').nth(1).click();
  await page.locator('input:visible').first().check();
  await page.locator('#navigator button').nth(2).click();
  await page.locator('input:visible').last().check();
  await click('#next');
  assert.equal(await page.locator('#responses .blank').count(),0);
  const scored = page.waitForResponse(response => response.url().endsWith('/submit'));
  await click('#submit-btn');
  const result = await (await scored).json();
  assert.ok(result.saved);
  await see('#topic-results a');
  assert.equal(await page.innerText('#result-score'), result.score + '%');
  await screen('result');
  await page.reload();
  await see('#topic-results a');
  assert.equal(await page.innerText('#result-score'), result.score + '%');
  const lowest = result.topics.sort((a,b) => a.correct/a.total - b.correct/b.total)[0];
  assert.ok((await page.locator('#topic-results a').first().getAttribute('href')).includes(lowest.lessonId));
  await click('#topic-results a');
  await see('.reader');
  assert.ok(page.url().includes(lowest.lessonId));
  await click('nav [href="exams.html"]');
  await see('[data-quiz]');
  await screen('exams');
  await click('[data-quiz]');
  await page.locator('input:visible').last().check();
  const draft = () => page.evaluate(() => Object.entries(sessionStorage).find(([key]) => key.startsWith('pharmabridge-attempt:'))?.[1]);
  const active = await draft();
  assert.ok(active);
  await click('nav [href="dashboard.html"]');
  await see('#resultsContainer a');
  await see('#progress-list a');
  assert.equal(await page.locator('#resultsContainer article').count(),1);
  await screen('progress');
  await click('#resultsContainer a');
  await see('#topic-results a');
  assert.equal(await draft(), active);
  await click('.brand');
  await see('#suggestion a');
  await see('#recent a');
  await screen('personal');
  await click('.profile summary');
  await screen('profile');
  await page.keyboard.press('Escape');
  await click('nav [href="ai-assistant.html"]');
  await page.fill('#chatInput','Explain ADME');
  await click('form button');
  await see('#chatBox a[href*="s2-l1"]');
  await screen('assistant');
  await click('#clear');
  await click('#prompts button');
  await see('#chatBox a[href*="s1-l1"]');
  await click('#theme');
  await page.reload();
  assert.equal(await page.getAttribute('html','data-theme'),dark ? 'light' : 'dark');
  await click('.profile summary');
  await click('#logout');
  await see('[href="register.html"]');
  await see('#courses a');
  assert.equal(await page.locator('#recent a').count(),0);
  assert.deepEqual(errors,[]);
  await page.close();
  console.log(width + 'px passed');
}

async function recovery(browser, baseURL) {
  const page = await browser.newPage({baseURL, viewport:{width:390,height:740}});
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  await page.route('**/data/courses.json', route => route.abort(), {times:1});
  await page.goto('/courses.html');
  await page.getByText('Try again').click();
  await page.waitForSelector('.subject');
  await page.goto('/ai-assistant.html');
  await page.route('**/data/courses.json', route => route.abort(), {times:1});
  await page.getByText('Receptors').click();
  await page.fill('#chatInput','draft');
  await page.getByText('Try again').click();
  await page.waitForSelector('#chatBox a[href*="s2-l2"]');
  assert.equal(await page.inputValue('#chatInput'),'draft');
  await page.goto('/exams.html');
  await page.locator('[data-quiz]').last().click();
  await page.click('#check');
  await page.reload();
  await page.waitForSelector('#responses button');
  assert.equal(await page.locator('#responses .blank').count(),3);
  // Lose the response *after* the server has accepted the blank guest attempt.
  let accepted;
  await page.route('**/submit', async route => {
    accepted = await (await route.fetch()).json();
    await route.abort();
  }, {times:1});
  await page.click('#submit-btn');
  await page.getByText('Retry submission').click();
  await page.waitForSelector('#result-heading');
  assert.equal(accepted.saved,false);
  assert.equal(await page.innerText('#result-score'),accepted.score + '%');
  assert.equal(await page.isVisible('#review'),false);
  await page.goto('/exam-taking.html');
  await page.waitForSelector('#error a');
  await page.click('#error a');
  await page.waitForSelector('#exam-list section');
  assert.deepEqual(errors,[]);
  await page.close();
  console.log('Recovery checks passed');
}

async function run() {
  const cwd = await mkdtemp(path.join(tmpdir(),'pharma-journey-'));
  const server = spawn(process.execPath,[require.resolve('../server.js')],{
    cwd,env:{...process.env, JWT_SECRET:randomBytes(32).toString('hex'),
      HOST:'127.0.0.1',PORT:'0',DATABASE_PATH:path.join(cwd,'qa.sqlite')}
  });
  let browser;
  try {
    const url = await new Promise((resolve,reject) => {
      server.once('error',reject);
      server.once('exit',() => reject(new Error('Test server stopped')));
      server.stdout.on('data', chunk => {
        const found = String(chunk).match(/http:\/\/127\.0\.0\.1:\d+/);
        if (found) resolve(found[0]);
      });
    });
    browser = await chromium.launch({executablePath:process.env.CHROMIUM});
    await require('./companion.cjs')(browser,url);
    if (process.argv.includes('--companion')) return;
    await recovery(browser,url);
    await Promise.all([320,390,768,1366].map(width => journey(browser,url,width)));
  } finally {
    server.kill();
    await browser?.close();
    await rm(cwd,{recursive:true,force:true});
  }
}
run().catch(err => {console.error(err); process.exitCode = 1;});
