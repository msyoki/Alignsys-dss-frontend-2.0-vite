// Upload panel on the dashboard (left column): choose or drop files, see them in merge
// order in a collapsible list, name the merged PDF, then one of four buttons: sign myself,
// send to others, save for later, cancel and upload again. Props are unchanged:
//   files / setFiles ([{ file, id }]), title / setTitle (name of the merged PDF),
//   selfSign, mailtoSigners, saveToMyFolder (the three actions), loading, loadingMessage,
//   uploadProgress (0–100, the request upload; conversion and merging happen on the server),
//   firstName (optional, for the greeting above the drop area),
//   uploadError ({ title, fileLabel, size, reason, cause } when the last upload failed), onRetryUpload, onDismissUploadError:
//   the failure shows as a card under the heading, with Try again (same action) and ✕ to dismiss.
// Files that can't be used (type or size) are listed with the reason but never added to
// `files`, so they are never uploaded. While this panel is shown, files can be dropped
// anywhere on the page. On wider screens the panel never grows past the screen: the open
// file list scrolls inside itself so the name and the four buttons stay in view.
import React, { useEffect, useRef, useState } from 'react';
import { Box, Button, IconButton, Tooltip, useMediaQuery } from '@mui/material';
import { DndContext, closestCenter, PointerSensor, TouchSensor, useSensor, useSensors } from '@dnd-kit/core';
import { arrayMove, SortableContext, verticalListSortingStrategy, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  LuArchive, LuCheck, LuChevronDown, LuEye, LuGripVertical, LuMail, LuPenLine, LuPlus, LuRotateCw, LuTriangleAlert, LuUpload, LuX,
} from 'react-icons/lu';
import UploadPreviewDialog from '../dialogs/UploadPreviewDialog.jsx';
import { PILL } from '../common/pillButton';
import { getDisplayTimeZone } from '../../utils/datetime';
import '../../styles/FileUpload.css';

const MAX_BYTES = 20 * 1024 * 1024;
const ALLOWED = [
  '.pdf', '.xls', '.xlsx', '.csv', '.doc', '.docx', '.rtf',
  '.pptx', '.pptm', '.potx', '.potm', '.tiff', '.png', '.jpeg', '.jpg',
  '.gif', '.bmp', '.webp',
];
const sizeText = (bytes) => (bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`);
const problemOf = (file) => {
  if (!ALLOWED.some((ext) => file.name.toLowerCase().endsWith(ext))) return "This file type isn't supported";
  if (file.size > MAX_BYTES) return `${sizeText(file.size)} · over the 20 MB limit`;
  return '';
};
// Hour of day in the user's display time zone (profile, else organisation), like every
// other time in the app; the browser's clock only if that zone can't be read.
const hourNow = () => {
  try {
    return Number(new Intl.DateTimeFormat('en-GB', { timeZone: getDisplayTimeZone(), hour: '2-digit', hourCycle: 'h23' }).format(new Date()));
  } catch { return new Date().getHours(); }
};
const greeting = (h = hourNow()) => (h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening');
const newId = (f) => `${f.name}-${Date.now()}-${Math.random()}`;

/** One file row: drag handle (reorders the merge), place in the order, name, size,
    preview, remove. */
function SortableRow({ fileObj, number, busy, onPreview, onRemove }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: fileObj.id, disabled: busy });
  const { file } = fileObj;
  return (
    <div
      ref={setNodeRef}
      className={`fu-row${isDragging ? ' is-dragging' : ''}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
    >
      <span className="fu-handle" {...attributes} {...listeners} aria-label={`Move ${file.name}`} style={{ visibility: busy ? 'hidden' : 'visible' }}>
        <LuGripVertical size={16} />
      </span>
      <span className="fu-num">{number}</span>
      <div className="fu-row-name" title={file.name}>{file.name}</div>
      <span className="fu-row-meta">{sizeText(file.size)}</span>
      {!busy && (
        <>
          <Tooltip title="Preview">
            <IconButton size="small" onClick={onPreview} aria-label={`Preview ${file.name}`} sx={{ color: '#667085' }}><LuEye size={16} /></IconButton>
          </Tooltip>
          <Tooltip title="Remove">
            <IconButton size="small" onClick={onRemove} aria-label={`Remove ${file.name}`} sx={{ color: '#98a2b3' }}><LuX size={16} /></IconButton>
          </Tooltip>
        </>
      )}
    </div>
  );
}

