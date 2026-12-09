// Password reset pages in the blue look (as Signed Successfully / Page not found): request a link,
// "Check your email", set a new password, "Password updated", and an expired link.
// Fits a 360px phone; the Sign in page keeps its own look. The backend is mocked.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const errors = [];

// expired: the confirm call answers as the backend does for a used or old link.
const open = async (path, { expired = false, w = 1366, h = 900 } = {}) => {
  const page = await browser.newPage(); await page.setViewport({ width: w, height: h, isMobile: w < 1000, hasTouch: w < 1000 });
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    if (expired && u.includes('/api/password_reset_confirm/')) return r.respond({ status: 400, contentType: 'application/json', headers: cors, body: JSON.stringify({ error: 'Invalid token' }) });
    r.respond({ status: 200, contentType: 'application/json', headers: cors, body: r.method() === 'GET' ? '[]' : '{}' });
  });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 140)));
  await page.goto(BASE + path, { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(3000);
  return page;
};
const look = (page) => page.evaluate(() => {
  const blue = document.querySelector('.auth-blue');
  const card = document.querySelector('.auth-blue-card')?.getBoundingClientRect();
  return {
    blue: !!blue && getComputedStyle(blue).backgroundColor === 'rgb(28, 70, 144)',
    logo: !!document.querySelector('.auth-blue-card img[alt="Alignsys"]'),
    product: document.querySelector('.auth-blue-product')?.textContent.trim(),
    h1: document.querySelector('h1')?.textContent.trim(),
    fits: !!card && card.left >= 0 && card.right <= innerWidth,
    sideways: document.documentElement.scrollWidth > innerWidth,
    text: document.body.innerText,
  };
});
const clickText = (page, re) => page.evaluate((src) => {
  const el = [...document.querySelectorAll('button, a')].find((b) => new RegExp(src).test(b.textContent));
  el?.click(); return !!el;
}, re.source);

// 1-2. Request a link, then "Check your email"
{ const page = await open('/password-reset');
  let l = await look(page);
  check('request: blue page with the white logo', l.blue && l.logo, JSON.stringify({ blue: l.blue, logo: l.logo }));
  check('request: Reset password', l.h1 === 'Reset password', l.h1);
  check('request: DSS under the title', l.product === 'DSS', String(l.product));
  await page.screenshot({ path: 'tests/smoke/shots/reset-request.png' });
  await page.type('input[type="email"]', 'jane@example.com');
  await clickText(page, /Send reset link/); await wait(1500);
  l = await look(page);
  check('sent: Check your email names the address', l.h1 === 'Check your email' && /jane@example\.com/.test(l.text), l.h1);
  check('sent: Resend and Use a different email', /Resend email/.test(l.text) && /Use a different email/.test(l.text));
  await page.screenshot({ path: 'tests/smoke/shots/reset-sent.png' }); }

// 3-4. Set a new password, then "Password updated"
{ const page = await open('/reset/MQ/abc-123');
  let l = await look(page);
  check('link: Set a new password on blue', l.h1 === 'Set a new password' && l.blue, l.h1);
  const pw = await page.$$('input[type="password"]');
  await pw[0].type('Sunset-River-42'); await pw[1].type('Sunset-River-42'); await wait(300);
  l = await look(page);
  check('link: strength shown and every rule met', /Strong|Good/.test(l.text) && (await page.$$eval('.auth-checks li.ok', (x) => x.length)) === 3);
  await page.screenshot({ path: 'tests/smoke/shots/reset-new-password.png' });
  await page.evaluate(() => document.querySelector('form.auth-card').requestSubmit()); await wait(1500);
  l = await look(page);
  check('saved: Password updated with Sign in', l.h1 === 'Password updated' && /Sign in/.test(l.text), l.h1);
  await page.screenshot({ path: 'tests/smoke/shots/reset-done.png' }); }

// 5. Expired link
{ const page = await open('/reset/MQ/old-token', { expired: true });
  const pw = await page.$$('input[type="password"]');
  await pw[0].type('Sunset-River-42'); await pw[1].type('Sunset-River-42');
  await page.evaluate(() => document.querySelector('form.auth-card').requestSubmit()); await wait(1500);
  const l = await look(page);
  check('expired: This link has expired with Request a new link', l.h1 === 'This link has expired' && /Request a new link/.test(l.text), l.h1);
  await page.screenshot({ path: 'tests/smoke/shots/reset-expired.png' }); }

// Phone
{ const page = await open('/password-reset', { w: 360, h: 740 });
  const l = await look(page);
  check('360px: the card fits, no sideways scroll', l.fits && !l.sideways, JSON.stringify({ fits: l.fits, sideways: l.sideways }));
  await page.screenshot({ path: 'tests/smoke/shots/reset-phone.png' }); }

// Sign in keeps its own look
{ const page = await open('/login');
  check('sign in page is not blue', !(await page.$('.auth-blue'))); }

check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
