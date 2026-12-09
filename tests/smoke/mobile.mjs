// Smoke test: phone layouts (390px). The signing page fits the screen with a compact
// action bar (every action visible: Sign, Customize signature, Stamp, Decline, Back Home) and the admin tabs are one row. Run with: npm run smoke -- mobile
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const page = await browser.newPage(); await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await page.setRequestInterception(true);
page.on('request', (r) => { const u = r.url();
  if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith(BASE) || u.includes('cdnjs.cloudflare.com')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
  const body = u.includes('/annotate/') ? { signature: `data:image/png;base64,${PNG}` } : {};
  r.respond({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
});
const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await page.goto(`${BASE}/qr/preview/none`, { waitUntil: 'domcontentloaded' });
await page.evaluate(async ({ PNG }) => {
  document.body.innerHTML = '';
  const src = await (await fetch('/src/main.jsx')).text();
  const app = await (await fetch('/src/App.jsx')).text();
  const React = (await import(src.match(/from\s+["'](\/node_modules\/\.vite\/deps\/react\.js[^"']*)["']/)[1])).default;
  const RDC = await import(src.match(/["'](\/node_modules\/\.vite\/deps\/react-dom_client\.js[^"']*)["']/)[1]);
  const RR = await import(app.match(/["'](\/node_modules\/\.vite\/deps\/react-router-dom\.js[^"']*)["']/)[1]);
  await import('/src/styles/SigningLayout.css');
  const L = (await import('/src/components/viewer/PDFViewerSigningLoader.jsx')).default;
  const Ctx = (await import('/src/context/AuthContext.jsx')).default;
  const pdf = URL.createObjectURL(await (await fetch('/tests/smoke/fixtures/Sample.pdf')).blob());
  const saved = [{ id: 1, title: 'Mine', signature: PNG, isDefaut: true }];
  function Host() {
    const [temp, setTemp] = React.useState(''); const [open, setOpen] = React.useState(false);
    const [multi, setMulti] = React.useState(false); const [csb, setCsb] = React.useState(false);
    const noop = () => {};
    return React.createElement(L, {
      document: pdf, docname: 'Sample.pdf', tempUploadedsignature: temp, setTempSignature: setTemp,
      opendialogsignature: open, setOpenDialogSignature: setOpen, newSignature: () => setTemp(''),
      signonePage: () => { setMulti(false); setTemp(''); setOpen(true); }, signAllpages: () => { setMulti(true); setTemp(''); setOpen(true); },
      multipage: multi, setMultipage: setMulti, setSinglepage: noop, clickedSignatureBox: csb, setClickedSignatureBox: setCsb,
      signerAnnotations: [], signersavedsignatures: saved, signersavedstamps: [], getSavedSignatures: async () => saved, getSavedStamps: async () => [],
      setPlacedSignature: noop, setAllPgebtnCssClass: noop, setOnePgebtnCssClass: noop, setAddSignature: noop, setSaveSignature: noop,
      setSigningPadDisabled: noop, setSignatureHeight: noop, setSignatureWidth: noop, setUploadedHeight: noop, setUploadedWidth: noop,
      setHasAnnotations: noop, setAnnotationList: noop, setOpenDialogVoid: () => { window.__declined = true; }, currentsignerEmail: 'me@example.com', signerguid: 'g1',
      user: { email: 'me@example.com' },
    });
  }
  const el = document.createElement('div'); document.body.appendChild(el);
  // StrictMode, as in the app (it mounts effects twice in development)
  (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(React.StrictMode, null, React.createElement(RR.MemoryRouter, null, React.createElement(Ctx.Provider, { value: { user: { email: 'me@example.com', first_name: 'Jane', last_name: 'Mwangi' }, authTokens: {} } }, React.createElement(Host)))));
}, { PNG });
await wait(6000);
const visible = (label) => page.evaluate((label) => [...document.querySelectorAll('button')].some((b) => b.offsetParent && b.innerText.trim() === label), label);
check('signing page does not scroll sideways', await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
check('Sign, Customize signature and Stamp in the bar', await visible('Sign with default signature') && await visible('Customize signature') && await visible('Stamp'));
check('Decline and Back Home on the bar', await visible('Decline') && await visible('Back Home'));
check('zoom slider hidden on phones', await page.evaluate(() => { const s = document.querySelector('.sa-zoom-slider'); return !!s && getComputedStyle(s).display === 'none'; }));
check('no hidden actions: no ⋮ or options arrow', !(await page.$('[aria-label="More actions"]')) && !(await page.$('[aria-label="More signing options"]')));
await page.screenshot({ path: 'tests/smoke/shots/mobile-signing.png' });
await page.evaluate(() => [...document.querySelectorAll('button')].find((b) => b.offsetParent && b.innerText.trim() === 'Decline').click()); await wait(800);
check('Decline on the bar opens the decline dialog', (await page.evaluate(() => window.__declined)) === true);

// Admin dashboard: one row of tabs, no sideways scroll, last tab scrolled into view
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const jwt = (claims) => `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ exp: 4102444800, iat: 1700000000, token_type: 'access', ...claims })}.sig`;
const admin = { user_id: 7, id: 7, email: 'user@example.com', first_name: 'Test', last_name: 'User', company_id: 3, company: 'Example Ltd', is_admin: 'True', is_superuser: false, groups: [] };
const tokens = { access: jwt(admin), refresh: jwt({ ...admin, token_type: 'refresh' }) };
const p2 = await browser.newPage(); await p2.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
await p2.setRequestInterception(true);
p2.on('request', (r) => { const u = r.url();
  if (u.startsWith(BASE) || u.startsWith('data:') || u.startsWith('blob:')) return r.continue();
  if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
  const body = u.includes('/api/token/refresh/') ? JSON.stringify(tokens) : (r.method() === 'GET' || /\/api\/users\/$/.test(u)) ? '[]' : '{}';
  r.respond({ status: 200, contentType: 'application/json', headers: cors, body });
});
p2.on('pageerror', (e) => errors.push(e.message.slice(0, 200)));
await p2.evaluateOnNewDocument((t) => sessionStorage.setItem('authTokens', JSON.stringify(t)), tokens);
await p2.goto(`${BASE}/admin/dashboard`, { waitUntil: 'domcontentloaded' }); await wait(4000);
check('admin tabs are one row', await p2.evaluate(() => { const t = [...document.querySelectorAll('.admin-tabs-wrap .MuiTab-root')]; return t.length > 5 && new Set(t.map((x) => Math.round(x.getBoundingClientRect().top))).size === 1; }));
await p2.evaluate(() => [...document.querySelectorAll('.admin-tabs-wrap .MuiTab-root')].pop().click()); await wait(800);
check('selected tab scrolled into view', await p2.evaluate(() => { const r = document.querySelector('.admin-tabs-wrap .Mui-selected').getBoundingClientRect(); return r.left >= -1 && r.right <= document.documentElement.clientWidth + 1; }));
check('admin page does not scroll sideways', await p2.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth));
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
