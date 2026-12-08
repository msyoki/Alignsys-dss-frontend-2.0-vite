import React, { useEffect, useState, useContext, useCallback } from 'react';
import { FaEnvelopeOpen, FaDownload, FaHome, FaCheckCircle } from 'react-icons/fa';
import { Button, Typography, Box, Paper, Alert, AlertTitle } from '@mui/material';
import { useNavigate, useLocation } from 'react-router-dom';
import axios from 'axios';
import AuthContext from '../context/Authcontext';

import AddSignersDialog from '../components/dialogs/AddSignersDialog';
import { readDraftFor } from '../utils/addSignersDraft';
import DocumentPreviewDialog from '../components/dialogs/DocumentPreviewDialog';
import Loading from '../components/loaders/Loading';
import PDFViewerPreviewLoader from '../components/preview/PDFViewerPreviewLoader';

import logo from '../images/ZFBLU.webp';
import * as constants from '../config/env';
import { downloadDocument } from '../api/documentFiles';
import { PILL } from '../components/common/pillButton';
import { ALIGNSYS_WEBSITE } from '../config/links';

/* ---------------- PILL BUTTON STYLE ---------------- */
const pillBtn = {
  ...PILL,
  display: 'inline-flex',
  alignItems: 'center',
};

/* icon consistency */
const iconStyle = { fontSize: '13px', flexShrink: 0 };

/* Defined outside the component so it isn't recreated/remounted on every render */
const ActionButton = ({ children, ...props }) => (
  <Button sx={pillBtn} {...props}>
    {children}
  </Button>
);

/* "prefix_guid.ext" -> "guid" */
const getFileGuid = (filename = '') => {
  const base = filename.substring(0, filename.lastIndexOf('.')) || filename;
  return base.split('_')[1];
};

