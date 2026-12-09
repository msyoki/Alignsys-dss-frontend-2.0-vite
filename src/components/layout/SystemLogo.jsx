import React from 'react';
import { Box } from '@mui/material';
import alignsysBlueLogo from '../../images/ZFBLU.webp';

/**
 * The system logo beside the menu button, shown while the sidebar (which has its own logo) is closed.
 * Smaller on phones; the image is high resolution, so it stays sharp. (This image has more transparent space around the logo than EDMS's copy, so its box is a little taller: 29px / 21px here against 26px / 19px gives the same visible logo, about 22px tall.)
 */
const SystemLogo = () => (
  <Box component="img" src={alignsysBlueLogo} alt="Alignsys DSS" sx={{ height: { xs: 21, sm: 29 }, width: 'auto', display: 'block', flexShrink: 0 }} />
);

export default SystemLogo;
