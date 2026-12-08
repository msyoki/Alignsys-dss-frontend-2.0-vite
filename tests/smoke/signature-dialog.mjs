// Smoke test: signature dialog. Run all with: npm run smoke
import puppeteer from 'puppeteer-core';
const BASE = process.env.SMOKE_BASE || 'http://127.0.0.1:3010';
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': '*' };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// 1x1 png
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const browser = await puppeteer.launch({ executablePath: CHROME, headless: 'new' });
const results = []; const check = (n, ok, x = '') => results.push(`${ok ? 'PASS' : 'FAIL'} ${n}${ok ? '' : ' ' + x}`);

async function setup({ width = 1280, height = 860, items = 4, def = 2, isStamp = false } = {}) {
  const page = await browser.newPage(); await page.setViewport({ width, height });
  const calls = [];
  await page.setRequestInterception(true);
  page.on('request', (r) => { const u = r.url();
    if (u.startsWith('data:') || u.startsWith('blob:') || u.startsWith(BASE)) return r.continue();
    if (r.method() === 'OPTIONS') return r.respond({ status: 204, headers: cors });
    calls.push(`${r.method()} ${u.replace(/^https?:\/\/[^/]+/, '')}`);
    if (u.includes('DeleteSignature')) page.evaluate((b) => { window.__deleted = [...(window.__deleted || []), JSON.parse(b).id]; }, r.postData()).catch(() => {});
    const body = u.includes('/annotate/') ? { signature: `data:image/png;base64,${PNG}` } : {};
    r.respond({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify(body) });
  });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message.slice(0, 160)));
  page.on('console', (m) => { if (m.type() === 'error' && /Warning|Error/.test(m.text()) && !/Failed to load resource|validateDOMNesting/.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)); });
  await page.goto(`${BASE}/qr/preview/none`, { waitUntil: 'domcontentloaded' });
  await page.evaluate(async ({ items, def, isStamp, PNG }) => {
    document.body.innerHTML = '';
    const src = await (await fetch('/src/main.jsx')).text();
    const React = (await import(src.match(/from\s+["'](\/node_modules\/\.vite\/deps\/react\.js[^"']*)["']/)[1])).default;
    const RDC = await import(src.match(/["'](\/node_modules\/\.vite\/deps\/react-dom_client\.js[^"']*)["']/)[1]);
    const Dlg = (await import('/src/components/dialogs/SignatureDialog.jsx')).default;
    const names = ['Demo', 'Initials', 'Full name', 'Board papers', 'Quick', 'Old'];
    const list = Array.from({ length: items }, (_, i) => ({ id: 100 + i, title: names[i], signature: PNG, isDefaut: i === def }));
    window.__log = [];
    function Host() {
      const [open, setOpen] = React.useState(true);
      const [saved, setSaved] = React.useState(list);
      window.__setOpen = setOpen; window.__open = open;
      const log = (k) => (...a) => window.__log.push(k + (a[0] !== undefined && typeof a[0] !== 'object' ? ':' + String(a[0]).slice(0, 30) : ''));
      return React.createElement(Dlg, {
        opendialogsignature: open, setOpenDialogSignature: (v) => { window.__log.push('open:' + v); setOpen(v); },
        isStamp, signersavedsignatures: isStamp ? [] : saved, signersavedstamps: isStamp ? saved : [],
        getSavedSignatures: async () => { window.__log.push('reload'); const next = saved.filter((x) => !(window.__deleted || []).includes(x.id)); setSaved(next); return next; }, getSavedStamps: async () => saved,
        setSigningPadDisabled: () => {}, setTempSignature: () => {}, setUploadedHeight: () => {}, setUploadedWidth: () => {},
        setSignatureWidth: () => {}, setSignatureHeight: () => {}, setHasAnnotations: () => {}, signeremail: 'me@example.com', signerguid: 'g1',
        setSaveSignature: () => {}, pdskPlaceSignature: log('placed'), setAddSignature: () => {}, clickedSignatureBox: true, setOpenDialogSignBoxes: () => {},
        multipage: false, autoPlace: false,
      });
    }
    const el = document.createElement('div'); document.body.appendChild(el);
    (RDC.createRoot || RDC.default.createRoot)(el).render(React.createElement(Host));
  }, { items, def, isStamp, PNG });
  await wait(1500);
  return { page, calls, errors };
}
const dtext = (page) => page.evaluate(() => [...document.querySelectorAll('[role=dialog]')].map((d) => d.innerText).join('\n'));
const clickLabel = (page, label) => page.evaluate((label) => {
  const b = [...document.querySelectorAll('[role=dialog] button, [role=dialog] [role=tab]')].find((x) => x.getAttribute('aria-label') === label || x.textContent.trim() === label);
  if (!b) throw new Error('no ' + label); b.click();
}, label);