function SelfSignOtherAction() {
  const { authTokens } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();

  const { docguid, doctitle, fileurl, voided = false } = location.state || {};

  const [loading, setLoading] = useState(false);
  const [workflows, setWorkflows] = useState([]);
  const [organizationWorkflows, setOrganizationWorkflows] = useState([]);
  const [opendialogaddsigners, setOpenDialogAddSigners] = useState(false);

  // After a reload of this tab, reopen "Send for signing" where it was (see addSignersDraft).
  useEffect(() => {
    if (readDraftFor(docguid)?.origin === 'selfsign') setOpenDialogAddSigners(true);
  }, [docguid]);
  const [openpreviewerdialog, setOpenPreviewerDialog] = useState(false);

  const pdfPath = `${docguid}.pdf`;
  const download = () =>
    downloadDocument(docguid, { token: authTokens?.access, title: doctitle })
      .catch((err) => console.error('Download failed', err));

  const handleSendSuccess = () => {
    if (location.pathname === '/selfsign/otheractions') {
      navigate('/', {
        state: {
          openalert: true,
          alertmsg: 'Document sent for signing successfully',
          alertseverity: 'success',
        },
      });
    }
  };

  const home = () => {
    navigate('/', {
      state: {
        openalert: true,
        alertmsg: voided ? 'Document voided successfully' : 'Document signed successfully',
        alertseverity: 'success',
      },
    });
  };

  const getWorkflows = useCallback(async () => {
    const headers = { Authorization: `Bearer ${authTokens.access}` };
    try {
      const [w, ow] = await Promise.all([
        axios.get(`${constants.devApiBaseUrl}/api/workflows/`, { headers }),
        axios.get(`${constants.devApiBaseUrl}/api/organization/workflows/`, { headers }),
      ]);
      setWorkflows(w.data);
      setOrganizationWorkflows(ow.data);
    } catch (err) {
      console.error(err);
    }
  }, [authTokens.access]);

  useEffect(() => {
    getWorkflows();

    if (!voided && fileurl) {
      axios
        .post(
          `${constants.devApiBaseUrl}/api/selfsign/closesigning/`,
          { fileGuid: getFileGuid(fileurl) },
          { headers: { Authorization: `Bearer ${authTokens.access}` } }
        )
        .catch(() => {});
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading) return <Loading />;

  return (
    <>
      <AddSignersDialog
        getWorkflows={getWorkflows}
        workflows={workflows}
        setOrganizationWorkflows={setOrganizationWorkflows}
        organizationWorkflows={organizationWorkflows}
        opendialogaddsigners={opendialogaddsigners}
        setOpenDialogAddSigners={setOpenDialogAddSigners}
        file={docguid}
        loading={loading}
        setLoading={setLoading}
        docTitle={doctitle}
        onSuccess={handleSendSuccess}
      />

      <DocumentPreviewDialog
        openpreviewerdialog={openpreviewerdialog}
        setOpenPreviewerDialog={setOpenPreviewerDialog}
        filepreviewurl={pdfPath}
      />

      {/* ---------------- MAIN UI ----------------
          Stays mounted while the Add signers dialog is open, so the document shows behind it.
          Exactly one screen tall and full width, so no background shows around the
          content. Phones/tablets (panels stacked) scroll inside it: body has
          overflow: hidden app-wide. */}
        <Box sx={{ height: '100dvh', overflowY: { xs: 'auto', md: 'hidden' }, overflowX: 'hidden', bgcolor: '#fff' }}>
          <Box
            sx={{
              display: 'flex',
              flexDirection: { xs: 'column', md: 'row' },
              width: '100%',
              height: { md: '100%' },
              minHeight: { xs: '100%' },
            }}
          >
            {/* LEFT PANEL - VIEWER */}
            <Paper
              elevation={3}
              square
              sx={{
                flex: { md: 1 },
                minWidth: 0,
                // The viewer fills this panel exactly (fill): full height beside the
                // actions on desktop, a fixed share of the screen when stacked.
                display: 'flex',
                flexDirection: 'column',
                height: { xs: '75dvh', md: 'auto' },
                minHeight: 0,
                overflow: 'hidden',
              }}
            >
              <PDFViewerPreviewLoader height="100%" document={pdfPath} fill />
            </Paper>

            {/* RIGHT PANEL - BUTTONS */}
            <Paper
              elevation={3}
              square
              sx={{
                width: { md: '25%' },
                minWidth: { md: 300 },
                flexShrink: 0,
                display: 'flex',
                flexDirection: 'column',
                p: 3,
                textAlign: 'center',
                overflowY: 'auto',
              }}
            >
              {/* Logo */}
              <Box sx={{ mb: 2 }}>
                <a href={ALIGNSYS_WEBSITE} target="_blank" rel="noopener noreferrer">
                  <Box
                    component="img"
                    src={logo}
                    alt="Alignsys"
                    // Same size as the dashboard / signing-page Alignsys logo.
                    sx={{ height: 32, width: 'auto', maxWidth: 140, objectFit: 'contain', display: 'inline-block' }}
                  />
                </a>
              </Box>

              <Typography variant="subtitle1" fontWeight={600} color="primary">
                Document Title
              </Typography>

              <Typography variant="body2" sx={{ mt: 1, wordBreak: 'break-word' }}>
                {doctitle}
              </Typography>

              {voided ? (
                <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
                  Document voided successfully.
                </Typography>
              ) : (
                <Alert
                  severity="success"
                  icon={<FaCheckCircle style={{ fontSize: '18px' }} />}
                  sx={{
                    mt: 2,
                    borderRadius: '12px',
                    alignItems: 'center',
                    textAlign: 'left',
                  }}
                >
                  <AlertTitle sx={{ mb: 0.25, fontSize: '14px', fontWeight: 600 }}>
                    Signed successfully
                  </AlertTitle>
                  <Typography variant="body2" sx={{ fontSize: '13px' }}>
                    You've self-signed this document. Download it or send it to others to sign.
                  </Typography>
                </Alert>
              )}

              <Box sx={{ mt: 3, display: 'flex', flexDirection: 'column', gap: 1.25 }}>
                {voided ? (
                  <ActionButton
                    variant="contained"
                    color="primary"
                    onClick={download}
                    startIcon={<FaEnvelopeOpen style={iconStyle} />}
                  >
                    Download Voided Document
                  </ActionButton>
                ) : (
                  <>
                    <ActionButton
                      variant="contained"
                      color="primary"
                      onClick={() => setOpenDialogAddSigners(true)}
                      startIcon={<FaEnvelopeOpen style={iconStyle} />}
                    >
                      Send to Others to Sign
                    </ActionButton>

                    <ActionButton
                      variant="contained"
                      color="success"
                      onClick={download}
                      startIcon={<FaDownload style={iconStyle} />}
                    >
                      Download Signed Document
                    </ActionButton>
                  </>
                )}

                <ActionButton
                  variant="outlined"
                  color="warning"
                  onClick={home}
                  startIcon={<FaHome style={iconStyle} />}
                >
                  Go Back Home
                </ActionButton>
              </Box>
            </Paper>
          </Box>
        </Box>
    </>
  );
}

export default SelfSignOtherAction;