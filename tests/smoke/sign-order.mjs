// Replace and Customise signature: the signature is chosen first, then "current page or all pages"
// (without the "Next you can use your default…" note); closing that cancels. Sign is unchanged:
// where it goes first, with the note.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const page = await browser.newPage(); await page.setViewport({ width: 1366, height: 800 });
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
  const L = (await import('/src/components/viewer/PDFViewerSigningLoader.jsx')).default;
  const Ctx = (await import('/src/context/AuthContext.jsx')).default;
  const pdf = URL.createObjectURL(await (await fetch('/tests/smoke/fixtures/Sample.pdf')).blob());
  const saved = [{ id: 1, title: 'Mine', signature: PNG, isDefaut: true }];
  function Host() {
    const [temp, setTemp] = React.useState(''); const [open, setOpen] = React.useState(false);
    const [multi, setMultiState] = React.useState(false); const setMulti = (v) => { window.__multi = v; setMultiState(v); }; const [csb, setCsb] = React.useState(false);
    const noop = () => {};
    return React.createElement(L, {
      document: pdf, docname: 'Sample.pdf', tempUploadedsignature: temp, setTempSignature: setTemp,
      opendialogsignature: open, setOpenDialogSignature: setOpen, newSignature: () => setTemp(''),
      signonePage: () => { setMulti(false); setTemp(''); setOpen(true); }, signAllpages: () => { setMulti(true); setTemp(''); setOpen(true); },
      multipage: multi, setMultipage: setMulti, setSinglepage: noop, clickedSignatureBox: csb, setClickedSignatureBox: setCsb,
      signerAnnotations: [], signersavedsignatures: saved, signersavedstamps: [], getSavedSignatures: async () => saved, getSavedStamps: async () => [],
      setPlacedSignature: noop, setAllPgebtnCssClass: noop, setOnePgebtnCssClass: noop, setAddSignature: noop, setSaveSignature: noop,
      setSigningPadDisabled: noop, setSignatureHeight: noop, setSignatureWidth: noop, setUploadedHeight: noop, setUploadedWidth: noop,
      setHasAnnotations: noop, setAnnotationList: noop, setOpenDialogVoid: noop, currentsignerEmail: 'me@example.com', signerguid: 'g1',
      user: { email: 'me@example.com' },
    });
  }
  const el = document.createElement('div'); document.body.appendChild(el);
  (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(RR.MemoryRouter, null, React.createElement(Ctx.Provider, { value: { user: { email: 'me@example.com' }, authTokens: {} } }, React.createElement(Host))));
}, { PNG });
await wait(6000);
const bar = () => page.evaluate(() => document.querySelector('.signing-toolbar')?.innerText.replace(/\s+/g, ' ').trim());
const dlg = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText).join(' | ').replace(/\s+/g, ' '));
const click = (label) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button, [role=button]')].find((x) => x.textContent.trim().startsWith(label) && x.offsetParent);
  if (!b) throw new Error('no ' + label); b.click();
}, label);

// Customise: the signature dialog comes first, then "where should it go" without the "Next…" note.
await click('Customize signature'); await wait(1500);
let d = await dlg();
check('Customise: signature dialog first', /Choose & customise signature/.test(d) && !/Where should the signature go/.test(d) && !/Placing on/.test(d), d.slice(0, 300));
await click('Use default'); await wait(1200);
d = await dlg();
check('Customise: after choosing, current page or all pages', /Where should the signature go/.test(d) && /Sign current page/.test(d) && /Sign all pages/.test(d), d.slice(0, 300));
check('Customise: no "Next you can use your default" note', !/Next you can/.test(d), d.slice(0, 300));
check('Customise: while it asks, the signature is not on the cursor yet', await page.evaluate(() => !document.querySelector('.signing-toolbar')?.innerText.includes('Click the page')) && (await page.evaluate(() => getComputedStyle(document.querySelector('#page_1') || document.body).cursor)) !== 'none', await bar());
await page.screenshot({ path: 'tests/smoke/shots/sign-order-pages.png' });
await page.keyboard.press('Escape'); await wait(800);
let t = await bar();
check('closing it cancels placing', !/Click the page/.test(t) && /Customize signature/.test(t), t);

// Stamp: the stamp picker comes next, so its line stays.
await click('Stamp'); await wait(800);
d = await dlg();
check('Stamp: where first, no line under the options', /Where should the stamp go/.test(d) && !/Next you can|placed next/.test(d), d.slice(0, 300));
await page.keyboard.press('Escape'); await wait(600);

// Sign: unchanged, where it goes comes first, with the note.
await click('Sign with default signature'); await wait(800);
d = await dlg();
check('Sign with default: where first, no line under the options', /Where should the signature go/.test(d) && !/Next you can|placed next/.test(d), d.slice(0, 300));
const gap = await page.evaluate(() => { const c = [...document.querySelectorAll('[role=dialog] .MuiDialogContent-root')].find((x) => /Where should/.test(x.innerText)); const g = c.lastElementChild.getBoundingClientRect(); return { gap: Math.round(c.getBoundingClientRect().bottom - g.bottom), pb: getComputedStyle(c).paddingBottom, last: c.lastElementChild.className.slice(0, 60), sh: c.scrollHeight, ch: c.clientHeight, ph: Math.round(c.parentElement.getBoundingClientRect().height) }; });
check('the options end with the same 24px margin as the sides', gap.gap === 24, JSON.stringify(gap));
await click('Sign current page'); await wait(2000);
const pg = await page.$('#page_1'); const box = await pg.boundingBox();
await page.mouse.move(box.x + 200, box.y + 300); await wait(200); await page.mouse.click(box.x + 200, box.y + 300); await wait(1200);
check('placed: Replace Signature shown', /Replace Signature/.test(await bar()), await bar());

// Replace: signature first, then all pages.
await click('Replace Signature'); await wait(1500);
d = await dlg();
check('Replace: signature dialog first', /Choose & customise signature/.test(d) && !/Where should the signature go/.test(d), d.slice(0, 300));
await click('Use default'); await wait(1200);
d = await dlg();
check('Replace: then current page or all pages, no note', /Where should the signature go/.test(d) && !/Next you can/.test(d), d.slice(0, 300));
check('Replace: while it asks, the signature is not on the cursor yet', await page.evaluate(() => !document.querySelector('.signing-toolbar')?.innerText.includes('Click the page')) && (await page.evaluate(() => getComputedStyle(document.querySelector('#page_1') || document.body).cursor)) !== 'none', await bar());
await click('Sign all pages'); await wait(100);
check('Replace: not on the cursor until the dialog has closed', !/Click the page/.test(await bar()), await bar());
await wait(900);
t = await bar();
check('Replace: all pages chosen, ready to place', (await page.evaluate(() => window.__multi)) === true && /Click the page/.test(t) && !(await dlg()), JSON.stringify({ t, multi: await page.evaluate(() => window.__multi) }));

check('no errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
