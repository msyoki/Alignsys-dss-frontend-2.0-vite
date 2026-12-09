// Smoke test: the profile dialog closes only with its ✕, Cancel, Save (or Escape), not with a
// click outside it. Run with: npm run smoke -- profile-dialog
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 900 });
await page.setRequestInterception(true);
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
  const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : r.method() === 'GET' ? '[]' : '{}';
  r.respond({ status: 200, contentType: 'application/json', headers: h, body });
});
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
await wait(4000);

const dialogOpen = () => page.evaluate(() => !!document.querySelector('[aria-labelledby="profile-dialog-title"]'));
await page.click('[aria-label^="Account menu for"]'); await wait(300);
await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((m) => m.innerText.includes('My profile')).click()); await wait(500);
check('My profile opens the profile dialog', await dialogOpen());
await page.mouse.click(15, 450); await wait(400); // the dimmed page beside the dialog
check('clicking outside the dialog keeps it open', await dialogOpen());
await page.evaluate(() => [...document.querySelectorAll('[aria-labelledby="profile-dialog-title"] button')].find((b) => b.innerText.trim() === 'Cancel').click()); await wait(500);
check('Cancel closes it', !(await dialogOpen()));
await page.click('[aria-label^="Account menu for"]'); await wait(300);
await page.evaluate(() => [...document.querySelectorAll('[role="menuitem"]')].find((m) => m.innerText.includes('My profile')).click()); await wait(500);
await page.click('[aria-labelledby="profile-dialog-title"] [aria-label="Close"]'); await wait(500);
check('the ✕ at the top right closes it', !(await dialogOpen()));
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
