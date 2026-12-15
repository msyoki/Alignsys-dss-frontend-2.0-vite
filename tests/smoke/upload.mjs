// Smoke test: the upload panel on the dashboard. Choosing files, a file that can't be used
// (listed with the reason, never uploaded), merging two files (name field, numbered rows in
// a collapsible list), dropping files anywhere on the page, the four buttons, the upload
// progress while preparing, and the panel fitting a short screen with the list open.
// Run with: npm run smoke -- upload
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [], timezone: 'Pacific/Kiritimati' }; // far from the test machine's zone
const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);

// Files to pick: the sample PDF, a Word file and an archive that isn't supported.
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dss-upload-'));
const pdf = path.resolve('tests/smoke/fixtures/Sample.pdf');
const docx = path.join(dir, 'Schedule A.docx'); fs.writeFileSync(docx, 'not really a word file');
const zip = path.join(dir, 'Site photos.zip'); fs.writeFileSync(zip, 'zip');

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 900 });
const uploads = [];
let releaseUpload = null;
await page.setRequestInterception(true);
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
  if (/uploadOthers\/multi-files|upload\/multi-file/.test(u)) {
    uploads.push({ url: u, body: r.postData() || '' });
    // Held until the test has looked at the progress view.
    releaseUpload = () => r.respond({ status: 500, contentType: 'application/json', headers: h, body: JSON.stringify({ error: 'test stop' }) });
    return undefined;
  }
  const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : r.method() === 'GET' ? '[]' : '{}';
  r.respond({ status: 200, contentType: 'application/json', headers: h, body });
});
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
page.on('dialog', (d) => d.dismiss()); // none expected: a failed upload shows in the panel (see upload-error.mjs)
await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
// Record what each upload sends (the test browser doesn't expose multipart bodies).
await page.evaluateOnNewDocument(() => {
  window.__sent = [];
  const send = XMLHttpRequest.prototype.send;
  XMLHttpRequest.prototype.send = function (body) {
    if (body instanceof FormData) window.__sent.push([...body.entries()].map(([k, v]) => `${k}=${v instanceof File ? v.name : v}`));
    return send.call(this, body);
  };
});
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await wait(4000);

const has = (t) => page.evaluate((t) => document.body.innerText.includes(t), t);
const pick = async (...files) => { const input = await page.$('[data-testid=file-input]'); await input.uploadFile(...files); await wait(500); };
const ACTION_LABELS = ['I want to sign myself now', 'I want to send to others to sign', 'I want to save for later', 'I want to cancel & upload again'];
const actions = () => page.evaluate((labels) => labels.map((l) => { const b = [...document.querySelectorAll('.fu-actions button')].find((x) => x.innerText.trim() === l); return b ? (b.disabled ? 'off' : 'on') : 'missing'; }).join(','), ACTION_LABELS);
const clickButton = (label) => page.evaluate((l) => [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === l).click(), label);

