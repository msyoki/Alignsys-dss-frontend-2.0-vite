import * as React from 'react';
import { useState, useRef, useEffect } from 'react';

import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import {
    Box, Button, ButtonBase, CircularProgress, Fade, FormControlLabel, IconButton, Skeleton, Switch, Tab, Tabs, TextField, Tooltip, Typography,
} from '@mui/material';
import { SignatureComponent } from '@syncfusion/ej2-react-inputs';
import { getComponent } from '@syncfusion/ej2-base';
import {
    FaEraser, FaFileUpload, FaMapMarkerAlt, FaPenAlt, FaStamp, FaTrashAlt,
} from 'react-icons/fa';
import { LuCheck, LuPlus, LuStar, LuTrash2 } from 'react-icons/lu';
import axios from 'axios';
import imageCompression from 'browser-image-compression';

import Alerts from '../common/Alert.jsx';
import * as constants from '../../config/env';
import SignatureUploadMsgDialog from './SignatureUploadMsgDialog.jsx';
import { ConfirmDialog, DialogHeader, PrimaryButton, SecondaryButton, StatusChip } from '../common/dialogKit';
import { PILL_OUTLINE } from '../common/pillButton';
import { BRAND } from '../layout/shellTheme';
import { AdminSwitch } from '../admin/AdminTableKit';
import { TopProgress } from '../loaders/LoaderKit';

/*
 * Choosing what to place (signature or stamp), on one screen.
 *
 * When it opens it loads the signer's saved items, then shows: "Use default"
 * with a preview (when there is a default), the other saved items as a list
 * (a tap places one; the star makes it the default via PUT
 * .../SaveSignature/UpdateSignature/{id}, or .../SaveStamp/UpdateStamp/{id};
 * the bin deletes it), and "Create new signature", which opens Draw / Upload
 * with "Save" on. Email and Date & time apply to whatever is placed.
 *
 * One-click signing (props.autoPlace, signatures only; the Sign button):
 *   - exactly one saved signature: placed straight away, and made the default
 *     if it isn't already;
 *   - two or more with a default: the default is placed straight away;
 *   - two or more without a default: the dialog opens as above.
 */

/** True for the signer's default saved item. */
export const isDefaultItem = (s) => Boolean(s && (s.isDefault ?? s.isDefaut ?? s.IsDefault));

// Saved items may come back as raw base64 without the data URI prefix.
const toDataUri = (v) => {
    if (!v) return '';
    return v.startsWith('data:') ? v : `data:image/png;base64,${v}`;
};

// Preview an image in the signature pad at its current size, centred.
// The pad's load() always draws from the top-left corner, so the image is first
// placed in the middle of a transparent, pad-sized canvas. It is only scaled
// down if it is larger than the pad (e.g. narrow phones); never enlarged.
// Preview only: the value placed/saved is still the original image.
const loadCentered = (signature, sigElem, dataUri) => new Promise((resolve) => {
    const padW = sigElem?.clientWidth || 0;
    const padH = sigElem?.clientHeight || 0;
    if (!padW || !padH) { signature.load(dataUri); resolve(); return; }
    const img = new Image();
    img.onload = () => {
        const scale = Math.min(1, padW / img.width, padH / img.height);
        const w = img.width * scale;
        const h = img.height * scale;
        const canvas = document.createElement('canvas');
        canvas.width = padW;
        canvas.height = padH;
        canvas.getContext('2d').drawImage(img, (padW - w) / 2, (padH - h) / 2, w, h);
        signature.load(canvas.toDataURL('image/png'), padW, padH);
        resolve();
    };
    img.onerror = () => { signature.load(dataUri); resolve(); };
    img.src = dataUri;
});

// The pad only exists on the Draw and Upload tabs, so always look it up safely.
const getPad = () => {
    const el = document.getElementById('signature');
    return { el, pad: el ? getComponent(el, 'signature') : null };
};

const SignaturePad = () => (
    <SignatureComponent
        strokeColor="#03045e"
        maxStrokeWidth={3}
        minStrokeWidth={0.5}
        velocity={0.7}
        id="signature"
        style={{ width: '100%', height: '100%' }}
    />
);


