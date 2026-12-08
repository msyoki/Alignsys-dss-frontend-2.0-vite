// Smoke test: every route renders for the right kind of user, with no uncaught errors.
// The API is mocked (GET -> [], others -> {}), so pages render their empty states.
// Set SMOKE_JSON=1 to print a JSON summary per route (used to compare two builds).
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const users = {
  none: null,
  user: person,
  admin: { ...person, is_admin: 'True' },
  super: { ...person, is_admin: 'True', is_superuser: true, groups: ['TechedgeAdmin'] },
};
const routes = [
  ['/login', 'none'], ['/password-reset', 'none'], ['/reset/abc/def', 'none'], ['/company/register', 'none'], ['/individual/register', 'none'],
  ['/complete', 'none'], ['/declined', 'none'], ['/blocked', 'none'], ['/404', 'none'], ['/no-such-page', 'none'],
  ['/qr/preview/none', 'none'], ['/mail/sign/doc_guid.pdf/signer', 'none'], ['/integration/sendforothers/guid', 'none'],
  ['/', 'user'], ['/change-password', 'user'], ['/selfsign/otheractions', 'user'], ['/sign', 'user'],
  ['/admin/dashboard', 'admin'], ['/super/admin/dashboard', 'super'], ['/', 'none'],
];
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const summary = {};
for (const [path, who] of routes) {
  const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 800 });
  const claims = users[who];
  const tokens = claims ? { access: jwt(claims), refresh: jwt({ ...claims, token_type: 'refresh' }) } : null;
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' } });
    // Token refresh at start-up returns the same test user, so they stay signed in.
    const list = r.method() === 'GET' || /\/api\/users\/$/.test(u); // POST /api/users/ returns a list too
    const body = u.includes('/api/token/refresh/') && tokens ? JSON.stringify(tokens) : list ? '[]' : '{}';
    r.respond({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': '*' }, body });
  });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await page.evaluateOnNewDocument((tokens) => { if (tokens) sessionStorage.setItem('authTokens', JSON.stringify(tokens)); }, tokens);
  if (path === '/blocked') {
    // Reached from the signing flow with the document's details in the navigation state.
    await page.goto(BASE + '/404', { waitUntil: 'domcontentloaded', timeout: 60000 });
    await page.evaluate(() => { history.replaceState({ usr: { doctitle: 'Sample.pdf', msg: 'This document is blocked.' }, key: 'smoke', idx: 0 }, '', '/blocked'); location.reload(); });
    await page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {});
  } else await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(3500);
  const info = await page.evaluate(() => ({ url: location.pathname, text: document.body.innerText.replace(/\s+/g, ' ').trim().slice(0, 160), len: document.body.innerText.length }));
  summary[`${who} ${path}`] = { url: info.url, text: info.text, errors: errors.length };
  results.push(`${errors.length === 0 && info.len > 0 ? 'PASS' : 'FAIL'} ${path} as ${who} -> ${info.url}${errors.length ? ' errors: ' + errors.join(' | ') : ''}${info.len ? '' : ' (blank page)'}`);
  await page.close();
}
if (process.env.SMOKE_JSON) console.log('JSON ' + JSON.stringify(summary));
console.log(results.join('\n'));
await browser.close();
