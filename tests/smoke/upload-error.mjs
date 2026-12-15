// Smoke test: a failed upload on the dashboard shows in the upload panel instead of a browser
// alert, with the reason from the API response: 413 too large (readable), 413 hidden by
// missing CORS headers (seen as a network error), 500. Try again repeats the action, Dismiss
// hides it, changing the name clears it, the files stay. Fits a 360px phone.
// Run with: npm run smoke -- upload-error
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
let next = '413'; // how the next upload is answered
let uploads = 0, alerts = 0;
const errors = [];

const open = async (w, h, single = false) => {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, isMobile: w < 1000, hasTouch: w < 1000 });
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    if (/uploadOthers\/multi-files|upload\/multi-file/.test(u)) {
      uploads += 1;
      const html = '<html><body><h1>413 Request Entity Too Large</h1></body></html>';
      if (next === '413') return r.respond({ status: 413, contentType: 'text/html', headers: cors, body: html });
      if (next === '413-nocors') return r.respond({ status: 413, contentType: 'text/html', body: html }); // the browser hides it
      return r.respond({ status: 500, contentType: 'application/json', headers: cors, body: JSON.stringify({ error: 'boom' }) });
    }
    const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : r.method() === 'GET' ? '[]' : '{}';
    r.respond({ status: 200, contentType: 'application/json', headers: cors, body });
  });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  page.on('dialog', (d) => { alerts += 1; d.dismiss(); });
  await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(4000);
  // Two files (~1.2 MB in all), added by dropping them on the page.
  await page.evaluate(async (single) => {
    const big = new File([new Uint8Array(1200 * 1024)], 'Scans.pdf', { type: 'application/pdf' });
    const small = new File(['x'], 'Schedule A.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
    const dt = new DataTransfer();
    if (single) dt.items.add(new File([new Uint8Array(1900 * 1024)], 'M-Files New Cloud - Architecture and Security.pdf', { type: 'application/pdf' }));
    else { dt.items.add(big); dt.items.add(small); }
    const target = document.querySelector('#col2') || document.body;
    target.dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
    await new Promise((r) => setTimeout(r, 200));
    target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt }));
  }, single);
  await wait(600);
  return page;
};
const card = (page) => page.evaluate(() => {
  const c = document.querySelector('.fu [role=alert]');
  return { shown: !!c, text: c?.innerText.replace(/\s+/g, ' ') || '', eyebrow: document.querySelector('.fu-eyebrow')?.innerText || '', files: document.body.innerText.includes('2 files → one PDF') };
});
const clickButton = (page, label) => page.evaluate((l) => [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === l && x.offsetParent).click(), label);

{
  const page = await open(1366, 900);
  await page.type('.fu-name input', 'Supply agreement');
  await clickButton(page, 'I want to send to others to sign'); await wait(1500);
  let c = await card(page);
  check('413: a card in the panel, not a browser alert', c.shown && alerts === 0 && /upload failed/i.test(c.eyebrow), JSON.stringify({ ...c, alerts }));
  check('413: short title, the document and its size, then what to do', /Too large to send/.test(c.text) && /Supply agreement · 2 files/.test(c.text) && /1\.2 MB/.test(c.text) && /Remove a file, or upload smaller copies/.test(c.text), c.text);
  check('413: Try again and a Dismiss ✕ on the title line, files kept', /Try again/.test(c.text) && !!(await page.$('.fu [role=alert] [aria-label=Dismiss]')) && c.files, c.text);
  await page.screenshot({ path: 'tests/smoke/shots/upload-error.png' });

  next = '413-nocors';
  await clickButton(page, 'Try again'); await wait(1500);
  c = await card(page);
  check('Try again repeats the upload', uploads === 2, String(uploads));
  check('413 hidden by CORS: "didn\'t go through", may be too large, with the size', /Upload didn't go through/.test(c.text) && /too large for the server/.test(c.text) && /1\.2 MB/.test(c.text), c.text);

  await page.click('.fu [role=alert] [aria-label=Dismiss]'); await wait(300);
  c = await card(page);
  check('Dismiss hides it', !c.shown && /ready/i.test(c.eyebrow), JSON.stringify(c));

  next = '500';
  await clickButton(page, 'I want to save for later'); await wait(1500);
  c = await card(page);
  check('500 on save for later: "Something went wrong" (used to fail silently)', /Something went wrong/.test(c.text) && /A problem on our side/.test(c.text), c.text);
  await page.type('.fu-name input', ' v2'); await wait(300);
  check('changing the name clears it', !(await card(page)).shown);
  check('no browser alerts at all', alerts === 0, String(alerts));
  await page.close();
}
{
  next = '413';
  const page = await open(360, 740);
  await page.type('.fu-name input', 'Supply agreement');
  await clickButton(page, 'I want to sign myself now'); await wait(1500);
  const m = await page.evaluate(() => {
    const c = document.querySelector('.fu [role=alert]'); const r = c?.getBoundingClientRect();
    const t = [...c.querySelectorAll('button')].find((b) => b.innerText.includes('Try again'))?.getBoundingClientRect();
    return { shown: !!c, right: r && Math.round(r.right), tryW: t && Math.round(t.width), sideways: document.documentElement.scrollWidth > innerWidth, text: c?.innerText.replace(/\s+/g, ' ') };
  });
  check('360px: the card fits, Try again shows, nothing scrolls sideways', m.shown && m.right <= 360 && m.tryW > 60 && !m.sideways && /Too large to sign/.test(m.text), JSON.stringify(m));
  await page.screenshot({ path: 'tests/smoke/shots/upload-error-phone.png' });
  await page.close();
}
{
  next = '413';
  const page = await open(1366, 900, true);
  await clickButton(page, 'I want to send to others to sign'); await wait(1500);
  const m = await page.evaluate(() => {
    const c = document.querySelector('.fu [role=alert]');
    const chip = c.querySelector('[title]'); const name = chip?.querySelector('span');
    return { h: Math.round(c.getBoundingClientRect().height), text: c.innerText.replace(/\s+/g, ' '), cut: name ? name.scrollWidth > name.clientWidth : null, title: chip?.getAttribute('title') };
  });
  check('one file with a long name: compact (88px at most, three lines), title, the name (cut short if needed, full name on hover), its size', /Too large to send/.test(m.text) && m.title === 'M-Files New Cloud - Architecture and Security.pdf' && m.cut !== null && /1\.9 MB/.test(m.text) && /Upload a smaller copy/.test(m.text) && m.h <= 88, JSON.stringify(m));
  await page.screenshot({ path: 'tests/smoke/shots/upload-error-one.png', clip: { x: 0, y: 60, width: 480, height: 320 } });
  await page.close();
}
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
