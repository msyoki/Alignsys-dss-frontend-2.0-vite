// Smoke test: delete in viewer. Run all with: npm run smoke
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
await click('Sign current page'); await wait(2000);
const pg = await page.$('#page_1'); const box = await pg.boundingBox();
const px = box.x + box.width * 0.95, py = box.y + 150;
await page.mouse.move(px, py); await wait(200); await page.mouse.click(px, py); await wait(1200);
const dlgText = () => page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].filter(d => d.querySelector('button') && [...d.querySelectorAll('button')].some(b => b.offsetParent && b.textContent.trim() === 'Delete')).map(d => d.innerText).join(' | '));
const selectAndBin = async () => {
  const a = await page.$('.annotation'); const r = await a.boundingBox();
  await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2); await wait(400);
  const ok = await page.evaluate(() => { const i = document.querySelector('.delete-icon'); if (!i) return false; i.dispatchEvent(new MouseEvent('click', { bubbles: true })); return true; });
  await wait(700); return ok;
};
console.log('PAGE', JSON.stringify(box), 'CLICK', px, py, 'CANVAS', JSON.stringify(await page.evaluate(() => { const c = document.querySelector('#page_1 canvas').getBoundingClientRect(); const a = document.querySelector('.annotation').getBoundingClientRect(); return { c: [c.x, c.y, c.width, c.height], a: [a.x, a.y, a.width, a.height] }; })));
check(`${choice}: placed one`, (await placed()) === 1, String(await placed()));
check(`${choice}: bin icon shown when selected`, await selectAndBin());
let d = await dlgText();
const exp = await page.evaluate(() => { const c = document.querySelector('#page_1 canvas').getBoundingClientRect(); const a = document.querySelector('.annotation').getBoundingClientRect();
  const cx = (a.x + a.width / 2 - c.x) / c.width, cy = (a.y + a.height / 2 - c.y) / c.height;
  const v = cy < 1/3 ? 'top' : cy < 2/3 ? 'middle' : 'bottom', h = cx < 1/3 ? 'left' : cx < 2/3 ? 'centre' : 'right';
  return v === 'middle' && h === 'centre' ? 'centre' : v === 'middle' ? `middle ${h}` : h === 'centre' ? v : `${v} ${h}`; });
check(`${choice}: bin opens delete dialog with location (${exp})`, /Delete signature/.test(d) && d.includes(`Location: Page 1 of 10 · ${exp}`), d);
await page.screenshot({ path: 'tests/smoke/shots/delann-real.png' });
await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => b.offsetParent && b.textContent.trim() === 'Cancel').click()); await wait(700);
check(`${choice}: cancel keeps it`, (await placed()) === 1 && !(await dlgText()), String(await placed()));
await selectAndBin();
await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find(b => b.offsetParent && b.textContent.trim() === 'Delete').click()); await wait(900);
const tb = await page.evaluate(() => [...document.querySelectorAll('button')].filter(b => b.offsetParent).map(b => b.textContent.trim()));
check(`${choice}: delete removes it, toolbar back to Sign with default`, (await placed()) === 0 && tb.includes('Sign with default signature') && !tb.includes('Finish'), JSON.stringify({ n: await placed(), tb }));
check(`${choice}: no errors`, errors.length === 0, errors.join(' | '));
await page.close();
}
await run('bin');
console.log(results.join('\n'));
await browser.close();
