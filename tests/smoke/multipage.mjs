// Smoke test: multipage. Run all with: npm run smoke
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
async function run(choice) {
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
const vbar = () => page.evaluate(() => document.body.innerText.includes('Sign All'));
const click = (label) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button, [role=button]')].find((x) => x.textContent.trim().startsWith(label) && x.offsetParent);
  if (!b) throw new Error('no ' + label); b.click();
}, label);
const placed = () => page.evaluate(() => [...document.querySelectorAll('.annotation.image, .annotation')].filter(e => e.querySelector('img')).length);
await click('Sign with default signature'); await wait(700);
await click('Sign all pages'); await wait(2000);
const pg = await page.$('#page_1'); const box = await pg.boundingBox();
await page.mouse.move(box.x + 200, box.y + 300); await wait(200); await page.mouse.click(box.x + 200, box.y + 300); await wait(1200);
let d = await page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map(x => x.innerText).join(' | '));
const vis = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].filter(b => b.offsetParent).map(b => b.textContent.trim()));
const btns = () => page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()));
const pages = await page.evaluate(() => document.querySelectorAll('.pdf-page-wrapper').length);
check(`${choice}: dialog text + buttons`, /add this signature to every page in the same position/.test(d) && /Abort\W+to cancel and remove it/.test(d) && JSON.stringify(await vis()).includes('"Abort","I understand, proceed"'), d + JSON.stringify(await vis()));
if (choice === 'esc') {
  await page.keyboard.press('Escape'); await wait(500);
  await page.mouse.click(5, 790); await wait(500);
  check('esc / outside click: dialog stays open', (await vis()).includes('I understand, proceed'), JSON.stringify(await vis()));
  await page.screenshot({ path: 'tests/smoke/shots/multi-dialog.png' });
} else {
  await page.evaluate((label) => [...document.querySelectorAll('[role=dialog] button')].find(b => b.offsetParent && b.textContent.trim() === label).click(), choice === 'proceed' ? 'I understand, proceed' : 'Abort');
  await wait(1200);
  const n = await placed(); const tb = await btns(); console.log(choice, 'VISIBLE DIALOG BUTTONS', JSON.stringify(await vis()), JSON.stringify(await page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].filter(x => x.offsetParent || getComputedStyle(x).visibility !== 'hidden').map(x => x.innerText.slice(0, 60)))));
  if (choice === 'proceed') check(`proceed: on all ${pages} pages, Finish shown`, n === pages && pages > 1 && tb.includes('Finish') && !tb.includes('Sign All') && !tb.includes('Abort') && !(await vis()).includes('I understand, proceed'), JSON.stringify({ n, pages, tb }));
  else check('abort: removed, nothing placed, no Finish, Sign back', n === 0 && !tb.includes('Finish') && !tb.includes('Sign All') && !tb.includes('Abort') && tb.includes('Sign with default signature') && !(await vis()).includes('I understand, proceed'), JSON.stringify({ n, tb }));
}
check(`${choice}: no errors`, errors.length === 0, errors.join(' | '));
await page.close();
}
await run('proceed'); await run('abort'); await run('esc');
console.log(results.join('\n'));
await browser.close();
