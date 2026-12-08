// Smoke test: Add Text on the signing page. Run with: npm run smoke -- text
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
  // StrictMode, as in the app (it mounts effects twice in development)
  (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(React.StrictMode, null, React.createElement(RR.MemoryRouter, null, React.createElement(Ctx.Provider, { value: { user: { email: 'me@example.com', first_name: 'Jane', last_name: 'Mwangi' }, authTokens: {} } }, React.createElement(Host)))));
}, { PNG });
await wait(6000);
const texts = () => page.evaluate(() => [...document.querySelectorAll('.annotation.text')].map((a) => {
  const ta = a.querySelector('textarea'); const d = a.querySelector('.annotation-item');
  const el = ta || d; const cs = el ? getComputedStyle(el) : {};
  return { editing: !!ta, value: ta ? ta.value : (d?.innerText || ''), placeholder: ta?.placeholder || '', size: parseFloat(cs.fontSize || 0), weight: cs.fontWeight };
}));
const clickPage = async (dx, dy) => {
  const r = await page.evaluate(() => { const p = document.getElementById('page_1').getBoundingClientRect(); return { x: p.left, y: p.top }; });
  await page.mouse.click(r.x + dx, r.y + dy); await wait(500);
};
const clickBtn = (label) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('button, [role=menuitem], li')].find((x) => x.offsetParent && (x.getAttribute('aria-label') === label || x.textContent.trim().startsWith(label)));
  if (!b) throw new Error('no ' + label); b.click();
}, label);
const outside = async () => { await page.mouse.click(5, 5); await wait(500); };

const boxSize = () => page.evaluate(() => { const a = document.querySelector('.annotation.text.editing') || document.querySelector('.annotation.text'); const r = a.getBoundingClientRect(); return { w: r.width, h: r.height, x: r.left, y: r.top }; });
const fits = () => page.evaluate(() => { const ta = document.querySelector('.annotation textarea'); return ta.scrollHeight <= ta.clientHeight + 1 && ta.scrollWidth <= ta.clientWidth + 1; });

