// Smoke test: placing toolbar. Run all with: npm run smoke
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
  const L = (await import('/src/components/preview/PDFViewerSigningLoader.jsx')).default;
  const Ctx = (await import('/src/context/Authcontext.jsx')).default;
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
      setHasAnnotations: noop, setAnnotationList: noop, setOpenDialogVoid: noop, currentsignerEmail: 'me@example.com', signerguid: 'g1',
      user: { email: 'me@example.com' },
    });
  }
  const el = document.createElement('div'); document.body.appendChild(el);
  (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(RR.MemoryRouter, null, React.createElement(Ctx.Provider, { value: { user: { email: 'me@example.com' }, authTokens: {} } }, React.createElement(Host))));
}, { PNG });
await wait(6000);
const bar = () => page.evaluate(() => document.querySelector('.signing-toolbar')?.innerText.replace(/\s+/g, ' ').trim());
const click = (label) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button, [role=button]')].find((x) => x.textContent.trim().startsWith(label) && x.offsetParent);
  if (!b) throw new Error('no ' + label); b.click();
}, label);
console.log("BAR:", await bar(), "ERR:", errors.join(" | ")); await page.screenshot({ path: "tests/smoke/shots/placing0.png" });
check('start: Sign + Customize shown', /Sign with default signature/.test(await bar()) && /Customize signature/.test(await bar()), await bar());
await click('Sign with default signature'); await wait(700);
await click('Sign current page'); await wait(2000);
let t = await bar();
check('picked: only prompt + Cancel', /Click the page to place your signature/.test(t) && /Cancel/.test(t) && !/\bSign\b|Customize|Stamp|Finish|Replace/.test(t.replace('Click the page to place your signature', '')), t);
await page.screenshot({ path: 'tests/smoke/shots/placing.png' });
console.log(results.join(' ; ')); console.log('IDS', JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[id^=page], .react-pdf__Page')].slice(0,4).map(e => e.id + '|' + e.className))));
const pg = await page.$('#page_1'); const box = await pg.boundingBox();
await page.mouse.move(box.x + 200, box.y + 300); await wait(200); await page.mouse.click(box.x + 200, box.y + 300); await wait(1200);
t = await bar();
check('dropped: Replace / Place again / Finish back', /Replace Signature/.test(t) && /Place Signature Again/.test(t) && /Finish/.test(t) && !/Click the page/.test(t), t);
await click('Place Signature Again'); await wait(600);
t = await bar();
check('place again: prompt + Cancel only', /Click the page to place your signature/.test(t) && !/Replace|Finish/.test(t), t);
await click('Cancel'); await wait(600);
t = await bar();
check('cancel: back to Replace / Place again / Finish', /Replace Signature/.test(t) && /Place Signature Again/.test(t) && /Finish/.test(t) && !/Click the page/.test(t), t);
check('no errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