const SignatureDialog = (props) => {
    const kind = props.isStamp ? 'stamp' : 'signature';
    const Kind = props.isStamp ? 'Stamp' : 'Signature';
    const apiBase = `${constants.devApi2BaseUrl}/api/${props.isStamp ? 'SaveStamp' : 'SaveSignature'}`;
    const rawItems = props.isStamp ? props.signersavedstamps : props.signersavedsignatures;
    const savedItems = Array.isArray(rawItems) ? rawItems : [];

    const [view, setView] = useState('loading'); // loading | placing | choose | create
    const [tab, setTab] = useState('draw'); // draw | upload (on the create screen)
    const [placingId, setPlacingId] = useState(null); // a saved item being placed from the list
    const [selectedId, setSelectedId] = useState(null);
    const [localDefaultId, setLocalDefaultId] = useState(null); // shown until the reloaded list confirms it
    const [settingDefaultId, setSettingDefaultId] = useState(null);
    const [toDelete, setToDelete] = useState(null);
    const [deleting, setDeleting] = useState(false);

    const [addEmail, setAddEmail] = useState(true);
    const [addDateStamp, setAddDateStamp] = useState(true);
    const [addTimeStamp, setAddTimeStamp] = useState(true);
    const [loading, setLoading] = useState(false);

    const [openalert, setOpenAlert] = useState(false);
    const [alertseverity, setAlertSeverity] = useState('info');
    const [alertmsg, setAlertMsg] = useState('');

    const [checked, setChecked] = useState(false); // "Save"
    const [signaturetitle, setSignatureTitle] = useState('');
    const [badsignature, setBadSignature] = useState(false);
    const [signatureforsaving, setSignatureForSaving] = useState('');
    const [signatureLoaded, setSignatureLoaded] = useState(false); // an uploaded image is in the pad

    const inputRef = useRef(null);
    // Kinds whose saved list has been loaded at least once while this page is open.
    // Those open instantly from the list we have (refreshed in the background).
    const loadedKinds = useRef({});
    // Names saved while this page is open (lower case, per kind), so the suggested name for the
    // next one never repeats one just saved, even before the saved list has refreshed.
    const savedNames = useRef(new Set());
    // The list of other saved items scrolls in its own box; fades show there is more above or below.
    const listRef = useRef(null);
    const [listEdges, setListEdges] = useState({ above: false, below: false });
    const updateListEdges = () => {
        const el = listRef.current;
        const next = el
            ? { above: el.scrollTop > 2, below: el.scrollTop + el.clientHeight < el.scrollHeight - 2 }
            : { above: false, below: false };
        setListEdges((prev) => (prev.above === next.above && prev.below === next.below ? prev : next));
    };
    useEffect(() => {
        const frame = requestAnimationFrame(updateListEdges);
        window.addEventListener('resize', updateListEdges);
        return () => { cancelAnimationFrame(frame); window.removeEventListener('resize', updateListEdges); };
    });

    const defaultId = localDefaultId ?? savedItems.find(isDefaultItem)?.id ?? null;
    const defaultItem = savedItems.find((s) => s.id === defaultId) || null;

    const showAlert = (msg, severity = 'info', ms = 3000) => {
        setAlertMsg(msg);
        setAlertSeverity(severity);
        setOpenAlert(true);
        setTimeout(() => setOpenAlert(false), ms);
    };

    // Reload this kind's saved items; resolves with the new list (or null on failure).
    const loadSaved = () => {
        const getter = props.isStamp ? props.getSavedStamps : props.getSavedSignatures;
        return Promise.resolve(getter ? getter() : null)
            .then((data) => (Array.isArray(data) ? data : null))
            .catch(() => null);
    };

    const resetEntry = () => {
        setChecked(false);
        setSignatureTitle('');
        setSignatureLoaded(false);
        setSignatureForSaving('');
    };

    // Every time it opens: start on the choose screen. The first time, wait for the saved items
    // (placeholders show meanwhile); after that, open straight away from the list
    // we already have and refresh it in the background.
    useEffect(() => {
        // Closed: back to "loading", so the next one-click open never flashes the old view.
        if (!props.opendialogsignature) { setView('loading'); return undefined; }
        let cancelled = false;
        setTab(props.isStamp ? 'upload' : 'draw');
        setPlacingId(null);
        setLocalDefaultId(null);
        resetEntry();
        props.setSigningPadDisabled?.(true);

        const startFrom = (list) => {
            const def = list.find(isDefaultItem);
            // One-click signing: one saved signature, or a default among several.
            if (props.autoPlace && !props.isStamp) {
                const pick = list.length === 1 ? list[0] : def;
                if (pick) {
                    autoPlace(pick);
                    return;
                }
            }
            // Nothing saved yet: go straight to creating one.
            if (list.length === 0) {
                setSelectedId(null);
                openCreate([]);
                return;
            }
            setSelectedId(def?.id ?? list[0]?.id ?? null);
            setView('choose');
        };

        // The signing page loads the saved signatures up front, so one-click signing
        // can start from that list straight away (it is refreshed in the background).
        const prefetched = props.autoPlace && !props.isStamp && Array.isArray(rawItems) && rawItems.length > 0;
        if (loadedKinds.current[kind] || prefetched) {
            startFrom(savedItems);
            loadSaved();
        } else {
            setView('loading');
            loadSaved().then((data) => {
                if (data) loadedKinds.current[kind] = true;
                if (!cancelled) startFrom(data || savedItems);
            });
        }
        return () => { cancelled = true; };
    }, [props.opendialogsignature, props.isStamp]); // eslint-disable-line react-hooks/exhaustive-deps

    const handleClose = () => {
        resetEntry();
        props.setOpenDialogSignature(false);
    };

    // Suggested name when saving a new one ("Signature 2"), so "Save" can stay on: the next
    // number not already used by a saved one (or one saved moments ago).
    const nextTitle = (list = savedItems) => {
        const used = new Set(list.map((x) => `${kind}:${(x.title || '').trim().toLowerCase()}`));
        savedNames.current.forEach((n) => used.add(n));
        let n = list.length + 1;
        while (used.has(`${kind}:${Kind} ${n}`.toLowerCase())) n += 1;
        return `${Kind} ${n}`;
    };
    const suggestedTitle = nextTitle();

    const goToTab = (next, { keepSave = false } = {}) => {
        const keep = keepSave && checked;
        const title = signaturetitle;
        setTab(next);
        resetEntry();
        if (keep) { setChecked(true); setSignatureTitle(title || suggestedTitle); }
        props.setTempSignature('');
        props.setSigningPadDisabled?.(next !== 'draw');
    };

    // "Create new signature": Draw (or Upload for stamps), with "Save" on.
    // `list` = the saved ones, to suggest the next free name ("Signature 1", "Signature 2", ...).
    const openCreate = (list = savedItems) => {
        setView('create');
        goToTab(props.isStamp ? 'upload' : 'draw');
        setChecked(true);
        setSignatureTitle(nextTitle(list));
    };

    const backToChoose = () => {
        resetEntry();
        props.setTempSignature('');
        props.setSigningPadDisabled?.(true);
        setView('choose');
    };

    // Placed size of an image (same 250px-wide rule as before), for saved items.
    const prepareSize = (dataUri) => new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
            const width = 250;
            const height = width / (img.width / img.height);
            props.setUploadedHeight(height / 2);
            props.setUploadedWidth(width / 2);
            props.setSignatureWidth(width / 2);
            props.setSignatureHeight(height / 2);
            resolve();
        };
        img.onerror = () => resolve();
        img.src = dataUri;
    });

    /**
     * Add the stamps (email, date & time) to the image, put it on the page and close.
     * source: "drawn" | "upload" (as before). save: also store it under the title.
     */
    const placeImage = async (dataUri, source, { save = false } = {}) => {
        if (save && !signaturetitle.trim()) {
            showAlert(`Please give the ${kind} a title to save it`, 'error');
            return;
        }
        const annotate = addTimeStamp || addDateStamp || addEmail;
        props.setHasAnnotations(true);
        setLoading(true);
        try {
            const response = await axios.post(`${constants.devApiBaseUrl}/api/annotate/`, {
                signature: `${dataUri}`,
                email: `${props.signeremail}`,
                signerGuid: `${props.signerguid}`,
                signerEmail: addEmail,
                signTimestamp: addTimeStamp,
                date: addDateStamp,
                annotate: props.isStamp ? false : annotate,
            }, { headers: { 'Content-Type': 'application/json' } });

            if (!response.data?.signature) {
                showAlert(`Could not place the ${kind}. Please try again.`, 'error');
                return;
            }
            props.setTempSignature(response.data.signature);
            if (source === 'drawn') props.setSaveSignature(dataUri);
            props.pdskPlaceSignature(response.data.signature, source, annotate);
            props.setAddSignature(true);

            if (save) {
                // The first one saved becomes the default straight away. Saving can't set the
                // default itself, so reload the list to get its id, then set it.
                const isFirst = savedItems.length === 0;
                const title = signaturetitle.trim();
                savedNames.current.add(`${kind}:${title.toLowerCase()}`);
                // Reload the list after every save, so it (and the next suggested name) is current.
                axios.post(`${apiBase}/Create`, { email: props.signeremail, signature: dataUri, titile: title },
                    { headers: { 'Content-Type': 'application/json' } })
                    .then(() => loadSaved())
                    .then((list) => {
                        if (!isFirst || !list || list.some(isDefaultItem)) return null;
                        const created = list.length === 1 ? list[0] : list.find((s) => s.title === title);
                        return created ? putDefault(created.id).then(() => loadSaved()) : null;
                    })
                    .catch(console.log);
            }

            resetEntry();
            props.setOpenDialogSignature(false);
            if (props.clickedSignatureBox && !props.isStamp) props.setOpenDialogSignBoxes(true);
            return true;
        } catch (err) {
            console.error(`Placing the ${kind} failed:`, err);
            showAlert(`Could not place the ${kind}. Please try again.`, 'error');
            return false;
        } finally {
            setLoading(false);
        }
    };

    const placeSaved = async (item) => {
        if (!item) return false;
        const uri = toDataUri(item.signature);
        props.setTempSignature(uri);
        await prepareSize(uri);
        return placeImage(uri, 'upload');
    };

    // PUT .../SaveSignature/UpdateSignature/{id} or .../SaveStamp/UpdateStamp/{id}
    const putDefault = (id) => {
        const action = props.isStamp ? 'UpdateStamp' : 'UpdateSignature';
        return axios.put(`${apiBase}/${action}/${encodeURIComponent(id)}`, null, { headers: { accept: '*/*' } });
    };

    // One-click signing: place this saved item without asking. If it isn't the
    // default yet (the signer's only saved signature), quietly make it the default.
    // If placing fails, fall back to the normal dialog so the signer can retry.
    const autoPlace = async (item) => {
        setSelectedId(item.id);
        setView('placing');
        if (!isDefaultItem(item)) {
            setLocalDefaultId(item.id);
            putDefault(item.id)
                .then(() => loadSaved())
                .catch((err) => {
                    console.error('Setting the default failed:', err);
                    setLocalDefaultId(null);
                });
        }
        const ok = await placeSaved(item);
        if (!ok) setView('choose');
    };

    // A tap on a saved item in the list places it.
    const placeFromList = async (item) => {
        if (!item || loading || placingId) return;
        setPlacingId(item.id);
        try {
            await placeSaved(item);
        } finally {
            setPlacingId(null);
        }
    };

    const placeDrawn = () => {
        const { pad } = getPad();
        if (!pad || pad.isEmpty?.()) {
            showAlert('Draw your signature in the box first', 'error');
            return;
        }
        placeImage(pad.signatureValue, 'drawn', { save: checked });
    };

    const placeUploaded = () => placeImage(signatureforsaving, 'upload', { save: checked });

    // Star in the list: make this item the default (moves the default).
    const makeDefault = async (item) => {
        if (!item || item.id === defaultId || settingDefaultId) return;
        setSettingDefaultId(item.id);
        try {
            await putDefault(item.id);
            setLocalDefaultId(item.id);
            showAlert(`"${item.title || Kind}" is now your default ${kind}`, 'success');
            const data = await loadSaved();
            if (data && data.some((s) => s.id === item.id && isDefaultItem(s))) setLocalDefaultId(null);
        } catch (err) {
            console.error('Setting the default failed:', err);
            showAlert(`Could not make it your default ${kind}. Please try again.`, 'error');
        } finally {
            setSettingDefaultId(null);
        }
    };

    const confirmDelete = async () => {
        if (!toDelete) return;
        setDeleting(true);
        try {
            await axios.post(`${apiBase}/DeleteSignature`, { id: toDelete.id },
                { headers: { Accept: '*/*', 'Content-Type': 'application/json' } });
            showAlert(`${Kind} deleted`, 'success');
            if (localDefaultId === toDelete.id) setLocalDefaultId(null);
            const data = await loadSaved();
            // That was the last one: go straight to creating a new one.
            if (data && data.length === 0) openCreate([]);
            if (selectedId === toDelete.id) {
                const list = data || [];
                setSelectedId(list.find(isDefaultItem)?.id ?? list[0]?.id ?? null);
            }
        } catch (err) {
            console.error('Deleting failed:', err.response ? err.response.data : err.message);
            showAlert(`Could not delete the ${kind}. Please try again.`, 'error');
        } finally {
            setDeleting(false);
            setToDelete(null);
        }
    };

    // ── Upload ─────────────────────────────────────────────────────────────
    const uploadsignature = async (file) => {
        const { el, pad } = getPad();
        if (!pad) return;

        const compressImage = async (f) => {
            try {
                return await imageCompression(f, { maxSizeMB: 1, maxWidthOrHeight: 500, useWebWorker: true });
            } catch (error) {
                console.error('Error compressing image:', error);
                return f;
            }
        };
        const convertBase64 = (f) => new Promise((resolve, reject) => {
            const fileReader = new FileReader();
            fileReader.readAsDataURL(f);
            fileReader.onload = () => resolve(fileReader.result);
            fileReader.onerror = reject;
        });
        const resizeImage = (base64String) => new Promise((resolve) => {
            const img = new Image();
            img.src = base64String;
            img.onload = () => {
                const canvas = document.createElement('canvas');
                const width = 250;
                const height = width / (img.width / img.height);
                canvas.width = width;
                canvas.height = height;
                props.setUploadedHeight(height / 2);
                props.setUploadedWidth(width / 2);
                props.setSignatureWidth(width / 2);
                props.setSignatureHeight(height / 2);
                canvas.getContext('2d').drawImage(img, 0, 0, width, height);
                resolve(canvas.toDataURL('image/png'));
            };
        });

        const compressedFile = await compressImage(file);
        const base64 = await convertBase64(compressedFile);
        const resizedBase64 = await resizeImage(base64);
        await loadCentered(pad, el, resizedBase64);
        setSignatureForSaving(base64);
        props.setTempSignature(base64);
        setSignatureLoaded(true);
    };

    const handleUploadChange = (e) => {
        const selectedFile = e.target.files?.[0];
        if (!selectedFile) return;
        const image = new Image();
        image.src = URL.createObjectURL(selectedFile);
        image.onload = () => {
            if (image.width < 200 || image.height < 200) {
                setBadSignature(true);
            } else {
                uploadsignature(selectedFile);
            }
            if (inputRef.current) inputRef.current.value = '';
        };
    };

    const clearPad = () => {
        props.setSigningPadDisabled?.(tab !== 'draw');
        const { pad } = getPad();
        if (pad && !pad.disabled && !pad.isReadOnly) pad.clear();
        props.setTempSignature('');
        setSignatureLoaded(false);
        setSignatureForSaving('');
    };

    // ── Pieces ─────────────────────────────────────────────────────────────
    const savedImage = (item, alt) => (
        <Box component="img" src={toDataUri(item.signature)} alt={alt}
            sx={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }} />
    );

    // Email and date/time stamps added to signatures (not stamps).
    const stampOptions = props.isStamp ? null : (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2 }}>
            <Typography component="span" sx={{ fontSize: 12.5, color: '#4b5563', mr: 0.5 }}>Add:</Typography>
            <FormControlLabel
                sx={{ mr: 0, ml: 0, gap: 1, minHeight: 36 }}
                control={<AdminSwitch checked={addEmail} onChange={(e) => setAddEmail(e.target.checked)} />}
                label={<span style={{ fontSize: 12.5 }}>Email</span>}
            />
            <FormControlLabel
                sx={{ mr: 0, ml: 0, gap: 1, minHeight: 36 }}
                control={<AdminSwitch checked={addTimeStamp} onChange={(e) => { setAddTimeStamp(e.target.checked); setAddDateStamp(e.target.checked); }} />}
                label={<span style={{ fontSize: 12.5 }}>Date &amp; time</span>}
            />
        </Box>
    );

    // Replace / Customise choose the pages after the signature, so there's nothing to show yet.
    const placingOn = props.pagesChosenAfter ? null : props.clickedSignatureBox
        ? 'Assigned areas'
        : props.multipage ? 'All pages' : 'Current page';

    const headerIcon = props.isStamp ? <FaStamp /> : <FaPenAlt />;

    // ── Views ──────────────────────────────────────────────────────────────
    // Placeholders in the shape of the "Use default" view while the saved items load.
    const renderLoading = () => (
        <DialogContent
            role="status"
            aria-busy="true"
            sx={{ px: { xs: 2, sm: 3 }, pt: '20px !important', pb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}
        >
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
                <Skeleton variant="text" width={70} sx={{ fontSize: 13 }} />
                <Skeleton variant="rounded" width={96} height={22} sx={{ borderRadius: 999 }} />
            </Box>
            <Box sx={{
                display: 'flex', flexDirection: { xs: 'column-reverse', sm: 'row' }, alignItems: { xs: 'stretch', sm: 'center' }, gap: 2,
                p: 2, border: '1px solid #e5e7eb', borderRadius: '12px', bgcolor: '#fafbfc',
            }}>
                <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                    <Skeleton variant="text" width="55%" sx={{ fontSize: 12 }} />
                    <Skeleton variant="rounded" height={44} sx={{ borderRadius: 999 }} />
                    <Skeleton variant="text" width="40%" sx={{ fontSize: 12 }} />
                </Box>
                <Skeleton variant="rounded" sx={{ width: { xs: '100%', sm: 200 }, height: 112, borderRadius: '10px', flexShrink: 0 }} />
            </Box>
            <Skeleton variant="rounded" height={44} sx={{ borderRadius: 999 }} />
            <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 1, color: '#5b6170' }}>
                <CircularProgress size={14} sx={{ color: BRAND.primary }} />
                <Typography component="span" sx={{ fontSize: 12.5 }}>Loading your saved {kind}s…</Typography>
            </Box>
        </DialogContent>
    );

    // One screen to choose: the default (if any), the other saved items, or create a new one.
    const busy = loading || Boolean(placingId);
    const others = defaultItem ? savedItems.filter((s) => s.id !== defaultId) : savedItems;
    const listScrolls = listEdges.above || listEdges.below;

    const topRow = (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 2, rowGap: 0.5 }}>
            {placingOn && (
                <Typography component="div" sx={{ fontSize: 13, color: '#4b5563', display: 'flex', alignItems: 'center', gap: 1 }}>
                    Placing on <StatusChip tone="info">{placingOn}</StatusChip>
                </Typography>
            )}
            {stampOptions && <Box sx={{ ml: { sm: 'auto' } }}>{stampOptions}</Box>}
        </Box>
    );

    const orLine = (text) => (
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.25, color: '#6D7386', fontSize: 12.5 }}>
            <Box component="span" sx={{ flex: 1, borderTop: '1px solid #e5e7eb' }} />{text}
            <Box component="span" sx={{ flex: 1, borderTop: '1px solid #e5e7eb' }} />
        </Box>
    );

    const previewBox = (item, sx = {}) => (
        <Box sx={{
            width: 150, height: 62, flexShrink: 0, boxSizing: 'border-box', p: 0.75,
            bgcolor: '#fff', border: '1px solid #e5e7eb', borderRadius: '8px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', ...sx,
        }}>
            {savedImage(item, item.title || kind)}
        </Box>
    );

    const binButton = (item, name) => (
        <Tooltip title="Delete">
            <span>
                <IconButton
                    onClick={() => setToDelete(item)}
                    disabled={busy}
                    aria-label={`Delete ${name}`}
                    size="small"
                    sx={{ width: 34, height: 34, borderRadius: '8px', color: '#9aa3b2', '&:hover': { color: '#b42318', bgcolor: '#fdeeec' } }}
                >
                    <LuTrash2 size={16} />
                </IconButton>
            </span>
        </Tooltip>
    );

    // One card per saved item: name, preview, action and bin. The default comes first, outlined,
    // with "Use default"; the others have "Set as default". Tapping the name or preview places it.
    // Phones: the bin sits top right, then the preview and the action run full width.
    const savedCard = (item, isDef) => {
        const name = item.title || `Untitled ${kind}`;
        const place = isDef ? () => placeSaved(item) : () => placeFromList(item);
        return (
            <Box component={isDef ? 'div' : 'li'} key={item.id} sx={{
                position: 'relative', display: 'flex', flexDirection: { xs: 'column', sm: 'row' },
                alignItems: { xs: 'stretch', sm: 'center' }, gap: { xs: 1, sm: 1.5 },
                p: { xs: 1.25, sm: '10px 10px 10px 14px' }, borderRadius: '12px',
                border: isDef ? `1.5px solid ${BRAND.primary}` : '1px solid #e5e7eb',
                bgcolor: isDef ? '#f4f8ff' : '#fff',
                boxShadow: isDef ? '0 4px 14px rgba(39, 87, 170, 0.14)' : 'none',
                transition: 'border-color 0.15s ease, background-color 0.15s ease',
                ...(!isDef && { '&:hover': { borderColor: '#9db7e6', bgcolor: '#f7faff' } }),
            }}>
                <ButtonBase
                    onClick={place}
                    disabled={busy}
                    aria-label={`Place ${name}`}
                    sx={{
                        flex: 1, minWidth: 0, display: 'flex', flexDirection: { xs: 'column', sm: 'row' },
                        alignItems: { xs: 'stretch', sm: 'center' }, gap: { xs: 1, sm: 1.5 }, textAlign: 'left', borderRadius: '8px',
                    }}
                >
                    <Box sx={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 0.5, pr: { xs: 5, sm: 0 } }}>
                        <Typography noWrap title={name} sx={{ maxWidth: '100%', fontSize: 13.5, fontWeight: 500, color: '#111827' }}>{name}</Typography>
                        {isDef && (
                            <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 0.5, fontSize: 10.5, fontWeight: 500, lineHeight: 1.4, color: '#fff', bgcolor: BRAND.primary, borderRadius: '99px', px: 1, py: 0.25 }}>
                                <LuStar size={10} fill="currentColor" aria-hidden />Default
                            </Box>
                        )}
                    </Box>
                    {placingId === item.id
                        ? <Box sx={{ width: { xs: '100%', sm: 200 }, height: { xs: 96, sm: 76 }, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}><CircularProgress size={18} aria-label="Placing" /></Box>
                        : previewBox(item, {
                            width: { xs: '100%', sm: 200 }, height: { xs: 96, sm: 76 },
                            // A faint grey behind the others, so a white signature still shows.
                            bgcolor: isDef ? '#fff' : '#fafbfc', borderColor: isDef ? '#d5e0f3' : '#e5e7eb',
                        })}
                </ButtonBase>
                {isDef ? (
                    <PrimaryButton onClick={place} loading={loading && !placingId} disabled={busy} startIcon={<LuCheck />} aria-label={`Use default ${kind}`} sx={{ flexShrink: 0, minHeight: { xs: 44, sm: 38 }, minWidth: { sm: 140 } }}>
                        Use default
                    </PrimaryButton>
                ) : (
                    <Button
                        onClick={() => makeDefault(item)}
                        disabled={busy || Boolean(settingDefaultId)}
                        aria-label={`Set ${name} as your default ${kind}`}
                        startIcon={settingDefaultId === item.id ? <CircularProgress size={14} /> : <LuStar size={14} />}
                        sx={{ ...PILL_OUTLINE, flexShrink: 0, minHeight: { xs: 40, sm: 36 }, minWidth: { sm: 140 }, whiteSpace: 'nowrap' }}
                    >
                        Set as default
                    </Button>
                )}
                <Box sx={{ position: { xs: 'absolute', sm: 'static' }, top: 6, right: 6, flexShrink: 0 }}>
                    {binButton(item, name)}
                </Box>
            </Box>
        );
    };

    const renderChoose = () => (
        <DialogContent sx={{ px: { xs: 2, sm: 3 }, pt: '18px !important', pb: 3, display: 'flex', flexDirection: 'column', gap: 2 }}>
            {topRow}

            {savedItems.length === 0 ? (
                <Box sx={{ py: 2, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 1, textAlign: 'center' }}>
                    <Box aria-hidden sx={{ width: 52, height: 52, borderRadius: '14px', bgcolor: BRAND.surfaceLight, color: BRAND.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                        {headerIcon}
                    </Box>
                    <Typography sx={{ fontSize: 16, fontWeight: 600, color: '#111827' }}>No saved {kind}s yet</Typography>
                    <Typography sx={{ fontSize: 13, lineHeight: 1.5, color: '#4b5563', maxWidth: 340 }}>
                        {props.isStamp
                            ? 'Upload an image of your stamp. Keep "Save stamp" on and next time it\'s one tap.'
                            : 'Draw or upload one. Keep "Save signature" on and next time it\'s one tap.'}
                    </Typography>
                </Box>
            ) : (
                <>
                    {defaultItem && savedCard(defaultItem, true)}

                    {others.length > 0 && (
                        <>
                            {orLine(`${defaultItem ? `or use another ${kind}` : `Pick a ${kind}`} · ${others.length} saved`)}
                            {/* About 4 cards tall (2½ on phones), then it scrolls, so the default above and
                                "Create new" below stay put. The scrollbar sits in the dialog's side margin,
                                so these cards line up with the default. */}
                            <Box sx={{
                                position: 'relative', mr: { xs: -1.5, sm: -1.75 }, display: 'flex', flexDirection: 'column',
                                // On short laptop screens it shrinks further (to about 2 cards), so Create new stays in view.
                                flexShrink: { xs: 0, sm: 1 }, minHeight: { sm: Math.min(others.length * 106, 190) },
                            }}>
                                <Box aria-hidden sx={{
                                    position: 'absolute', left: 0, right: { xs: 12, sm: 14 }, top: 0, height: 28, zIndex: 1, pointerEvents: 'none',
                                    background: 'linear-gradient(#fff, rgba(255,255,255,0))',
                                    opacity: listEdges.above ? 1 : 0, transition: 'opacity 0.15s ease',
                                }} />
                                <Box component="ul" ref={listRef} onScroll={updateListEdges} aria-label={`Saved ${kind}s`} sx={{
                                    listStyle: 'none', m: 0, p: 0, pr: { xs: 1.5, sm: 1.75 }, display: 'flex', flexDirection: 'column', gap: 1,
                                    flex: '1 1 auto', minHeight: 0, maxHeight: { xs: 300, sm: 378 }, overflowY: 'auto',
                                    scrollbarWidth: 'thin', scrollbarColor: '#c4cad4 transparent',
                                    '&::-webkit-scrollbar': { width: 6 },
                                    '&::-webkit-scrollbar-thumb': { bgcolor: '#c4cad4', borderRadius: 6 },
                                }}>
                                    {others.map((item) => savedCard(item, false))}
                                </Box>
                                <Box aria-hidden sx={{
                                    position: 'absolute', left: 0, right: { xs: 12, sm: 14 }, bottom: 0, height: 28, zIndex: 1, pointerEvents: 'none',
                                    background: 'linear-gradient(rgba(255,255,255,0), #fff)',
                                    opacity: listEdges.below ? 1 : 0, transition: 'opacity 0.15s ease',
                                }} />
                            </Box>
                            <Typography sx={{ mt: -1, fontSize: 12, color: '#6b7280' }}>
                                Tap a {kind} to place it.{listScrolls && ' Scroll for more.'}
                            </Typography>
                        </>
                    )}

                    {orLine('or')}
                </>
            )}

            <Button
                onClick={() => openCreate()}
                disabled={busy}
                startIcon={<LuPlus size={15} />}
                sx={{ ...PILL_OUTLINE, minHeight: 44, alignSelf: 'center', minWidth: { xs: '100%', sm: 260 } }}
            >
                {props.isStamp ? 'Upload a new stamp' : 'Create new signature'}
            </Button>

            <Alerts alertseverity={alertseverity} alertmsg={alertmsg} openalert={openalert} setOpenAlert={setOpenAlert} />
        </DialogContent>
    );

    const renderPadTab = () => (
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1.5 }}>
            <Box sx={{ position: 'relative', height: { xs: 200, sm: 240 }, border: '1.5px dashed #b9c6db', borderRadius: '12px', bgcolor: '#fbfcfe', overflow: 'hidden' }}>
                <SignaturePad />
                {tab === 'upload' && !signatureLoaded && (
                    <Box sx={{ position: 'absolute', inset: 0, bgcolor: '#fbfcfe', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 1, p: 2, textAlign: 'center' }}>
                        <Box aria-hidden sx={{ width: 52, height: 52, borderRadius: '50%', bgcolor: BRAND.surfaceLight, color: BRAND.primary, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                            <FaFileUpload />
                        </Box>
                        <Typography sx={{ fontSize: 14.5, fontWeight: 600, color: '#111827' }}>Upload an image of your {kind}</Typography>
                        <Typography sx={{ fontSize: 12.5, color: '#4b5563' }}>PNG, at least 200 × 200 pixels. A transparent background works best.</Typography>
                        <PrimaryButton onClick={() => inputRef.current?.click()} sx={{ mt: 0.5 }}>Browse from device</PrimaryButton>
                    </Box>
                )}
            </Box>
            {tab === 'draw' && (
                <Typography sx={{ fontSize: 12, color: '#5b6170', mt: -0.5 }}>Sign inside the box with your mouse, finger or pen.</Typography>
            )}
            <input ref={inputRef} type="file" accept="image/png" onChange={handleUploadChange} hidden />

            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1.5, flexWrap: 'wrap' }}>
                <FormControlLabel
                    sx={{ mr: 0 }}
                    control={<Switch checked={checked} onChange={(e) => { setChecked(e.target.checked); if (!e.target.checked) setSignatureTitle(''); else if (!signaturetitle) setSignatureTitle(suggestedTitle); }} />}
                    label={<span style={{ fontSize: 13 }}>Save {kind}</span>}
                />
                {checked && (
                    <TextField
                        size="small"
                        value={signaturetitle}
                        onChange={(e) => setSignatureTitle(e.target.value)}
                        placeholder={`Name this ${kind}`}
                        inputProps={{ 'aria-label': `${Kind} name` }}
                        sx={{ flex: '1 1 220px', '& .MuiInputBase-input': { fontSize: 13 } }}
                    />
                )}
            </Box>
        </Box>
    );

    const renderCreateFooter = () => {
        if (tab === 'draw') {
            return (
                <>
                    {savedItems.length > 0 && <SecondaryButton onClick={backToChoose} disabled={loading}>Back</SecondaryButton>}
                    <Button onClick={clearPad} disabled={loading} startIcon={<FaEraser size={12} />} sx={PILL_OUTLINE}>Clear</Button>
                    <PrimaryButton onClick={placeDrawn} loading={loading} startIcon={<FaMapMarkerAlt />}>Place signature</PrimaryButton>
                </>
            );
        }
        return (
            <>
                {savedItems.length > 0 && <SecondaryButton onClick={backToChoose} disabled={loading}>Back</SecondaryButton>}
                {signatureLoaded && (
                    <>
                        <Button onClick={clearPad} disabled={loading} startIcon={<FaEraser size={12} />} sx={PILL_OUTLINE}>Clear</Button>
                        <PrimaryButton onClick={placeUploaded} loading={loading} startIcon={<FaMapMarkerAlt />}>Place {kind}</PrimaryButton>
                    </>
                )}
            </>
        );
    };

    const renderCreate = () => (
        <>
            {!props.isStamp && (
                <Tabs
                    value={tab}
                    onChange={(e, v) => goToTab(v, { keepSave: true })}
                    aria-label={`New ${kind}`}
                    sx={{ px: { xs: 1, sm: 2 }, minHeight: 44, borderBottom: '1px solid #e5e7eb', '& .MuiTab-root': { textTransform: 'none', fontSize: 13, minHeight: 44 } }}
                >
                    <Tab value="draw" label="Draw" />
                    <Tab value="upload" label="Upload" />
                </Tabs>
            )}

            <DialogContent sx={{ px: { xs: 2, sm: 3 }, py: 2, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {topRow}
                {renderPadTab()}
                <Alerts alertseverity={alertseverity} alertmsg={alertmsg} openalert={openalert} setOpenAlert={setOpenAlert} />
            </DialogContent>

            <DialogActions sx={{ px: 3, py: 1.5, gap: 1, borderTop: '1px solid #e5e7eb', flexWrap: 'wrap', '& > :not(:first-of-type)': { ml: 0 } }}>
                {renderCreateFooter()}
            </DialogActions>
        </>
    );

    // One-click signing: no dialog while deciding or placing; it only appears if the
    // signer has to choose (or placing fails). A thin bar at the top shows progress.
    const silent = !!props.autoPlace && (view === 'loading' || view === 'placing');

    return (
        <>
            {props.opendialogsignature && silent && (
                <Box role="status" aria-label={`Placing your ${kind}`} sx={{ position: 'fixed', top: 0, left: 0, right: 0, zIndex: (t) => t.zIndex.modal + 1 }}>
                    <TopProgress />
                </Box>
            )}
            <Dialog
                open={!!props.opendialogsignature && !silent}
                onClose={loading ? undefined : handleClose}
                fullWidth
                maxWidth="sm"
                aria-labelledby="signature-dialog-title"
            >
                <DialogHeader
                    id="signature-dialog-title"
                    icon={headerIcon}
                    title={view === 'create' ? `New ${kind}` : (props.isStamp ? 'Choose stamp' : 'Choose & customise signature')}
                    onBack={view === 'create' && !loading && savedItems.length > 0 ? backToChoose : undefined}
                    backLabel={`Back to saved ${kind}s`}
                    onClose={loading ? undefined : handleClose}
                />
                {/* Each view fades in, so loading → content doesn't jump. */}
                <Fade in key={view} timeout={220}>
                    <Box sx={{ display: 'flex', flexDirection: 'column', minHeight: 0 }}>
                        {view === 'loading' && renderLoading()}
                        {view === 'choose' && renderChoose()}
                        {view === 'create' && renderCreate()}
                    </Box>
                </Fade>
            </Dialog>

            <SignatureUploadMsgDialog
                signatureWidth={props.uploadedsignaturewidth}
                signatureHeight={props.uploadedsignatureheight}
                badsignature={badsignature}
                setBadSignature={setBadSignature}
            />

            <ConfirmDialog
                open={!!toDelete}
                title={`Delete saved ${kind}`}
                icon={<FaTrashAlt />}
                tone="danger"
                busy={deleting}
                confirmLabel="Delete permanently"
                onConfirm={confirmDelete}
                onCancel={() => setToDelete(null)}
                message={`Delete "${toDelete?.title || `this ${kind}`}"? It won't be offered again. Documents you've already signed with it don't change.`}
            >
                {toDelete && (
                    <Box sx={{ mx: 1, height: 90, p: 1, boxSizing: 'border-box', border: '1px solid #e5e7eb', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {savedImage(toDelete, toDelete.title || kind)}
                    </Box>
                )}
            </ConfirmDialog>
        </>
    );
};

export default SignatureDialog;
