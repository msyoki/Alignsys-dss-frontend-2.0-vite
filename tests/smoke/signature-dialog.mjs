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
    const names = ['Demo', 'Initials', 'Full name', 'Board papers', 'Quick', 'Old', 'Contracts', 'Signature 8', 'HR forms', 'Signature 10'];
    // A signature-sized image (600 x 180, handwriting), so previews look as they would for real.
    const sig = (text) => { const cv = document.createElement('canvas'); cv.width = 600; cv.height = 180; const x = cv.getContext('2d'); x.font = 'italic 96px cursive'; x.fillStyle = '#16255c'; x.fillText(text, 24, 125); return cv.toDataURL('image/png').split(',')[1]; };
    const list = Array.from({ length: items }, (_, i) => ({ id: 100 + i, title: names[i], signature: sig(names[i]), isDefaut: i === def }));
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
  check('one default: card shown, no list', /Use default/.test(t) && !!(await page.$('[aria-label="Use default signature"]')) && !(await page.$('ul[aria-label="Saved signatures"]')), t.slice(0, 200));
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
// Cards: the default first with "Use default", each other one a card with "Set as default" and a bin.
for (const [width, height, tag] of [[1280, 860, 'desktop'], [360, 740, '360px']]) {
  const { page, calls, errors } = await setup({ width, height, items: 3, def: 0 });
  const c = await page.evaluate(() => {
    const cards = [...document.querySelectorAll('[role=dialog] [aria-label^="Place "]')].map((b) => b.parentElement);
    const r = (el) => el.getBoundingClientRect();
    const first = cards[0];
    return {
      n: cards.length, names: cards.map((x) => x.querySelector('[aria-label^="Place "]').getAttribute('aria-label')),
      defTag: /Default/.test(first?.innerText || ''), defBtn: !!first?.querySelector('[aria-label="Use default signature"]'),
      setBtns: document.querySelectorAll('[role=dialog] ul[aria-label="Saved signatures"] > li [aria-label$="as your default signature"]').length,
      bins: cards.filter((x) => x.querySelector('[aria-label^="Delete "]')).length,
      pv: cards.map((x) => { const im = x.querySelector('img'); const b = im?.parentElement.getBoundingClientRect(); return b ? [Math.round(b.width), Math.round(b.height)] : null; }),
      inside: cards.every((x) => r(x).right <= innerWidth && r(x).left >= 0),
      sideways: document.querySelector('[role=dialog] .MuiDialogContent-root')?.scrollWidth > document.querySelector('[role=dialog] .MuiDialogContent-root')?.clientWidth,
      text: document.querySelector('[role=dialog]').innerText,
    };
  });
  check(`${tag}: one card each, default first with Use default and a Default tag`, c.n === 3 && c.names[0] === 'Place Demo' && c.defTag && c.defBtn, JSON.stringify(c).slice(0, 300));
  check(`${tag}: the others have Set as default and a bin, under "or use another signature"`, c.setBtns === 2 && c.bins === 3 && /or use another signature/.test(c.text) && /Tap a signature to place it/.test(c.text), JSON.stringify(c).slice(0, 300));
  check(`${tag}: signature previews have room (desktop 200 x 76, phone full width x 96)`, c.pv.every((p) => p && (width < 600 ? p[0] >= 230 && p[1] === 96 : p[0] === 200 && p[1] === 76)), JSON.stringify(c.pv));
  check(`${tag}: cards fit, nothing scrolls sideways`, c.inside && !c.sideways, JSON.stringify(c).slice(0, 200));
  await page.screenshot({ path: `tests/smoke/shots/sig-cards-${tag}.png` });
  if (tag === 'desktop') {
    await clickLabel(page, 'Set Initials as your default signature'); await wait(1200);
    check('Set as default sends the update call', calls.some((x) => /PUT .*UpdateSignature\/101$/.test(x)), JSON.stringify(calls));
    await clickLabel(page, 'Place Full name'); await wait(1500);
    check('tapping a card places it', (await page.evaluate(() => window.__log)).some((x) => x.startsWith('placed')), JSON.stringify(await page.evaluate(() => window.__log)));
  }
  check(`${tag}: no errors (cards)`, errors.length === 0, errors.join(' | '));
  await page.close();
}
// Saving a new one, then coming back: the name field is not left with the name just used
// (the saved list may not have refreshed yet, so the suggestion skips names just saved).
{
  const { page, calls, errors } = await setup({ items: 0 });
  const nameOf = () => page.evaluate(() => document.querySelector('[role=dialog] input[aria-label="Signature name"]')?.value);
  const first = await nameOf();
  const pad = await (await page.$('#signature')).boundingBox();
  await page.mouse.move(pad.x + 40, pad.y + 60); await page.mouse.down();
  for (let i = 1; i <= 12; i++) await page.mouse.move(pad.x + 40 + i * 15, pad.y + 60 + (i % 2 ? 25 : -10));
  await page.mouse.up(); await wait(300);
  await clickLabel(page, 'Place signature'); await wait(1500);
  check('drawn and saved: create call sent with the suggested name', calls.some((c) => /POST .*SaveSignature\/Create$/.test(c)) && first === 'Signature 1', JSON.stringify({ first, calls }));
  await page.evaluate(() => window.__setOpen(true)); await wait(1500);
  const again = await nameOf();
  check('back again: the name field is not the one just saved', again === 'Signature 2', String(again));
  check('no errors (save and reopen)', errors.length === 0, errors.join(' | '));
  await page.close();
}
// Five saved signatures: on a 1366 x 768 laptop the dialog fits without scrolling as a whole; the list
// of the other four scrolls inside it, so Create new stays in view. On a phone the dialog scrolls.
for (const [width, height, tag] of [[1366, 768, 'laptop'], [360, 740, '360px']]) {
  const { page, errors } = await setup({ width, height, items: 5, def: 0 });
  const m = await page.evaluate(() => {
    const content = document.querySelector('[role=dialog] .MuiDialogContent-root');
    const ul = document.querySelector('[role=dialog] ul[aria-label="Saved signatures"]');
    const create = [...document.querySelectorAll('[role=dialog] button')].find((b) => b.textContent.trim() === 'Create new signature');
    const cr = create.getBoundingClientRect();
    return { rows: ul.children.length, dialogScrolls: content.scrollHeight > content.clientHeight + 1, listScrolls: ul.scrollHeight > ul.clientHeight + 1,
      createInView: cr.bottom <= innerHeight && cr.top >= 0, sideways: content.scrollWidth > content.clientWidth };
  });
  if (width > 600) check('5 saved, laptop: whole dialog fits, the list scrolls, Create new in view', m.rows === 4 && !m.dialogScrolls && m.listScrolls && m.createInView, JSON.stringify(m));
  else {
    await page.evaluate(() => { const c = document.querySelector('[role=dialog] .MuiDialogContent-root'); c.scrollTop = c.scrollHeight; }); await wait(300);
    const end = await page.evaluate(() => { const b = [...document.querySelectorAll('[role=dialog] button')].find((x) => x.textContent.trim() === 'Create new signature').getBoundingClientRect(); return b.bottom <= innerHeight; });
    check('5 saved, 360px: all four others listed, the dialog scrolls to Create new, nothing sideways', m.rows === 4 && end && !m.sideways, JSON.stringify({ ...m, end }));
  }
  await page.screenshot({ path: `tests/smoke/shots/sig-five-${tag}.png` });
  check(`5 saved, ${tag}: no errors`, errors.length === 0, errors.join(' | '));
  await page.close();
}
// Ten saved: the nine others scroll in their own box (about 4 cards tall), with a count in the
// divider, a fade at the bottom (and at the top once scrolled), previews lined up with the default.
for (const [width, height, tag] of [[1366, 900, 'laptop'], [360, 740, '360px']]) {
  const { page, errors } = await setup({ width, height, items: 10, def: 0 });
  const fades = () => page.evaluate(() => {
    const ul = document.querySelector('[role=dialog] ul[aria-label="Saved signatures"]');
    const [top, bottom] = [ul.previousElementSibling, ul.nextElementSibling].map((e) => getComputedStyle(e).opacity);
    return { top, bottom };
  });
  const m = await page.evaluate(() => {
    const d = document.querySelector('[role=dialog]');
    const ul = d.querySelector('ul[aria-label="Saved signatures"]');
    const defBtn = d.querySelector('[aria-label="Use default signature"]');
    const defCard = defBtn.parentElement;
    const pv = (card) => card.querySelector('img')?.parentElement.getBoundingClientRect();
    const create = [...d.querySelectorAll('button')].find((b) => b.textContent.trim() === 'Create new signature').getBoundingClientRect();
    return { rows: ul.children.length, h: Math.round(ul.clientHeight), scrolls: ul.scrollHeight > ul.clientHeight + 1, text: d.textContent,
      shadow: getComputedStyle(defCard).boxShadow !== 'none', defX: Math.round(pv(defCard).left), rowX: Math.round(pv(ul.children[0]).left),
      createInView: create.bottom <= innerHeight };
  });
  const f0 = await fades();
  await page.evaluate(() => { document.querySelector('[role=dialog] ul[aria-label="Saved signatures"]').scrollTop = 200; }); await wait(400);
  const f1 = await fades();
  await page.screenshot({ path: `tests/smoke/shots/sig-ten-${tag}.png` });
  check(`10 saved, ${tag}: nine others in a scrolling box (${width > 600 ? 'about 4 cards' : 'about 2½ cards'} tall)`, m.rows === 9 && m.scrolls && (width > 600 ? m.h <= 380 && m.h >= 340 : m.h <= 300), JSON.stringify({ rows: m.rows, h: m.h }));
  check(`10 saved, ${tag}: count in the divider and "Scroll for more"`, /or use another signature · 9 saved/.test(m.text) && /Scroll for more/.test(m.text), m.text.slice(0, 160));
  check(`10 saved, ${tag}: fade at the bottom only, then at the top too once scrolled`, f0.top === '0' && f0.bottom === '1' && f1.top === '1', JSON.stringify({ f0, f1 }));
  if (width > 600) check('10 saved, laptop: default has a shadow, previews line up with it, Create new in view', m.shadow && Math.abs(m.defX - m.rowX) <= 1 && m.createInView, JSON.stringify({ shadow: m.shadow, defX: m.defX, rowX: m.rowX, createInView: m.createInView }));
  check(`10 saved, ${tag}: no errors`, errors.length === 0, errors.join(' | '));
  await page.close();
}
console.log(results.join('\n'));
await browser.close();