// 1. Add Text: a preview follows the pointer, then a new box is empty, focused and ready to type
await clickBtn('Add Text'); await wait(300);
{ const r = await page.evaluate(() => { const p = document.getElementById('page_1').getBoundingClientRect(); return { x: p.left, y: p.top }; });
  await page.mouse.move(r.x + 140, r.y + 190); await page.mouse.move(r.x + 150, r.y + 200); await wait(200);
  check('placing preview follows the pointer', await page.evaluate(() => { const g = document.querySelector('.text-ghost'); return !!g && g.style.opacity === '1' && /translate\(/.test(g.style.transform); })); }
await clickPage(150, 200);
check('preview gone after placing', await page.evaluate(() => !document.querySelector('.text-ghost')));
{ const left = await page.evaluate(() => document.getElementById('page_1').getBoundingClientRect().left); const bx = await boxSize();
  check('text starts where the page was clicked', Math.abs(bx.x - (left + 150)) < 8, `${bx.x} vs ${left + 150}`); }
let t = await texts();
check('new box is empty and being edited', t.length === 1 && t[0].editing && t[0].value === '' && t[0].placeholder === 'Type your text…', JSON.stringify(t));
check('new box has focus', await page.evaluate(() => document.activeElement?.tagName === 'TEXTAREA'));
check('style bar shows', await page.evaluate(() => !!document.querySelector('.text-style-bar')));
const empty = await boxSize();
await page.keyboard.type('Hello world, a longer line'); await wait(100);
const typed = await boxSize();
check('box grows as you type', typed.w > empty.w && await fits(), `${empty.w} -> ${typed.w}`);
// typing doesn't re-render the pages: the annotation list changes only when editing ends
await page.keyboard.press('Enter'); await page.keyboard.type('Line two'); await wait(200);
const two = await boxSize();
check('Enter starts a new line', (await texts())[0].value === 'Hello world, a longer line\nLine two', JSON.stringify((await texts())[0].value));
check('box gets taller for the new line', two.h > typed.h + 5 && await fits(), `${typed.h} -> ${two.h}`);
for (let i = 0; i < 'Hello world, a longer line\nLine two'.length; i++) await page.keyboard.press('Backspace');
await page.keyboard.type('Hello world'); await wait(200);
check('box shrinks back to the text', (await boxSize()).h < two.h - 5 && (await boxSize()).w < typed.w);
// Delete key while typing must not open the delete dialog
await page.keyboard.press('Delete'); await wait(300);
check('Delete key while typing keeps the box', !(await page.evaluate(() => /Delete (signature|stamp|text|annotation)/i.test(document.body.innerText) && !!document.querySelector('[role=dialog]'))));
// 2. Style bar: size L and bold, focus stays in the box
const before = (await texts())[0].size;
await clickBtn('Large text'); await wait(300);
await clickBtn('Bold'); await wait(300);
t = await texts();
check('size L makes the text larger', t[0].size > before, `${before} -> ${t[0].size}`);
check('box fits the larger text', await fits());
check('bold applies', String(t[0].weight) === '700', t[0].weight);
check('still editing after using the bar', t[0].editing && t[0].value === 'Hello world', JSON.stringify(t));
// 3. Click away: text kept
await outside();
t = await texts();
check('text kept after editing ends', t.length === 1 && !t[0].editing && t[0].value.includes('Hello world'), JSON.stringify(t));
{ const r = await page.evaluate(() => { const d = document.querySelector('.annotation.text .annotation-item'); return d.scrollWidth <= d.clientWidth + 1 && d.scrollHeight <= d.clientHeight + 1 || [d.scrollWidth, d.clientWidth, d.scrollHeight, d.clientHeight, getComputedStyle(d).padding, d.parentElement.style.width].join(); }); check('placed box fits its text', r === true, String(r)); }
// 4. An empty box disappears
await clickBtn('Add Text'); await wait(300);
await clickPage(150, 320);
check('second box created', (await texts()).length === 2);
await outside();
check('empty box removed', (await texts()).length === 1, JSON.stringify(await texts()));
// 5. Quick insert: name and date
await clickBtn('Quick insert'); await wait(400);
check('menu offers name and initials', await page.evaluate(() => /Jane Mwangi/.test(document.body.innerText) && /\bJM\b/.test(document.body.innerText)));
await clickBtn('My name'); await wait(300);
await clickPage(150, 420);
t = await texts();
check('Quick insert places the name', t.some((x) => x.value.includes('Jane Mwangi') && !x.editing), JSON.stringify(t));
await page.screenshot({ path: 'tests/smoke/shots/add-text.png' });
// 6. Second click on selected text edits it
await outside();
const named = await page.evaluate(() => { const a = [...document.querySelectorAll('.annotation.text')].find((x) => x.innerText.includes('Jane')); const r = a.getBoundingClientRect(); return { x: r.left + 10, y: r.top + 6 }; });
await page.mouse.click(named.x, named.y); await wait(300);
await page.mouse.click(named.x, named.y); await wait(400);
check('second click edits the text', (await texts()).some((x) => x.editing && x.value.includes('Jane')));
// 7. Near the right edge the box stops at the page and the text wraps onto new lines
await outside();
await clickBtn('Add Text'); await wait(300);
{ const pr = await page.evaluate(() => { const r = document.getElementById('page_1').getBoundingClientRect(); return { left: r.left, right: r.right, top: r.top, w: r.width }; });
  await page.mouse.click(pr.right - 160, pr.top + 520); await wait(400);
  await page.keyboard.type('This sentence is much too long to fit on one line here'); await wait(200);
  const bx = await boxSize();
  check('box stays inside the page', bx.x + bx.w <= pr.right + 1, `${bx.x + bx.w} > ${pr.right}`);
  await page.screenshot({ path: 'tests/smoke/shots/add-text-wrap.png' });
  check('long text wraps onto new lines', bx.h > 30 && await fits(), JSON.stringify(bx));
  await outside();
  const shown = await page.evaluate(() => [...document.querySelectorAll('.annotation.text .annotation-item')].map((d) => ({ t: d.innerText, fits: d.scrollWidth <= d.clientWidth + 1 && d.scrollHeight <= d.clientHeight + 1, right: d.getBoundingClientRect().right })).find((x) => x.t.startsWith('This sentence')));
  check('placed text keeps its lines inside the page', !!shown && shown.t.includes('\n') && shown.fits && shown.right <= pr.right + 1, JSON.stringify(shown)); }
check('no page errors', errors.length === 0, errors.join(' | '));
console.log(results.join('\n'));
await browser.close();
