// Text on the signing page: the style bar shown above a selected text box, and the
// Add Text split button with its "Quick insert" menu (today's date, name, initials, a cross mark).
//
// Sizes are in page units, the same numbers sent to the annotation service as fontSize
// (10 was the only size before, so M keeps existing documents unchanged).
import React, { useState } from 'react';
import { Menu, MenuItem, Tooltip } from '@mui/material';
import { LuChevronDown, LuTrash2, LuType } from 'react-icons/lu';

export const TEXT_SIZES = [
  { key: 'S', label: 'Small text', fontSize: 8 },
  { key: 'M', label: 'Medium text', fontSize: 10 },
  { key: 'L', label: 'Large text', fontSize: 12 },
];
export const DEFAULT_FONT_SIZE = 10;

// Text box geometry, in page units: inner padding and line height (× font size).
export const TEXT_PAD = 3;
export const TEXT_LINE_HEIGHT = 1.25;
export const TEXT_FONT = 'Helvetica, Arial, sans-serif';
export const TEXT_PLACEHOLDER = 'Type your text…';

// Room kept on the right for the caret, in page units.
const CARET = 2;
let measureCtx = null;
const measurer = (fontSize, bold) => {
  if (!measureCtx && typeof document !== 'undefined') measureCtx = document.createElement('canvas').getContext('2d');
  if (!measureCtx) return (t) => t.length * fontSize * 0.6;
  const font = `${bold ? 700 : 400} ${fontSize}px ${TEXT_FONT}`;
  return (t) => { measureCtx.font = font; return measureCtx.measureText(t).width; };
};

// One typed line broken into lines no wider than max, at spaces (a word longer than
// max is broken between letters), the way the browser wraps the text being typed.
const wrapLine = (line, max, width) => {
  if (width(line) <= max) return [line];
  const out = [];
  let cur = '';
  const pushLong = (word) => {
    let part = '';
    for (const ch of word) {
      if (part && width(part + ch) > max) { out.push(part); part = ch; } else part += ch;
    }
    return part;
  };
  line.split(' ').forEach((word, i) => {
    const next = i === 0 ? word : `${cur} ${word}`;
    if (i === 0 || width(next) <= max) {
      cur = width(next) > max ? pushLong(next) : next;
    } else {
      out.push(cur);
      cur = width(word) > max ? pushLong(word) : word;
    }
  });
  out.push(cur);
  return out;
};

/**
 * The size a text box needs for its text, in page units, and the lines it shows.
 * The box grows to the right as text is typed; past maxWidth (the room left to the
 * page's right edge) the text wraps onto a new line, as in PDF editors. Enter always
 * starts a new line. Used while typing and when the size or bold changes.
 */
export const fitTextBox = ({ content, fontSize = DEFAULT_FONT_SIZE, bold = false, maxWidth = Infinity }) => {
  const text = String(content || '');
  const width = measurer(fontSize, bold);
  const innerMax = Math.max(fontSize, maxWidth - TEXT_PAD * 2 - CARET);
  const lines = text ? text.split('\n').flatMap((l) => wrapLine(l, innerMax, width)) : [''];
  const wrapped = lines.length > text.split('\n').length;
  const widest = Math.max(...(text ? lines : [TEXT_PLACEHOLDER]).map(width));
  return {
    width: wrapped ? Math.max(innerMax + TEXT_PAD * 2 + CARET, 0) : Math.min(Math.ceil(widest) + TEXT_PAD * 2 + CARET, Math.max(maxWidth, fontSize + TEXT_PAD * 2 + CARET)),
    height: Math.ceil(lines.length * fontSize * TEXT_LINE_HEIGHT + TEXT_PAD * 2),
    lines,
  };
};

/** fitTextBox for a text annotation: it may grow as far as the page's right edge. */
export const fitTextAnnotation = (a, content = a.content) => {
  const fit = fitTextBox({ content, fontSize: a.fontSize || DEFAULT_FONT_SIZE, bold: a.bold, maxWidth: a.pageWidth ? a.pageWidth - a.x : Infinity });
  // printText is the text as shown, line breaks included, for the signed PDF.
  return { width: fit.width, height: fit.height, printText: String(content || '') ? fit.lines.join('\n') : '' };
};

