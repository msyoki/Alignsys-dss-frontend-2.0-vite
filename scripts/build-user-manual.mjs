// Builds docs/user-manual.docx (Word) from docs/user-manual.md.
//   npm run docs:manual
// The Markdown file is the source: edit it, then run this. Supports the subset the manual
// uses: # / ## / ### headings, paragraphs, numbered steps, bullets (one level of nesting),
// tables, **bold**, `code` and [links](...), which become plain text.
import { readFileSync, writeFileSync } from 'node:fs';
import {
  AlignmentType, BorderStyle, Document, Footer, Header, HeadingLevel, LevelFormat, Packer,
  PageNumber, Paragraph, ShadingType, Table, TableCell, TableRow, TextRun, WidthType,
} from 'docx';

const SRC = 'docs/user-manual.md';
const OUT = 'docs/user-manual.docx';
const FONT = 'Calibri';
const BRAND = '2757AA';
const PAGE_W = 11906, MARGIN = 1134; // A4, 2 cm margins
const CONTENT_W = PAGE_W - 2 * MARGIN;

const lines = readFileSync(SRC, 'utf8').replace(/\r\n/g, '\n').split('\n');

// **bold**, `code`, [text](link) -> runs
const runs = (text, base = {}) => {
  const out = [];
  const re = /\*\*(.+?)\*\*|`([^`]+)`|\[([^\]]+)\]\([^)]*\)/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(new TextRun({ text: text.slice(last, m.index), ...base }));
    if (m[1] !== undefined) out.push(...runs(m[1], { ...base, bold: true }));
    else if (m[2] !== undefined) out.push(new TextRun({ text: m[2], font: 'Consolas', ...base }));
    else out.push(new TextRun({ text: m[3], ...base }));
    last = re.lastIndex;
  }
  if (last < text.length) out.push(new TextRun({ text: text.slice(last), ...base }));
  return out;
};

const cellBorder = { style: BorderStyle.SINGLE, size: 4, color: 'D0D5DD' };
const table = (rows) => {
  const cells = rows.map((r) => r.replace(/^\||\|$/g, '').split('|').map((c) => c.trim()));
  const header = cells[0];
  const body = cells.slice(2); // skip the |---| line
  const n = header.length;
  // First column narrower when there are two columns (label | description).
  const widths = n === 2 ? [Math.round(CONTENT_W * 0.32), CONTENT_W - Math.round(CONTENT_W * 0.32)]
    : Array.from({ length: n }, (_, i) => (i < n - 1 ? Math.floor(CONTENT_W / n) : CONTENT_W - Math.floor(CONTENT_W / n) * (n - 1)));
  const mkRow = (vals, head) => new TableRow({
    tableHeader: head,
    children: vals.map((v, i) => new TableCell({
      width: { size: widths[i], type: WidthType.DXA },
      borders: { top: cellBorder, bottom: cellBorder, left: cellBorder, right: cellBorder },
      shading: head ? { type: ShadingType.CLEAR, fill: 'E8EEF9', color: 'auto' } : undefined,
      margins: { top: 60, bottom: 60, left: 100, right: 100 },
      children: [new Paragraph({ spacing: { before: 0, after: 0 }, children: runs(v, head ? { bold: true } : {}) })],
    })),
  });
  return new Table({
    width: { size: CONTENT_W, type: WidthType.DXA },
    columnWidths: widths,
    rows: [mkRow(header, true), ...body.map((r) => mkRow(r, false))],
  });
};

const children = [];
let title = 'User manual';
let listInstance = 0;
let inNumbered = false;
let i = 0;
let skippingContents = false;

while (i < lines.length) {
  const line = lines[i];
  const t = line.trim();

  // A numbered list continues over its nested bullets; anything else ends it.
  if (!/^\d+\.\s/.test(t) && !/^\s{2,}-\s/.test(line)) inNumbered = false;

  if (t.startsWith('# ')) {
    title = t.slice(2).trim();
    children.push(new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(title)] }));
    skippingContents = false;
  } else if (t.startsWith('## ')) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: runs(t.slice(3)) }));
  } else if (t.startsWith('### ')) {
    children.push(new Paragraph({ heading: HeadingLevel.HEADING_2, children: runs(t.slice(4)) }));
  } else if (t === '---') {
    // section rule in Markdown; headings already separate sections in Word
  } else if (t.startsWith('|')) {
    const rows = [];
    while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i].trim()), i++;
    children.push(table(rows));
    children.push(new Paragraph({ spacing: { before: 0, after: 120 }, children: [] }));
    continue;
  } else if (/^\d+\.\s/.test(t)) {
    if (!inNumbered) { listInstance++; inNumbered = true; }
    children.push(new Paragraph({ numbering: { reference: 'steps', level: 0, instance: listInstance }, children: runs(t.replace(/^\d+\.\s/, '')) }));
  } else if (/^-\s/.test(t)) {
    const nested = /^\s{2,}-\s/.test(line);
    // The opening list of in-page links is the Markdown table of contents: shown as "Contents".
    if (/^-\s\[[^\]]+\]\(#/.test(t) && !skippingContents && children.length < 4) {
      skippingContents = true;
      children.push(new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Contents')] }));
    }
    children.push(new Paragraph({ numbering: { reference: 'bullets', level: nested ? 1 : 0 }, children: runs(t.slice(2)) }));
  } else if (t === '') {
    // blank line: paragraph spacing comes from the styles
  } else {
    children.push(new Paragraph({ children: runs(t) }));
  }
  i++;
}

const heading = (size, color, before, after) => ({
  run: { font: FONT, size, bold: true, color },
  paragraph: { spacing: { before, after }, keepNext: true, keepLines: true },
});

const doc = new Document({
  title,
  creator: 'Alignsys',
  styles: {
    default: { document: { run: { font: FONT, size: 22 }, paragraph: { spacing: { after: 120, line: 276 } } } },
    paragraphStyles: [
      { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', quickFormat: true,
        run: { font: FONT, size: 44, bold: true, color: BRAND },
        paragraph: { spacing: { before: 0, after: 240 }, keepNext: true,
          border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: BRAND, space: 6 } } } },
      { id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...heading(30, BRAND, 360, 120) },
      { id: 'Heading2', name: 'Heading 2', basedOn: 'Normal', next: 'Normal', quickFormat: true, ...heading(25, '1F2937', 240, 100) },
    ],
  },
  numbering: {
    config: [
      { reference: 'steps', levels: [{ level: 0, format: LevelFormat.DECIMAL, text: '%1.', alignment: AlignmentType.LEFT,
        style: { paragraph: { indent: { left: 567, hanging: 340 } } } }] },
      { reference: 'bullets', levels: [
        { level: 0, format: LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 567, hanging: 340 } } } },
        { level: 1, format: LevelFormat.BULLET, text: '◦', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 1134, hanging: 340 } } } },
      ] },
    ],
  },
  sections: [{
    properties: { page: { size: { width: PAGE_W, height: 16838 }, margin: { top: MARGIN, bottom: MARGIN, left: MARGIN, right: MARGIN } } },
    headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
      children: [new TextRun({ text: title, size: 16, color: '6B7280' })] })] }) },
    footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
      children: [new TextRun({ children: ['Page ', PageNumber.CURRENT, ' of ', PageNumber.TOTAL_PAGES], size: 16, color: '6B7280' })] })] }) },
    children,
  }],
});

writeFileSync(OUT, await Packer.toBuffer(doc));
console.log(`Wrote ${OUT}`);
