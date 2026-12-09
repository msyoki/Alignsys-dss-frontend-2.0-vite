// The 404 page (Signed Successfully look): unknown addresses show "Page not found" with the
// address, the right button for signed-in and signed-out people, and Go back. A used signing
// link (/404 with the document's details) shows the document and the message instead.
// Fits a 360px phone without sideways scrolling.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const errors = [];

const open = async (path, signedIn, w = 1366, h = 900) => {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, isMobile: w < 1000, hasTouch: w < 1000 });
  const tokens = signedIn ? { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) } : null;
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    const body = u.includes('/api/token/refresh/') && tokens ? JSON.stringify(tokens) : r.method() === 'GET' ? '[]' : '{}';
    r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await page.evaluateOnNewDocument((t) => { if (t) sessionStorage.setItem('authTokens', JSON.stringify(t)); }, tokens);
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(3000);
  return page;
};
const read = (page) => page.evaluate(() => {
  const a = document.querySelector('main a');
  const card = document.querySelector('main').getBoundingClientRect();
  return {
    h1: document.querySelector('h1')?.textContent.trim(),
    text: document.querySelector('main').innerText,
    button: a?.textContent.trim(), href: a?.getAttribute('href'),
    back: !![...document.querySelectorAll('main button')].find((b) => /Go back/.test(b.textContent)),
    fits: card.left >= 0 && card.right <= innerWidth, sideways: document.documentElement.scrollWidth > innerWidth,
  };
});

{ const page = await open('/no-such-page', false);
  const r = await read(page);
  check('signed out: Page not found with the address', r.h1 === 'Page not found' && /\/no-such-page/.test(r.text) && /ERROR 404/.test(r.text), JSON.stringify(r));
  check('signed out: Go to sign in links to /login', r.button === 'Go to sign in' && r.href === '/login', JSON.stringify(r));
  check('signed out: Go back', r.back);
  await page.screenshot({ path: 'tests/smoke/shots/not-found.png' }); }

{ const page = await open('/no-such-page', true);
  const r = await read(page);
  check('signed in: Go to dashboard links to /', r.button === 'Go to dashboard' && r.href === '/', JSON.stringify(r)); }

{ // A used signing link: the signing flow navigates to /404 with the document's details.
  const page = await open('/404', false);
  await page.evaluate(() => { history.replaceState({ usr: { doctitle: 'Sample.pdf', msg: ' signing already complete' }, key: 'smoke', idx: 0 }, '', '/404'); location.reload(); });
  await page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {});
  await wait(2500);
  const r = await read(page);
  check('used signing link: shows the document and the message', /Sample\.pdf/.test(r.text) && /Signing already complete\./.test(r.text), r.text.slice(0, 200)); }

{ const page = await open('/no-such-page', false, 360, 740);
  const r = await read(page);
  check('360px: the card fits, no sideways scroll', r.fits && !r.sideways, JSON.stringify(r));
  await page.screenshot({ path: 'tests/smoke/shots/not-found-phone.png' }); }

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
