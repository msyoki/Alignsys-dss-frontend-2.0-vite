// The system logo (the Alignsys logo) beside the menu button: hidden while the sidebar is open
// (the sidebar has the Alignsys logo), shown once it's closed, on every screen size.
// On a 360px phone it fits beside the account menu. The page's name stays for screen readers.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'True', is_superuser: false, groups: [] };
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const errors = [];

const open = async (path, w, h) => {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, isMobile: w < 1000, hasTouch: w < 1000 });
  const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    const list = r.method() === 'GET' || /\/api\/users\/$/.test(u);
    const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : list ? '[]' : '{}';
    r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(3500);
  return page;
};
const logo = (page) => page.evaluate(() => {
  const el = document.querySelector('header img[alt="Alignsys DSS"]');
  const header = document.querySelector('header');
  const right = header && [...header.children].at(-1).getBoundingClientRect();
  const r = el?.getBoundingClientRect();
  return {
    shown: !!el && r.width > 0, right: r && Math.round(r.right), nextLeft: right && Math.round(right.left),
    title: document.querySelector('header h1')?.textContent.trim(),
    sideways: document.documentElement.scrollWidth > innerWidth,
  };
});
const toggle = async (page) => { await page.click('header button[aria-label="Hide menu"], header button[aria-label="Show menu"]'); await wait(700); };

for (const [path, name] of [['/', 'dashboard'], ['/admin/dashboard', 'admin']]) {
  const page = await open(path, 1366, 900);
  // Some pages remember a collapsed sidebar; start from open.
  if (await page.$('header button[aria-label="Show menu"]')) await toggle(page);
  let l = await logo(page);
  check(`desktop ${name}: hidden while the sidebar is open`, !l.shown, JSON.stringify(l));
  check(`desktop ${name}: page name kept for screen readers`, !!l.title, JSON.stringify(l));
  const hh = await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height));
  check(`desktop ${name}: header is 58px, as in EDMS`, hh === 58, String(hh));
  await toggle(page);
  l = await logo(page);
  check(`desktop ${name}: shown once the sidebar is collapsed`, l.shown, JSON.stringify(l));
  if (name === 'dashboard') await page.screenshot({ path: 'tests/smoke/shots/navbar-logo.png', clip: { x: 0, y: 0, width: 1366, height: 120 } });
  await toggle(page);
  check(`desktop ${name}: hidden again when the sidebar opens`, !(await logo(page)).shown);
}

{ const page = await open('/', 360, 740);
  const l = await logo(page);
  check('360px: shown (sidebar starts closed)', l.shown, JSON.stringify(l));
  const hh = await page.evaluate(() => Math.round(document.querySelector('header').getBoundingClientRect().height));
  check('360px: header is 54px, as in EDMS', hh === 54, String(hh));
  check('360px: fits beside the account menu, no sideways scroll', l.right <= l.nextLeft && !l.sideways, JSON.stringify(l));
  await page.screenshot({ path: 'tests/smoke/shots/navbar-logo-phone.png', clip: { x: 0, y: 0, width: 360, height: 120 } }); }

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
