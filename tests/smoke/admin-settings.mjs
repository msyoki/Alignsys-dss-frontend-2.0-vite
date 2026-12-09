// Admin dashboard: Workflows and Email (SMTP) panels render with mocked data, and the
// main actions are wired (pick a workflow, switch to Create, open the SMTP confirm dialog).
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const admin = { user_id: 7, id: 7, email: 'admin@example.com', first_name: 'Test', last_name: 'Admin', company_id: 3, company: 'Example Ltd', is_admin: 'True', is_superuser: false, groups: [] };
const tokens = { access: jwt(admin), refresh: jwt({ ...admin, token_type: 'refresh' }) };
const workflows = [
  { id: 1, title: 'Contract approvals', owner: 'org@example.com', signers: [{ email: 'legal@example.com', phone: '+254722000111' }, { email: 'finance@example.com' }] },
  { id: 2, title: 'Leave requests', owner: 'org@example.com', signers: [{ email: 'hr@example.com' }] },
];
const smtp = { port: 587, url: 'smtp.example.com', username: 'signing@example.com', display_name: 'Example Signing', password: 'secret' };

let pass = 0, fail = 0;
const check = (ok, msg) => { ok ? pass++ : fail++; console.log(`${ok ? 'PASS' : 'FAIL'} ${msg}`); };

const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 900 });
await page.setRequestInterception(true);
page.on('request', (r) => {
  const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
  let body = r.method() === 'GET' || /\/api\/users\/$/.test(u) ? '[]' : '{}';
  if (u.includes('/api/token/refresh/')) body = JSON.stringify(tokens);
  else if (u.includes('/api/organization/workflows/')) body = JSON.stringify(workflows);
  else if (u.includes('/api/get/smtp/configs/')) body = JSON.stringify(smtp);
  else if (u.includes('otp/availability')) body = JSON.stringify({ available: true });
  r.respond({ status: 200, contentType: 'application/json', headers: h, body });
});
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
await page.goto(BASE + '/admin/dashboard', { waitUntil: 'domcontentloaded', timeout: 60000 });
await wait(3500);

const clickText = (text, sel = 'button, [role=tab], [role=button], a') => page.evaluate((text, sel) => {
  const el = [...document.querySelectorAll(sel)].find((e) => e.offsetParent !== null && e.innerText.trim() === text);
  if (el) el.click(); return !!el;
}, text, sel);
const bodyText = () => page.evaluate(() => document.body.innerText);

// --- Sidebar: Back to DSS with the left arrow (as Back to EDMS) ---
const back = await page.evaluate(() => { const el = [...document.querySelectorAll('nav button, nav [role=button], nav li, nav a')].find((e) => e.innerText.trim() === 'Back to DSS'); return { found: !!el, arrow: !!el?.querySelector('svg'), oldLabel: document.body.innerText.includes('Back home') }; });
check(back.found && back.arrow && !back.oldLabel, 'sidebar reads Back to DSS, with its arrow');

// --- Workflows ---
check(await clickText('Workflows'), 'Workflows menu item found');
await wait(1200);
let t = await bodyText();
check(/Organization workflows/i.test(t), 'Workflows panel shows');
check(t.includes('2 saved workflows') && t.includes('Contract approvals'), 'saved workflows listed');
check(await clickText('Contract approvals', '.wf-item .wf-item-title'), 'workflow can be picked');
await wait(500);
t = await bodyText();
check(t.includes('legal@example.com') && t.includes('OTP') && t.includes('Delete workflow'), 'signers, OTP tag and delete shown');
check(!t.includes('Update Workflow'), 'no Update Workflow before a change');
const order = () => page.evaluate(() => [...document.querySelectorAll('.wf-signer-email')].map((e) => e.innerText));
await page.click('[aria-label="Move legal@example.com down"]');
await wait(300);
check(JSON.stringify(await order()) === JSON.stringify(['finance@example.com', 'legal@example.com']), 'signer can be moved down', JSON.stringify(await order()));
check(await page.evaluate(() => document.body.innerText.includes('Update Workflow')), 'Update Workflow shows after reordering');
// Edit: give finance an SMS code, then take legal's away.
await page.click('[aria-label="Edit finance@example.com"]');
await wait(300);
await page.click('[aria-label="SMS OTP for finance@example.com"]');
await wait(200);
await page.type('.signer-editor input[type=tel]', '733000222');
await clickText('Save', '.signer-editor button');
await wait(300);
t = await bodyText();
check(t.includes('+254733000222'), 'phone added through the editor');
await page.click('[aria-label="Edit legal@example.com"]');
await wait(300);
await page.click('[aria-label="SMS OTP for legal@example.com"]');
await clickText('Save', '.signer-editor button');
await wait(300);
t = await bodyText();
check(!t.includes('+254722000111'), 'SMS OTP turned off through the editor');
await page.screenshot({ path: 'tests/smoke/shots/admin-workflows.png', fullPage: true });
check(await clickText('Create new workflow', '.wf-tab'), 'Create tab found');
await wait(400);
check(await page.$('#wfTitle') !== null, 'create form has a title field');

// --- Email (SMTP) ---
check(await clickText('Email (SMTP)'), 'Email (SMTP) menu item found');
await wait(1200);
t = await bodyText();
check(t.includes('Current configuration') && t.includes('smtp.example.com'), 'current configuration shown');
await page.type('#smtpHost', 'mail.example.com');
await clickText('Update configuration', 'button');
await wait(600);
t = await bodyText();
check(t.includes('mail.example.com') && /Update mail \(SMTP\) settings/i.test(t), 'confirm dialog lists the change');
await page.screenshot({ path: 'tests/smoke/shots/admin-smtp.png', fullPage: true });

check(errors.length === 0, `no page errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
await browser.close();
process.exit(fail ? 1 : 0);
