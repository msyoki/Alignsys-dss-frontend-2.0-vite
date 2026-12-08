// "Send to others" dialog: editing and deleting a personal workflow.
// Pick a saved personal workflow, remove a signer, "Update workflow" saves the new list
// (PUT workflow/<id>/update/), and "Delete workflow" uses the delete route the backend has.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
const PHONE = '+254722000111';
const workflows = [{ id: 1, title: 'Board approvals', owner: person.email, signers: [{ email: 'a@example.com', phone: PHONE }, { email: 'b@example.com' }] }];

const check = (ok, msg, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}${ok || !extra ? '' : ': ' + extra}`);
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 900 });
const calls = [];
await page.setRequestInterception(true);
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
  calls.push({ method: r.method(), url: u, body: r.postData() || '' });
  let body = r.method() === 'GET' ? '[]' : '{}';
  if (u.includes('/api/token/refresh/')) body = JSON.stringify(tokens);
  else if (u.includes('otp/availability')) body = JSON.stringify({ available: true });
  else if (/\/api\/workflows\/$/.test(u)) body = JSON.stringify(workflows);
  else if (u.includes('/api/workflow/1/update/')) body = JSON.stringify({ id: 1, title: 'Board approvals', signers: [{ email: 'a@example.com', phone: PHONE }] });
  r.respond({ status: 200, contentType: 'application/json', headers: h, body });
});
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
// The page is reached with the document's details in the navigation state.
await page.goto(BASE + '/404', { waitUntil: 'domcontentloaded', timeout: 60000 });
await page.evaluate(() => { history.replaceState({ usr: { docguid: 'doc-1', doctitle: 'Contract.pdf' }, key: 'smoke', idx: 0 }, '', '/selfsign/otheractions'); location.reload(); });
await page.waitForNavigation({ waitUntil: 'domcontentloaded' }).catch(() => {});
await wait(3500);

const clickText = (text) => page.evaluate((text) => {
  const el = [...document.querySelectorAll('button, [role=option], li')].find((e) => e.offsetParent !== null && e.innerText.trim() === text);
  if (el) el.click(); return !!el;
}, text);
const has = (text) => page.evaluate((t) => document.body.innerText.includes(t), text);

check(await clickText('Send to Others to Sign'), 'send dialog opens');
await wait(1200);
await page.click('[aria-labelledby~="as-wf-label"]').catch(() => {});
await wait(500);
const picked = await page.evaluate(() => { const o = document.querySelector('li[data-value="personal-1"]'); if (o) o.click(); return !!o; });
check(picked, 'personal workflow can be picked');
await wait(800);
check(await has('b@example.com') && await has('From workflow'), 'its signers are loaded');
check(!(await has('Update workflow')), 'no Update workflow before a change');

// Edit a signer: give b an SMS code.
await page.click('[aria-label="Edit b@example.com"]');
await wait(300);
await page.click('[aria-label="SMS OTP for b@example.com"]');
await wait(200);
await page.type('.signer-editor input[type=tel]', '733000222');
await page.evaluate(() => [...document.querySelectorAll('.signer-editor button')].find((b) => b.innerText.trim() === 'Save')?.click());
await wait(400);
check(await page.evaluate(() => !document.querySelector('.signer-editor') && document.querySelectorAll('[aria-label^="SMS code to"]').length === 2), 'SMS code added through the signer editor');
check(await has('Update workflow'), 'Update workflow shows after editing a signer');
await page.click('[aria-label="Remove b@example.com"]');
await wait(400);
check(await has('Update workflow'), 'Update workflow shows after removing a signer');
await clickText('Update workflow');
await wait(1200);
const put = calls.find((c) => c.method === 'PUT');
check(put && put.url.endsWith('/api/workflow/1/update/'), 'update goes to workflow/1/update/', put?.url);
check(put && JSON.stringify(JSON.parse(put.body)) === JSON.stringify({ wfsigners: [{ email: 'a@example.com', phone: PHONE }] }), 'update sends the new list with the SMS phone', put?.body);
check(await has('Workflow was updated successfully'), 'success message shown');

await clickText('Delete workflow');
await wait(1000);
const del = calls.find((c) => c.method === 'DELETE');
check(del && del.url.endsWith('/api/workflow/1/delete/'), 'delete uses workflow/1/delete/', del?.url);
await page.screenshot({ path: 'tests/smoke/shots/personal-workflow.png' });
check(errors.length === 0, 'no page errors', errors.join(' | '));
await browser.close();
