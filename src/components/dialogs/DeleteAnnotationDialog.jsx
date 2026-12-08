import * as React from 'react';
import { useEffect, useState } from 'react';
import { Box, Typography } from '@mui/material';
import { LuTrash2 } from 'react-icons/lu';
import { ConfirmDialog } from '../common/dialogKit';

// What the annotation is, for the title and message.
const kindOf = (annotation) => {
    if (!annotation) return 'annotation';
    if (annotation.type === 'text') return 'text';
    if (annotation.type === 'image') return annotation.isSignature === false ? 'stamp' : 'signature';
    return 'annotation';
};

// Where it is: "Page 3 of 10 · bottom right" (position from the item's centre on its page).
const locationOf = (annotation, numPages) => {
    if (!annotation?.pageNumber) return '';
    const page = `Page ${annotation.pageNumber}${numPages ? ` of ${numPages}` : ''}`;
    const pw = annotation.pageWidth;
    const ph = annotation.pageHeight;
    if (!pw || !ph) return page;
    const cx = ((annotation.x || 0) + (annotation.width || 0) / 2) / pw;
    const cy = ((annotation.y || 0) + (annotation.height || 0) / 2) / ph;
    const v = cy < 1 / 3 ? 'top' : cy < 2 / 3 ? 'middle' : 'bottom';
    const h = cx < 1 / 3 ? 'left' : cx < 2 / 3 ? 'centre' : 'right';
    const spot = v === 'middle' && h === 'centre' ? 'centre' : v === 'middle' ? `middle ${h}` : h === 'centre' ? v : `${v} ${h}`;
    return `${page} · ${spot}`;
};

/**
 * Confirms removing a signature, stamp or text from the page (signing viewer).
 * Same props as before; styled like the app's other confirmation dialogs.
 */
function DeleteAnnotationDialog(props) {
    const [annotation, setAnnotation] = useState(null);

    const handleClose = () => {
        props.setDeleteAnnotationDialog(false);
    };

    const handleCloseAgree = () => {
        props.deleteAnnotation(props.selectedAnnotationId);
        props.setDeleteAnnotationDialog(false);
    };

    // Looked up when the dialog opens (and kept while it closes, so it doesn't flicker).
    useEffect(() => {
        if (props.deleteAnnotationDialog && props.selectedAnnotationId && props.findAnnotationById) {
            const foundAnnotation = props.findAnnotationById(props.selectedAnnotationId);
            setAnnotation(foundAnnotation || null);
        }
    }, [props.deleteAnnotationDialog, props.selectedAnnotationId, props.findAnnotationById]);

    const kind = kindOf(annotation);
    const location = locationOf(annotation, props.numPages);
    const Kind = kind.charAt(0).toUpperCase() + kind.slice(1);

    return (
        <ConfirmDialog
            open={!!props.deleteAnnotationDialog}
            icon={<LuTrash2 />}
            title={`Delete ${kind}`}
            message={`Are you sure you want to delete this ${kind} from the document?`}
            confirmLabel="Delete"
            tone="danger"
            onConfirm={handleCloseAgree}
            onCancel={handleClose}
        >
            {location && (
                <Typography sx={{ mx: 1, mb: 1, fontSize: 12.5, color: '#4b5563' }}>
                    <Box component="span" sx={{ color: '#6D7386' }}>Location: </Box>{location}
                </Typography>
            )}
            {annotation?.src ? (
                <Box sx={{ mx: 1, p: 1.5, border: '1px solid #e5e7eb', borderRadius: 2, bgcolor: '#f9fafb', display: 'flex', justifyContent: 'center' }}>
                    <Box component="img" src={annotation.src} alt={`${Kind} preview`} sx={{ maxWidth: '100%', maxHeight: 110, objectFit: 'contain' }} />
                </Box>
            ) : annotation?.type === 'text' ? (
                <Box sx={{ mx: 1, px: 1.5, py: 1, border: '1px solid #e5e7eb', borderRadius: 2, bgcolor: '#f9fafb' }}>
                    <Typography sx={{ fontSize: 13, color: '#374151', wordBreak: 'break-word' }}>
                        “{annotation.content}”
                    </Typography>
                </Box>
            ) : null}
        </ConfirmDialog>
    );
}

export default DeleteAnnotationDialog;
