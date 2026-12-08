// Smoke test: delete dialog. Run all with: npm run smoke
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'; const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);
for (const [name, ann] of [['signature', { id: 1, type: 'image', isSignature: true, src: PNG }], ['stamp', { id: 1, type: 'image', isSignature: false, src: PNG }], ['text', { id: 1, type: 'text', content: 'Approved by board' }]]) {
  const page = await browser.newPage(); await page.setViewport({ width: 1280, height: 800 });
  const nest = []; const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text().slice(0, 150)); if (/validateDOMNesting/.test(m.text())) nest.push(m.text()); });
  // Backend calls get an empty answer, so the result doesn't depend on the servers in .env.
  await page.setRequestInterception(true);
  page.on('request', (r) => { const u = r.url();
    if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith(BASE) || u.includes('cdnjs.cloudflare.com')) return r.continue();
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: h });
    r.respond({ status: 200, contentType: 'application/json', headers: h, body: '{}' });
  });
  await page.goto(`${BASE}/qr/preview/none`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async (ann) => {
    document.body.innerHTML = '';
    const src = await (await fetch('/src/main.jsx')).text();
    const React = (await import(src.match(/from\s+["'](\/node_modules\/\.vite\/deps\/react\.js[^"']*)["']/)[1])).default;
    const RDC = await import(src.match(/["'](\/node_modules\/\.vite\/deps\/react-dom_client\.js[^"']*)["']/)[1]);
    const D = (await import('/src/components/dialogs/DeleteAnnotationDialog.jsx')).default;
    window.__log = [];
    function Host() { const [open, setOpen] = React.useState(true);
      return React.createElement(D, { deleteAnnotationDialog: open, setDeleteAnnotationDialog: (v) => { window.__log.push('open:' + v); setOpen(v); },
        selectedAnnotationId: 1, findAnnotationById: () => ann, deleteAnnotation: (id) => window.__log.push('deleted:' + id) }); }
    const el = document.createElement('div'); document.body.appendChild(el);
    (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(Host));
  }, ann);
  await wait(1200);
  const t = await page.evaluate(() => document.querySelector('[role=dialog]')?.innerText || '');
  const hdr = await page.evaluate(() => getComputedStyle(document.querySelector('[role=dialog] .MuiDialogTitle-root')).backgroundColor);
  const preview = name === 'text' ? /Approved by board/.test(t) : !!(await page.$(`[role=dialog] img[alt="${name[0].toUpperCase() + name.slice(1)} preview"]`));
  check(`${name}: title, message, preview, footer`, new RegExp(`Delete ${name}`).test(t) && new RegExp(`delete this ${name}`).test(t) && preview && /Cancel/.test(t) && hdr !== 'rgba(0, 0, 0, 0)', JSON.stringify({ t, hdr }));
  await page.screenshot({ path: `tests/smoke/shots/delann-${name}.png` });
  if (name === 'signature') {
    await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Cancel').click()); await wait(500);
    let log = await page.evaluate(() => window.__log);
    check('cancel closes without deleting', log.includes('open:false') && !log.some((l) => l.startsWith('deleted')), JSON.stringify(log));
  } else {
    await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Delete').click()); await wait(500);
    const log = await page.evaluate(() => window.__log);
    check(`${name}: delete deletes id 1 and closes`, log.includes('deleted:1') && log.includes('open:false'), JSON.stringify(log));
  }
  const real = errors.filter((e) => !/CORS policy|Error fetching document|validateDOMNesting/.test(e)); check(`${name}: no errors`, real.length === 0, real.join(' | ')); check(`${name}: nesting warnings not from dialog`, !nest.some((n) => /DeleteAnnotation|ConfirmDialog|Host/.test(n)), nest.join(' || ').slice(0, 600));
  await page.close();
}
console.log(results.join('\n')); await browser.close();