{
  const { page, calls, errors } = await setup({ items: 1, def: 0 });
  let t = await dtext(page);
  check('one default: card shown, no list', /Use default signature/.test(t) && !(await page.$('ul[aria-label="Saved signatures"]')), t.slice(0, 200));
  await clickLabel(page, 'Delete Demo'); await wait(500);
  check('bin on default card asks to confirm', /Delete saved signature/.test(await dtext(page)));
  await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Delete permanently').click());
  await wait(1500);
  t = await dtext(page);
  check('deleted: delete call sent', calls.some((c) => /POST .*SaveSignature\/DeleteSignature$/.test(c)), JSON.stringify(calls));
  const nm = await page.evaluate(() => document.querySelector('[role=dialog] input[aria-label="Signature name"]')?.value);
  check('after deleting the only one: create screen', /New signature/.test(t) && /Draw/.test(t) && nm === 'Signature 1' && !(await page.$('[aria-label="Back to saved signatures"]')) && !/Back/.test(t), JSON.stringify({ nm, t: t.slice(0, 300) }));
  await page.screenshot({ path: 'tests/smoke/shots/sig-del-default.png' });
  check('no errors', errors.length === 0, errors.join(' | '));
  await page.close();
}
{
  for (const isStamp of [false, true]) {
    const { page, errors } = await setup({ items: 0, isStamp });
    const t = await dtext(page);
    const nm = await page.evaluate((k) => document.querySelector(`[role=dialog] input[aria-label="${k} name"]`)?.value, isStamp ? 'Stamp' : 'Signature');
    const back = !!(await page.$('[aria-label^="Back to saved"]'));
    const ok = isStamp ? /New stamp/.test(t) && /Upload an image of your stamp/.test(t) && nm === 'Stamp 1'
                       : /New signature/.test(t) && /Sign inside the box/.test(t) && nm === 'Signature 1';
    check(`none saved (${isStamp ? 'stamp' : 'signature'}): opens on create, Save on, no Back`, ok && !back && /Save (signature|stamp)/.test(t) && !/No saved/.test(t), JSON.stringify({ nm, back, t: t.slice(0, 250) }));
    if (!isStamp) await page.screenshot({ path: 'tests/smoke/shots/sig-none.png' });
    check(`none saved (${isStamp ? 'stamp' : 'signature'}): no errors`, errors.length === 0, errors.join(' | '));
    await page.close();
  }
}
{
  const { page, errors } = await setup({ items: 3, def: 0 });
  await clickLabel(page, 'Delete Demo'); await wait(400);
  await page.evaluate(() => [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Delete permanently').click());
  await wait(1500);
  const t = await dtext(page);
  const rows = await page.evaluate(() => document.querySelectorAll('ul[aria-label="Saved signatures"] > li').length);
  check('deleting the default of 3: others listed under Pick a signature', /Pick a signature/.test(t) && rows === 2 && !/Use default/.test(t), t.slice(0, 300));
  check('no errors (3)', errors.length === 0, errors.join(' | '));
  await page.close();
}
console.log(results.join('\n'));
await browser.close();
