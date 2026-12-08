import * as React from 'react';
import { useId } from 'react';
import { Dialog, DialogContent, Typography } from '@mui/material';
import { LuFiles } from 'react-icons/lu';
import { DialogFooter, DialogHeader, PrimaryButton, SecondaryButton } from '../common/dialogKit';

/**
 * Shown after placing a signature or stamp with "all pages" chosen.
 * - I understand, proceed: copies it to every page (addMultipageAnnotation).
 * - Abort: cancels the whole thing and removes the one just placed (onAbort).
 * Esc and clicking outside do nothing, so one of the two is always chosen.
 */
function MultipageInfoDialog(props) {
    const titleId = useId();
    const isStamp = !!props.stamp;
    const kind = isStamp ? 'stamp' : 'signature';

    const handleProceed = () => {
        props.addMultipageAnnotation();
        props.setOpen(false);
    };

    const handleAbort = () => {
        props.onAbort?.();
        props.setOpen(false);
    };

    return (
        <Dialog open={!!props.open} maxWidth="xs" fullWidth aria-labelledby={titleId}>
            <DialogHeader id={titleId} icon={<LuFiles />} title={isStamp ? 'Stamp all pages' : 'Sign all pages'} />
            <DialogContent dividers sx={{ px: 3, py: 2 }}>
                <Typography component="div" sx={{ fontSize: 13, color: '#374151', lineHeight: 1.55 }}>
                    You have selected multipage {isStamp ? 'stamping' : 'signing'}. Click <b>I understand, proceed</b> to
                    add this {kind} to every page in the same position, or <b>Abort</b> to cancel and remove it.
                </Typography>
            </DialogContent>
            <DialogFooter>
                <SecondaryButton onClick={handleAbort}>Abort</SecondaryButton>
                <PrimaryButton onClick={handleProceed} autoFocus>I understand, proceed</PrimaryButton>
            </DialogFooter>
        </Dialog>
    );
}

export default MultipageInfoDialog;