{ const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Pacific/Kiritimati', hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  const want = `${h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'}, Test`;
  const got = await page.evaluate(() => document.querySelector('.fu-greeting')?.innerText || '');
  check("empty state: greeting by the hour in the user's time zone, then the question", got === want && await has('What are we signing today?'), `${got} vs ${want}`); }
check('empty state: drop area and Select File/s from Device', await has('Drop files anywhere on this page') && await has('Select File/s from Device'));

// One PDF plus an unsupported file
await pick(pdf, zip);
check('the list opens by itself to show the file that can\'t be used', await has('Sample.pdf') && await page.$$eval('.fu-row', (t) => t.length) === 2);
check("the archive is listed with the reason", await has("This file type isn't supported") && await has("1 file can't be used."));
let acts = await actions();
check('the four buttons: only cancel works while a file can\'t be used', acts === 'off,off,off,on', acts);
await page.evaluate(() => [...document.querySelectorAll('.fu-alert button')][0].click()); await wait(300);
acts = await actions();
check('removing it enables all four', acts === 'on,on,on,on' && (await has('1 file ready')), acts);
check('then the list folds to one line', !(await page.$('.fu-rows')) && (await has('Uploaded files (1)')));
check('no name field for one file', !(await page.$('.fu-name')));

// Drop a Word file anywhere on the page (whole-page drop target)
const dropped = await page.evaluate(async () => {
  const file = new File(['x'], 'Schedule A.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  const dt = new DataTransfer(); dt.items.add(file);
  const target = document.querySelector('#col2') || document.body; // the documents list, not the panel
  target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
  await new Promise((r) => setTimeout(r, 200));
  const overlay = !!document.querySelector('.fu-overlay') && /Drop to add/.test(document.body.innerText);
  target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  await new Promise((r) => setTimeout(r, 300));
  return { overlay, gone: !document.querySelector('.fu-overlay') };
});
check('dragging files over the page shows the drop overlay', dropped.overlay, JSON.stringify(dropped));
check('dropping adds the file and hides the overlay', dropped.gone && (await has('2 files → one PDF')) && (await has('Schedule A.docx')));
check('two files: name field and summary line', !!(await page.$('.fu-name')) && (await has('Uploaded files (2)')));
await page.click('.fu-sum'); await wait(200);
const order = await page.$$eval('.fu-num', (n) => n.map((x) => x.innerText).join(','));
check('opening the list shows the rows numbered in merge order', order === '1,2', order);

// Send to others: uploads both files and shows progress
await page.type('.fu-name input', 'Supply agreement');
await page.screenshot({ path: 'tests/smoke/shots/upload-ready.png' });
{ let b = await page.evaluate(() => {
    const panel = document.querySelector('.fu').getBoundingClientRect();
    const els = [...document.querySelectorAll('.fu-actions button')];
    const btns = els.map((x, i) => { const r = x.getBoundingClientRect(); return { w: Math.round(r.width), l: Math.round(r.left - panel.left), r: Math.round(panel.right - r.right), h: Math.round(r.height), gap: i ? Math.round(r.top - els[i - 1].getBoundingClientRect().bottom) : Math.round(r.top - document.querySelector('.fu-actions-title').getBoundingClientRect().bottom) }; });
    const t = document.querySelector('.fu-actions-title');
    btns.title = { text: t?.innerText, above: Math.round(t.getBoundingClientRect().top - document.querySelector('.fu-name').getBoundingClientRect().bottom) };
    return { btns, title: btns.title };
  });
  const title = b.title; b = b.btns;
  const same = b.every((x) => x.w === b[0].w);
  check('the four buttons: one width (240–300px), centred, labels on one line', same && b[0].w >= 240 && b[0].w <= 300 && b.every((x) => Math.abs(x.l - x.r) <= 2 && x.h === 36), JSON.stringify(b));
  check('a heading over the buttons, 24px below the name field', title.text === 'What would you like to do next?' && title.above === 24, JSON.stringify(title));
  check('10px from the heading to the first button, 12px between them', b[0].gap === 10 && b.slice(1).every((x) => x.gap === 12), JSON.stringify(b.map((x) => x.gap))); }
await clickButton('I want to send to others to sign');
await wait(800);
check('preparing view shows the steps', await has('Uploading 2 files') && await has('Converting to PDF and merging'));
check('files are locked while preparing', !(await page.$('[aria-label^="Remove "]')));
{ const sent = await page.evaluate(() => window.__sent);
  const fields = (sent[0] || []).join(' | ');
  check('one upload with both files and the name', uploads.length === 1 && sent.length === 1 && fields.includes('formFile=Sample.pdf') && fields.includes('formFile=Schedule A.docx') && fields.includes('Supply agreement') && !fields.includes('Site photos.zip'), fields); }
releaseUpload?.(); await wait(800);
check('after a failed upload the files are still there, with the reason in the panel', await has('2 files → one PDF') && await has('A problem on our side'));

// Ten files with the list open on a short screen: the buttons stay in view, the list scrolls
await pick(...Array(8).fill(pdf));
await page.setViewport({ width: 1366, height: 650 }); await wait(400);
if (!(await page.$('.fu-rows'))) { await page.click('.fu-sum'); await wait(200); }
const fit = await page.evaluate(() => {
  const btns = [...document.querySelectorAll('.fu-actions button')];
  const list = document.querySelector('.fu-rows');
  return { count: document.querySelectorAll('.fu-rows .fu-row').length, bottom: Math.round(btns[btns.length - 1].getBoundingClientRect().bottom), vh: innerHeight, scrolls: list.scrollHeight > list.clientHeight };
});
check('10 files, list open, short screen: the four buttons stay on screen', fit.count === 10 && fit.bottom <= fit.vh, JSON.stringify(fit));
check('the list scrolls inside itself', fit.scrolls, JSON.stringify(fit));
await page.screenshot({ path: 'tests/smoke/shots/upload-ten.png' });
await page.setViewport({ width: 1366, height: 900 }); await wait(300);

// Cancel and upload again
await clickButton('I want to cancel & upload again'); await wait(300);
check('cancel & upload again clears the panel', await has('Drop files anywhere on this page'));
await page.screenshot({ path: 'tests/smoke/shots/upload.png' });
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
fs.rmSync(dir, { recursive: true, force: true });
