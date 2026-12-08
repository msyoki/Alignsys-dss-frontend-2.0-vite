// Smoke test: dialogs that use dialogKit's SlideUpTransition open, close and show no errors.
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
const cases = [
  ['DocumentPreviewDialog', { openpreviewerdialog: true, filepreviewurl: '' }, 'setOpenPreviewerDialog'],
  ['SignedDocumentPreviewDialog', { openpreviewerdialog: true, filepreviewurl: '', filepreviewtitle: 'Sample.pdf', signers: [], comments: [], getComments: () => {}, docinfo: {} }, 'setOpenPreviewerDialog'],
  ['SignatureUploadMsgDialog', { badsignature: true, signatureHeight: 10, signatureWidth: 10 }, 'setBadSignature'],
  ['SignersBoxDialog', { open: true, docTitle: 'Sample.pdf', file: '', signers: [], signatureBoxes: [], setSignatureBoxes: () => {}, selectedUser: null, setSelectedUser: () => {}, selectedAnnotationId: null, setSelectedAnnotationId: () => {} }, 'setOpen'],
];
for (const [name, props, setter] of cases) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 800 });
  await page.setRequestInterception(true);
  page.on('request', (r) => (r.url().startsWith(BASE) || r.url().startsWith('data:') || r.url().startsWith('blob:') ? r.continue() : r.respond({ status: 200, contentType: 'application/json', body: '{}' })));
  const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  await page.goto(`${BASE}/qr/preview/none`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ name, props, setter }) => {
    document.body.innerHTML = '';
    const src = await (await fetch('/src/main.jsx')).text(); const app = await (await fetch('/src/App.jsx')).text();
    const React = (await import(src.match(/from\s+["'](\/node_modules\/\.vite\/deps\/react\.js[^"']*)["']/)[1])).default;
    const RDC = await import(src.match(/["'](\/node_modules\/\.vite\/deps\/react-dom_client\.js[^"']*)["']/)[1]);
    const RR = await import(app.match(/["'](\/node_modules\/\.vite\/deps\/react-router-dom\.js[^"']*)["']/)[1]);
    const Ctx = (await import('/src/context/AuthContext.jsx')).default;
    const D = (await import(`/src/components/dialogs/${name}.jsx`)).default;
    window.__closed = false;
    function Host() { const [open, setOpen] = React.useState(true);
      const p = { ...props, [setter]: (v) => { if (!v) window.__closed = true; setOpen(v); } };
      for (const k of Object.keys(props)) if (props[k] === true) p[k] = open;
      return React.createElement(D, p); }
    const el = document.createElement('div'); document.body.appendChild(el);
    (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(RR.MemoryRouter, null,
      React.createElement(Ctx.Provider, { value: { user: { email: 'me@example.com' }, authTokens: {} } }, React.createElement(Host))));
  }, { name, props, setter });
  await wait(1500);
  const shown = await page.evaluate(() => { const d = [...document.querySelectorAll('.MuiDialog-root')].find((x) => getComputedStyle(x).visibility !== 'hidden'); if (!d) return null; const p = d.querySelector('.MuiPaper-root'); return { t: getComputedStyle(p).transform }; });
  check(`${name}: opens (slide-up finished)`, !!shown && (shown.t === 'none' || /matrix\(1, 0, 0, 1, 0, 0\)/.test(shown.t)), JSON.stringify(shown));
  await page.keyboard.press('Escape'); await wait(800);
  check(`${name}: Esc closes`, await page.evaluate(() => window.__closed), '');
  check(`${name}: no errors`, errors.length === 0, errors.join(' | '));
  await page.close();
}
console.log(results.join('\n'));
await browser.close();
