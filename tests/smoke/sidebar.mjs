// Sidebar behaves as in EDMS: the edge tab ("bump") shows on every screen size and opens and
// closes the sidebar; on phones it sits against the open sidebar, above the backdrop, and a tap
// outside also closes it. The dashboard starts closed and remembers the choice for the tab.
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
const state = (page) => page.evaluate(() => {
  const bump = document.querySelector('button[aria-label="Expand sidebar"], button[aria-label="Minimize sidebar"]');
  const nav = [...document.querySelectorAll('nav')].find((n) => n.getBoundingClientRect().width > 100 && n.getBoundingClientRect().left >= 0);
  const b = bump?.getBoundingClientRect();
  return {
    bump: !!bump && b.width > 0, bumpLeft: b && Math.round(b.left), label: bump?.getAttribute('aria-label'),
    navRight: nav ? Math.round(nav.getBoundingClientRect().right) : 0,
    sideways: document.documentElement.scrollWidth > innerWidth,
  };
});
const clickBump = async (page) => { await page.click('button[aria-label="Expand sidebar"], button[aria-label="Minimize sidebar"]'); await wait(700); };

for (const [w, h, tag] of [[1366, 900, 'desktop'], [360, 740, '360px']]) {
  const page = await open('/', w, h);
  await page.evaluate(() => sessionStorage.removeItem('ss_sidebarOpen')); await page.reload({ waitUntil: 'domcontentloaded' }); await wait(3500);
  let s = await state(page);
  check(`${tag}: dashboard starts closed, the edge tab shows at the left`, s.bump && s.label === 'Expand sidebar' && s.bumpLeft === 0, JSON.stringify(s));
  await clickBump(page);
  s = await state(page);
  check(`${tag}: the edge tab opens it and sits against it`, s.label === 'Minimize sidebar' && Math.abs(s.bumpLeft - s.navRight) <= 1, JSON.stringify(s));
  if (w < 1000) await page.screenshot({ path: 'tests/smoke/shots/sidebar-phone.png' });
  await page.reload({ waitUntil: 'domcontentloaded' }); await wait(3500);
  check(`${tag}: open sidebar remembered after a reload`, (await state(page)).label === 'Minimize sidebar');
  await clickBump(page);
  check(`${tag}: the edge tab closes it`, (await state(page)).label === 'Expand sidebar');
  if (w < 1000) {
    await clickBump(page);
    await page.mouse.click(w - 20, h / 2); await wait(700);
    check('360px: a tap outside closes it', (await state(page)).label === 'Expand sidebar');
    check('360px: no sideways scroll', !(await state(page)).sideways);
  }
}

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