/** Padding of a text box on screen: the right side also keeps room for the caret. */
export const textPadding = (scale) => `${TEXT_PAD * scale}px ${(TEXT_PAD + CARET) * scale}px ${TEXT_PAD * scale}px ${TEXT_PAD * scale}px`;

export const TEXT_COLOURS = [
  { hex: '#000000', label: 'Black' },
  { hex: '#1d3f8a', label: 'Blue' },
  { hex: '#b42318', label: 'Red' },
  { hex: '#146c43', label: 'Green' },
];

const barBtn = (active) => ({
  height: 28, minWidth: 28, padding: '0 6px', border: 'none', borderRadius: 7, cursor: 'pointer',
  fontFamily: 'inherit', fontWeight: 700, lineHeight: 1,
  background: active ? '#fff' : 'transparent', color: active ? '#1f2937' : '#e5e7eb',
});

/** Style bar for one text box: size, colour, bold, delete. */
export const TextStyleBar = ({ annotation, onChange, onDelete }) => {
  const stop = (e) => e.stopPropagation();
  const size = annotation.fontSize || DEFAULT_FONT_SIZE;
  const colour = (annotation.color || '#000000').toLowerCase();
  return (
    <div
      className="text-style-bar"
      role="toolbar"
      aria-label="Text style"
      // preventDefault keeps the focus in the text being typed (a click here doesn't end editing)
      onMouseDown={(e) => { e.preventDefault(); e.stopPropagation(); }}
      onTouchStart={stop}
      onClick={stop}
      onDoubleClick={stop}
      style={{
        position: 'absolute', bottom: 'calc(100% + 8px)', left: 0, zIndex: 20,
        display: 'flex', alignItems: 'center', gap: 4, padding: 4,
        background: '#1f2937', borderRadius: 10, boxShadow: '0 8px 20px rgba(16,24,40,.25)', whiteSpace: 'nowrap', cursor: 'default',
      }}
    >
      {TEXT_SIZES.map((s) => (
        <button key={s.key} type="button" aria-label={s.label} aria-pressed={size === s.fontSize}
          title={s.label} onClick={() => onChange({ fontSize: s.fontSize })}
          style={{ ...barBtn(size === s.fontSize), fontSize: 10 + (s.fontSize - 8) / 2 }}>
          {s.key}
        </button>
      ))}
      <span style={{ width: 1, height: 18, background: '#4b5563', margin: '0 3px' }} />
      {TEXT_COLOURS.map((c) => (
        <button key={c.hex} type="button" aria-label={`${c.label} text`} aria-pressed={colour === c.hex}
          title={c.label} onClick={() => onChange({ color: c.hex })}
          style={{
            width: 20, height: 20, borderRadius: 999, cursor: 'pointer', padding: 0, background: c.hex,
            border: `2px solid ${colour === c.hex ? '#fff' : '#4b5563'}`,
            boxShadow: colour === c.hex ? '0 0 0 2px #60a5fa' : 'none',
          }} />
      ))}
      <span style={{ width: 1, height: 18, background: '#4b5563', margin: '0 3px' }} />
      <button type="button" aria-label="Bold" aria-pressed={!!annotation.bold} title="Bold"
        onClick={() => onChange({ bold: !annotation.bold })}
        style={{ ...barBtn(!!annotation.bold), fontSize: 14, fontWeight: 800 }}>
        B
      </button>
      <button type="button" aria-label="Delete text" title="Delete" onClick={onDelete}
        style={{ ...barBtn(false), color: '#fca5a5', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
        <LuTrash2 size={15} />
      </button>
    </div>
  );
};

/**
 * Add Text as one split pill: the left part places an empty text box, the arrow opens
 * Quick insert (pick a ready-made text, then click the page). `active` while placing.
 */
export const AddTextButton = ({ items, onAddText, onPick, active = false }) => {
  const [anchor, setAnchor] = useState(null);
  const base = {
    height: 32, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6,
    border: '1px solid #2757aa', cursor: 'pointer', fontFamily: 'inherit', fontSize: 12.5, fontWeight: 600,
    background: active ? '#2757aa' : '#eef3fb', color: active ? '#fff' : '#2757aa',
  };
  return (
    <div style={{ display: 'inline-flex' }}>
      <Tooltip title="Add text: click the page, then type">
        <button type="button" onClick={onAddText} aria-pressed={active}
          style={{ ...base, padding: '0 12px 0 12px', borderRadius: '999px 0 0 999px' }}>
          <LuType size={15} aria-hidden="true" />
          Add Text
        </button>
      </Tooltip>
      <Tooltip title="Quick insert: date, name, initials">
        <button type="button" aria-label="Quick insert" aria-haspopup="menu" aria-expanded={!!anchor}
          onClick={(e) => setAnchor(e.currentTarget)}
          style={{ ...base, width: 32, padding: 0, borderLeft: 'none', borderRadius: '0 999px 999px 0' }}>
          <LuChevronDown size={15} aria-hidden="true" />
        </button>
      </Tooltip>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }} transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        PaperProps={{ sx: { mt: 0.75, borderRadius: '12px', border: '1px solid #dfe4ec', boxShadow: '0 12px 30px rgba(16,24,40,.16)' } }}
        MenuListProps={{ dense: true, sx: { width: 250, p: 0.75 } }}>
        <MenuItem disabled sx={{ fontSize: 11, fontWeight: 600, textTransform: 'uppercase', letterSpacing: '.04em', opacity: '1 !important', color: '#667085', minHeight: 0, py: 0.5 }}>
          Quick insert
        </MenuItem>
        {items.map((item) => (
          <MenuItem key={item.label} onClick={() => { setAnchor(null); onPick(item.text); }}
            sx={{ fontSize: 13, borderRadius: '8px', display: 'flex', justifyContent: 'space-between', gap: 2, py: 1 }}>
            <span>{item.label}</span>
            <span style={{ color: '#667085', fontSize: 12 }}>{item.text}</span>
          </MenuItem>
        ))}
        <MenuItem disabled sx={{ fontSize: 11.5, opacity: '1 !important', color: '#667085', whiteSpace: 'normal', mt: 0.5, pt: 1, borderTop: '1px solid #eef1f6', minHeight: 0 }}>
          Then click the page where it goes.
        </MenuItem>
      </Menu>
    </div>
  );
};