function FileUpload(props) {
  const { files = [], setFiles, title, setTitle, loading, uploadProgress = 0 } = props;
  const inputRef = useRef(null);
  const isSmallScreen = useMediaQuery('(max-width: 767.98px)');
  const [rejected, setRejected] = useState([]); // [{ id, file, problem }]
  const [listOpen, setListOpen] = useState(false);
  const [dragCount, setDragCount] = useState(0); // files being dragged over the page (0 = none)
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewIndex, setPreviewIndex] = useState(0);

  const addFiles = (list) => {
    const incoming = Array.from(list || []);
    if (!incoming.length) return;
    const good = []; const bad = [];
    incoming.forEach((file) => {
      const problem = problemOf(file);
      if (problem) bad.push({ id: newId(file), file, problem });
      else good.push({ id: newId(file), file });
    });
    if (good.length) setFiles([...files, ...good]);
    if (bad.length) setRejected((r) => [...r, ...bad]);
  };

  // Files can be dropped anywhere on the page while this panel is shown.
  const filesRef = useRef(addFiles);
  filesRef.current = addFiles;
  useEffect(() => {
    let depth = 0;
    const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes('Files');
    const enter = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth += 1;
      setDragCount(e.dataTransfer.items?.length || 1);
    };
    const over = (e) => { if (hasFiles(e)) e.preventDefault(); };
    const leave = (e) => {
      if (!hasFiles(e)) return;
      depth = Math.max(0, depth - 1);
      if (depth === 0) setDragCount(0);
    };
    const drop = (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragCount(0);
      filesRef.current(e.dataTransfer.files);
    };
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragover', over);
    window.addEventListener('dragleave', leave);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragover', over);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('drop', drop);
    };
  }, []);

  const browse = () => inputRef.current?.click();
  const removeFile = (id) => setFiles(files.filter((f) => f.id !== id));
  const startAgain = () => { setFiles([]); setRejected([]); setTitle?.(''); setListOpen(false); };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 6 } }),
  );
  const onSortEnd = ({ active, over }) => {
    if (!over || active.id === over.id) return;
    const from = files.findIndex((f) => f.id === active.id);
    const to = files.findIndex((f) => f.id === over.id);
    if (from !== -1 && to !== -1) setFiles(arrayMove(files, from, to));
  };

  const hasAny = files.length > 0 || rejected.length > 0;
  const blocked = rejected.length > 0 || files.length === 0;
  const merging = files.length > 1;
  const converting = files.some((f) => !/\.pdf$/i.test(f.file.name));
  // A file that can't be used keeps the list open so its reason shows.
  const open = listOpen || rejected.length > 0;
  const failed = !loading && !!props.uploadError;
  const run = (action) => () => { if (!blocked && !loading) props[action]?.(); };
  const names = [...files.map((f) => f.file.name), ...rejected.map((r) => r.file.name)];

  const fileInput = (
    <input
      ref={inputRef}
      type="file"
      multiple
      accept={ALLOWED.join(',')}
      style={{ display: 'none' }}
      onChange={(e) => { addFiles(e.target.files); e.target.value = ''; }}
      data-testid="file-input"
    />
  );

  const dropOverlay = dragCount > 0 && (
    <div className="fu-overlay" role="presentation">
      <div className="fu-overlay-frame">
        <div className="fu-overlay-icon"><LuUpload size={38} /></div>
        <div className="fu-overlay-title">Drop to {hasAny ? 'add' : 'start'}</div>
        <div className="fu-overlay-sub">
          {dragCount} {dragCount === 1 ? 'file' : 'files'}{dragCount + files.length > 1 ? " · they'll be merged into one PDF" : ''}
        </div>
      </div>
    </div>
  );

  // ---- Nothing chosen yet -------------------------------------------------------------
  if (!hasAny) {
    return (
      <Box className="fu" sx={{ textAlign: 'left' }}>
        {fileInput}
        {dropOverlay}
        <div className="fu-intro">
          <div className="fu-greeting">{greeting()}{props.firstName ? `, ${props.firstName}` : ''}</div>
          <h2 className="fu-title">What are we signing today?</h2>
        </div>
        <div
          className={`fu-drop${isSmallScreen ? ' is-compact' : ''}`}
          role="button"
          tabIndex={0}
          onClick={browse}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); browse(); } }}
          aria-label="Choose files to upload"
        >
          {/* Shown on every screen; smaller on phones (see .is-compact in FileUpload.css). */}
          <div className="fu-art" aria-hidden="true">
            <div className="fu-art-page fu-art-back1"><span className="fu-art-head" /><span className="fu-ln" /><span className="fu-ln" style={{ width: '80%' }} /><span className="fu-ln" /></div>
            <div className="fu-art-page fu-art-back2"><span className="fu-art-grid" /></div>
            <div className="fu-art-page fu-art-front">
              <span className="fu-art-head is-brand" /><span className="fu-ln" /><span className="fu-ln" style={{ width: '85%' }} /><span className="fu-ln" /><span className="fu-ln" style={{ width: '60%' }} />
              <svg width="46" height="16" viewBox="0 0 46 16" className="fu-art-sig"><path d="M2 12c5-9 8-9 9-3s3 6 7-2 6-7 7 0 5 5 9-1 6-2 10 2" fill="none" stroke="#2757aa" strokeWidth="1.8" strokeLinecap="round" /></svg>
            </div>
          </div>
          <div className="fu-drop-title">{isSmallScreen ? 'Upload a document' : 'Drop files anywhere on this page'}</div>
          {!isSmallScreen && <div className="fu-drop-or">or</div>}
          <Button
            variant="contained"
            disableElevation
            startIcon={<LuUpload size={isSmallScreen ? 14 : 16} />}
            onClick={(e) => { e.stopPropagation(); browse(); }}
            // Smaller on phones, like the illustration above it.
            sx={{
              ...PILL, minHeight: isSmallScreen ? 38 : 44, px: isSmallScreen ? 2.25 : 3.5, fontSize: isSmallScreen ? '13px' : '14px',
              maxWidth: '100%', mt: 1.5, boxShadow: isSmallScreen ? '0 4px 10px rgba(39,87,170,.22)' : '0 6px 16px rgba(39,87,170,.28)',
            }}
          >
            Select File/s from Device
          </Button>
          <div className="fu-drop-note">
            PDF, Word, Excel, PowerPoint, CSV, images, RTF<br />Up to 20 MB each · several files become one PDF
          </div>
        </div>
      </Box>
    );
  }

  // ---- Files chosen: order, check, choose what next, continue -------------------------
  const pct = Math.max(0, Math.min(100, Math.round(uploadProgress)));
  const uploaded = loading && pct >= 100;
  const serverStep = merging && converting ? 'Converting to PDF and merging'
    : merging ? 'Merging into one PDF'
      : converting ? 'Converting to PDF' : 'Preparing the document';
  const steps = [
    { label: `Uploading ${files.length} ${files.length === 1 ? 'file' : 'files'}${!uploaded && pct > 0 ? ` · ${pct}%` : ''}`, state: uploaded ? 'done' : 'now' },
    { label: serverStep, state: uploaded ? 'now' : 'next' },
  ];

  // Only the first is filled; the others step down so the four don't crowd the panel.
  const ACTIONS = [
    { key: 'me', label: 'I want to sign myself now', Icon: LuPenLine, tone: 'primary', onClick: run('selfSign') },
    { key: 'others', label: 'I want to send to others to sign', Icon: LuMail, tone: 'primary', onClick: run('mailtoSigners') },
    { key: 'later', label: 'I want to save for later', Icon: LuArchive, tone: 'light', onClick: run('saveToMyFolder') },
    { key: 'cancel', label: 'I want to cancel & upload again', Icon: LuX, tone: 'muted', onClick: startAgain },
  ];
  const toneSx = {
    primary: { variant: 'contained', sx: {} },
    light: { variant: 'outlined', sx: { bgcolor: '#fff', borderColor: '#d0d9e8', '&:hover': { bgcolor: '#f5f8fd', borderColor: '#2757aa' } } },
    muted: { variant: 'outlined', sx: { bgcolor: '#fff', color: '#667085', borderColor: '#d0d5dd', '&:hover': { bgcolor: '#f2f4f7', borderColor: '#98a2b3' } } },
  };

  return (
    <Box className="fu is-files" sx={{ textAlign: 'left' }}>
      {fileInput}
      {!loading && dropOverlay}

      <div className="fu-head">
        <div>
          <div className={`fu-eyebrow${failed ? ' is-error' : ''}`}>{loading ? 'Preparing' : failed ? 'Upload failed' : blocked ? 'Check your files' : 'Ready'}</div>
          <h2 className="fu-title">
            {loading ? (props.loadingMessage || 'Getting your document ready…')
              : files.length > 1 ? `${files.length} files → one PDF`
                : files.length === 1 ? '1 file ready' : 'No files to use'}
          </h2>
        </div>
        {!loading && (
          <Button size="small" variant="outlined" startIcon={<LuPlus size={14} />} onClick={browse}
            sx={{ ...PILL, ml: 'auto', minHeight: 32, px: 1.5, fontSize: '12.5px', bgcolor: '#fff', whiteSpace: 'nowrap' }}>
            Add files
          </Button>
        )}
      </div>

      {/* The last upload failed, kept compact: title with Try again and ✕, then the file and its
          size, then what to do (from the API response). Try again repeats the same action. */}
      {failed && (
        <Box role="alert" sx={{ p: '8px 8px 9px 12px', borderRadius: '10px', border: '1px solid #f3c2bd', bgcolor: '#fff6f5', flexShrink: 0 }}>
          <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.75, minHeight: 28 }}>
            <LuTriangleAlert size={15} aria-hidden style={{ flexShrink: 0, color: '#b42318' }} />
            <Box component="h3" sx={{ m: 0, flex: 1, minWidth: 0, fontSize: 13.5, fontWeight: 600, color: '#7a1d14', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {props.uploadError.title}
            </Box>
            {props.uploadError.cause !== 'noFiles' && (
              <Button size="small" startIcon={<LuRotateCw size={12} />} onClick={() => props.onRetryUpload?.()}
                sx={{ ...PILL, flexShrink: 0, minHeight: 28, height: 28, px: 1.25, fontSize: '12.5px', fontWeight: 600, color: '#b42318', '&:hover': { bgcolor: '#fde4e1' }, '& .MuiButton-startIcon': { mr: 0.5 } }}>
                Try again
              </Button>
            )}
            <Tooltip title="Dismiss">
              <IconButton size="small" aria-label="Dismiss" onClick={() => props.onDismissUploadError?.()}
                sx={{ flexShrink: 0, p: 0.5, color: '#a8726b', '&:hover': { bgcolor: '#fde4e1', color: '#7a1d14' } }}>
                <LuX size={15} />
              </IconButton>
            </Tooltip>
          </Box>
          <Box sx={{ pl: '21px', pr: 0.5 }}>
            {props.uploadError.fileLabel && (
              <Box title={props.uploadError.fileLabel} sx={{ display: 'flex', gap: 0.75, minWidth: 0, fontSize: 12, color: '#475467' }}>
                <Box component="span" sx={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{props.uploadError.fileLabel}</Box>
                <Box component="span" sx={{ flexShrink: 0, fontWeight: 600, color: props.uploadError.cause === 'tooLarge' ? '#b42318' : '#667085' }}>{props.uploadError.size}</Box>
              </Box>
            )}
            <Box component="p" sx={{ m: '2px 0 0', fontSize: 12, lineHeight: 1.4, color: '#5b3a36' }}>
              {props.uploadError.reason}
            </Box>
          </Box>
        </Box>
      )}

      {/* Collapsible file list: one line when closed; open, it takes only the room left */}
      <div className={`fu-card${open ? ' is-open' : ''}`}>
        <button type="button" className="fu-sum" onClick={() => setListOpen(!open)} aria-expanded={open} aria-controls="fu-list">
          <span className="fu-sum-text">
            <b>Uploaded files <span>({names.length})</span></b>
            <small title={names.join(', ')}>{names.join(', ')}</small>
          </span>
          <span className="fu-sum-toggle">{open ? 'Hide' : 'Show'}</span>
          <LuChevronDown size={16} className="fu-sum-chev" />
        </button>
        {open && (
          <>
            <div className="fu-rows" id="fu-list">
              <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onSortEnd}>
                <SortableContext items={files.map((f) => f.id)} strategy={verticalListSortingStrategy}>
                  {files.map((f, i) => (
                    <SortableRow key={f.id} fileObj={f} number={i + 1} busy={loading}
                      onPreview={() => { setPreviewIndex(i); setPreviewOpen(true); }}
                      onRemove={() => removeFile(f.id)} />
                  ))}
                </SortableContext>
              </DndContext>
              {rejected.map((r) => (
                <div className="fu-row is-bad" key={r.id}>
                  <span className="fu-handle" style={{ visibility: 'hidden' }}><LuGripVertical size={16} /></span>
                  <div className="fu-row-text">
                    <div className="fu-row-name" title={r.file.name}>{r.file.name}</div>
                    <div className="fu-row-meta">{r.problem}</div>
                  </div>
                  <Tooltip title="Remove">
                    <IconButton size="small" onClick={() => setRejected((x) => x.filter((y) => y.id !== r.id))} aria-label={`Remove ${r.file.name}`} sx={{ color: '#98a2b3' }}><LuX size={16} /></IconButton>
                  </Tooltip>
                </div>
              ))}
            </div>
            {merging && !loading && <div className="fu-hint">Drag to change the order they're merged in</div>}
          </>
        )}
      </div>

      {rejected.length > 0 && (
        <div className="fu-alert" role="alert">
          <span><b>{rejected.length === 1 ? "1 file can't be used." : `${rejected.length} files can't be used.`}</b> Remove {rejected.length === 1 ? 'it' : 'them'} to carry on.</span>
          <button type="button" onClick={() => setRejected([])}>{rejected.length === 1 ? 'Remove it' : rejected.length === 2 ? 'Remove both' : 'Remove all'}</button>
        </div>
      )}

      {merging && !loading && (
        <label className="fu-name">
          <span className="fu-name-label">Name</span>
          <input
            value={title || ''}
            onChange={(e) => setTitle?.(e.target.value)}
            placeholder="Name of the merged document"
            aria-label="Name of the merged document"
          />
          <span className="fu-name-ext">.pdf</span>
        </label>
      )}

      {loading ? (
        <div className="fu-steps" role="status" aria-live="polite">
          {steps.map((st) => (
            <div key={st.label} className={`fu-step is-${st.state}`}>
              <span className="fu-step-dot">{st.state === 'done' ? <LuCheck size={12} strokeWidth={3} /> : null}</span>
              <span>{st.label}</span>
            </div>
          ))}
          <div className="fu-bar" aria-hidden="true"><span style={{ width: `${uploaded ? 100 : Math.max(pct, 6)}%` }} className={uploaded ? 'is-indeterminate' : ''} /></div>
          <div className="fu-steps-note">This can take a moment for large or several files.</div>
        </div>
      ) : (
        <div className="fu-actions" role="group" aria-labelledby="fu-actions-title">
          <h3 className="fu-actions-title" id="fu-actions-title">What would you like to do next?</h3>
          {ACTIONS.map(({ key, label, Icon, tone, onClick }) => (
            <Button key={key} variant={toneSx[tone].variant} disableElevation onClick={onClick}
              disabled={key !== 'cancel' && blocked} startIcon={<Icon size={15} />}
              sx={{ ...PILL, width: '100%', minHeight: 36, height: 36, px: 2, justifyContent: 'center', fontSize: '13px', fontWeight: 500, boxShadow: 'none', '& .MuiButton-startIcon': { mr: 1 }, ...toneSx[tone].sx }}>
              {label}
            </Button>
          ))}
        </div>
      )}

      <UploadPreviewDialog open={previewOpen} onClose={() => setPreviewOpen(false)} files={files} initialIndex={previewIndex} />
    </Box>
  );
}

export default FileUpload;
