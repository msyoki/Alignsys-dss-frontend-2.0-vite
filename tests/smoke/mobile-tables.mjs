// Smoke test: dashboard on phones. The upload illustration and button are shown at phone
// size; the tables fill the screen below the header, rows stay in view, the search and
// buttons share one row and Rows per page is shown.
// Run with: npm run smoke -- mobile-tables
import puppeteer from 'puppeteer-core';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const person = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'False', is_superuser: false, groups: [] };
const tokens = { access: jwt(person), refresh: jwt({ ...person, token_type: 'refresh' }) };
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const rows = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, guid: 'g' + i, title: `Supply agreement ${i + 1}.pdf`, docdate: '2026-12-0' + ((i % 8) + 1) + 'T10:00:00Z', expirydate: '2026-12-30' }));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const errors = [];
for (const [name, vp] of [['360x640', { width: 360, height: 640, isMobile: true, hasTouch: true }], ['390x844', { width: 390, height: 844, isMobile: true, hasTouch: true }]]) {
  const page = await browser.newPage(); await page.setViewport(vp);
  await page.setRequestInterception(true);
  page.on('request', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
    const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : /\/api\/inbox\//.test(u) ? JSON.stringify(rows) : r.method() === 'GET' ? '[]' : '{}';
    r.respond({ status: 200, contentType: 'application/json', headers: h, body });
  });
  page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 60000 });
  await wait(5000);
  const m = await page.evaluate(() => {
    const box = (s) => { const e = document.querySelector(s); return e ? e.getBoundingClientRect() : null; };
    const shown = (s) => { const e = document.querySelector(s); return !!e && getComputedStyle(e).display !== 'none' && e.getBoundingClientRect().width > 0; };
    const tb = document.querySelector('.app-table .MuiDataGrid-toolbarContainer');
    const tops = tb ? [...tb.children].map((c) => Math.round(c.getBoundingClientRect().top)) : [];
    return {
      col2: box('#col2').height, header: box('header')?.height, vh: innerHeight,
      rowsShown: [...document.querySelectorAll('.app-table .MuiDataGrid-row')].filter((r) => { const b = r.getBoundingClientRect(); const v = box('.app-table .MuiDataGrid-virtualScroller'); return b.bottom <= v.bottom + 1; }).length,
      toolbarOneRow: tops.length >= 3 && new Set(tops).size === 1,
      perPage: shown('.app-table .MuiTablePagination-input') && shown('.app-table .MuiTablePagination-selectLabel'),
      sideways: document.documentElement.scrollWidth > innerWidth,
      art: (() => { const e = document.querySelector('.fu-art'); const b = e?.getBoundingClientRect(); return !!b && b.width > 0 && b.width < 150; })(),
      browse: (() => { const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Select File/s from Device')?.getBoundingClientRect(); return !!b && b.height <= 40 && b.right <= innerWidth; })(),
    };
  });
  check(`${name}: the tables fill the screen below the header`, Math.abs(m.col2 - (m.vh - m.header)) <= 2, JSON.stringify(m));
  check(`${name}: at least 5 rows in view`, m.rowsShown >= 5, String(m.rowsShown));
  check(`${name}: search, Filters and Export on one row`, m.toolbarOneRow);
  check(`${name}: Rows per page is shown`, m.perPage);
  check(`${name}: no sideways scroll`, !m.sideways);
  check(`${name}: upload illustration shown, smaller than on desktop`, m.art);
  check(`${name}: Select File/s from Device is the phone size and fits`, m.browse);
  await page.close();
}
check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
results.forEach((r) => console.log(r));