/**
 * The text being typed in a text box. It keeps the text to itself while typing (so a
 * keystroke doesn't re-render the pages) and sizes itself to fit; each change is reported
 * through onDraft(text), which only records it: the viewer saves it once editing ends.
 * (Not saved from an unmount cleanup: React StrictMode runs those straight after mounting.)
 * Enter starts a new line.
 */
export const TextBoxEditor = ({ annotation, pageScale, onDraft, onBlur }) => {
  const [draft, setDraft] = useState(annotation.content || '');

  const fontSize = annotation.fontSize || DEFAULT_FONT_SIZE;
  const box = fitTextAnnotation(annotation, draft);
  const stop = (e) => e.stopPropagation();
  return (
    <textarea
      value={draft}
      placeholder={TEXT_PLACEHOLDER}
      aria-label="Text"
      autoFocus
      spellCheck={false}
      onChange={(e) => { onDraft(e.target.value); setDraft(e.target.value); }}
      onFocus={(e) => { const end = e.target.value.length; e.target.setSelectionRange(end, end); }}
      onBlur={onBlur}
      onMouseDown={stop}
      onClick={stop}
      onKeyDown={(e) => {
        if (e.key === 'Escape') { e.preventDefault(); e.target.blur(); }
      }}
      style={{
        display: 'block',
        width: box.width * pageScale,
        height: box.height * pageScale,
        overflow: 'hidden',
        border: 'none',
        outline: 'none',
        background: 'transparent',
        fontSize: fontSize * pageScale,
        fontWeight: annotation.bold ? 700 : 400,
        fontFamily: TEXT_FONT,
        lineHeight: TEXT_LINE_HEIGHT,
        color: annotation.color,
        resize: 'none',
        padding: textPadding(pageScale),
        margin: 0,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'anywhere',
        boxSizing: 'border-box',
      }}
    />
  );
};
