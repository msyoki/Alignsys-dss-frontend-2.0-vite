import React, { useState, useEffect, useContext } from 'react';
import { FaCheckCircle, FaEnvelopeOpenText, FaEnvelope, FaComment, FaShieldAlt, FaMobileAlt } from 'react-icons/fa';
import '../styles/App.css';
import { useParams, useNavigate } from "react-router-dom";
import axios from 'axios';
import Authcontext from '../context/AuthContext';
import Loading from '../components/loaders/Loading';
import logo from '../images/ZFBLU.webp';
import BrandLogo from '../components/common/BrandLogo';
import DocumentDetailsPanel from '../components/common/DocumentDetailsPanel';
import ConfirmVoid from '../components/dialogs/ConfirmVoidDialog';
import HelpBubble from '../components/assistant/HelpBubble';
import '../styles/SigningLayout.css';
import LoadingDialog from '../components/loaders/LoadingDialog';
import CommentsDialog from '../components/dialogs/CommentsDialog';
import * as constants from '../config/env';
import DocumentLoading from '../components/loaders/DocumentLoading';
import AuthGuestDialog from '../components/auth/AuthenticateGuest';
import HumanizedDate from '../components/common/HumanizedDate';
import PDFViewerSigningLoader from '../components/viewer/PDFViewerSigningLoader';

import { Comment as CommentIcon } from '@mui/icons-material';
import Button from '@mui/material/Button';
import { PILL } from '../components/common/pillButton';
import { PUBLIC_IP_URL } from '../config/links';

function SigningRedirectPage() {
  const { user, authTokens } = useContext(Authcontext);
  const navigate = useNavigate();
  const { fileurl, signerguid } = useParams();

  // State
  const [onepagebtncssclass, setOnePgebtnCssClass] = useState('e-custom-light');
  const [allpagebtncssclass, setAllPgebtnCssClass] = useState('e-custom-light');
  const [avatar, setAvatar] = useState('');
  const [loading, setLoading] = useState(false);
  const [verifysigner, setVerify] = useState(false);
  const [ip, setIp] = useState('');
  const [signed, setSigned] = useState(false);
  const [voided, setVoided] = useState(false);
  const [singlepage, setSinglepage] = useState(false);
  const [multipage, setMultipage] = useState(false);
  const [savedsignature, setSaveSignature] = useState('');
  const [addsignature, setAddSignature] = useState(false);
  const [comments, setComments] = useState([]);
  const [signingpaddidabled, setSigningPadDisabled] = useState(true);
  const [opendialogsignature, setOpenDialogSignature] = useState(false);
  const [isstampuload, setIsStampUpload] = useState(false);
  const [tempUploadedsignature, setTempSignature] = useState('');
  const [authenticateUser, setAuthenticateUser] = useState(false);
  const [opendialogvoid, setOpenDialogVoid] = useState(false);
  const [opendialogotp, setOpenDialogOtp] = useState(false);
  const [opendialogcomments, setOpenDialogComments] = useState(false);
  const [openalert, setOpenAlert] = useState(true);
  const [alertmsg, setAlertMsg] = useState('');
  const [alertseverity, setAlertSeverity] = useState('');
  const [signersavedsignatures, setSignerSavedSignatures] = useState([]);
  const [signersavedstamps, setSignerSavedStamps] = useState([]);
  const [docname, setDocName] = useState('');
  const [text, setText] = useState('');
  const [currentsignerEmail, setCurrentSignerEmail] = useState('');
  const [currentsignerphone, setCurrentSignerPhone] = useState('');
  const [docguid, setDocGuid] = useState('');
  const [selfsign, setSelfSign] = useState('');
  const [signers, setSigners] = useState([]);
  const [doccreated, setDocCreated] = useState('');
  const [docowner, setDocOwner] = useState('');
  const [docoassignmentdescription, setDocAssignmentDescription] = useState('');
  const [companylogo, setCompanyLogo] = useState('');
  const [opendialogloading, setOpenDialogLoading] = useState(false);
  const [openconfirmcompletedialog, setOpenConfirmCompleteDialog] = useState(false);
  const [isOnline, setIsOnline] = useState(window.navigator.onLine);
  const [signaturewidth, setSignatureWidth] = useState('');
  const [signatureheight, setSignatureHeight] = useState('');
  const [uploadedsignaturewidth, setUploadedWidth] = useState('');
  const [uploadedsignatureheight, setUploadedHeight] = useState('');
  const [hasannotations, setHasAnnotations] = useState(false);
  const [pdfInstance, setPdfInstance] = useState(null);
  const [annotationList, setAnnotationList] = useState([]);
  const [sampleURL, setSampleUrl] = useState('');
  const [opendialogauthguest, setOpenDialogAuthGuest] = useState(false);
  const [loadingPercentage, setLoadingPercentage] = useState(0);
  const [placedSignature, setPlacedSignature] = useState('');
  const [signerAnnotations, setSignerAnnotations] = useState([]);
  const [fileLocked, setFileLocked] = useState(true);
  const [clickedSignatureBox, setClickedSignatureBox] = useState(false);

  const handleComments = () => {
    setOpenDialogComments(true);
  };

  // Fetch file as base64
  const getFileURL = async () => {
    try {
      const response = await axios.get(`${constants.devApiBaseUrl}/api/base64/${fileurl}/`, {
        onDownloadProgress: progressEvent => {
          const percentage = (progressEvent.loaded / progressEvent.total) * 100;
          setLoadingPercentage(parseFloat(percentage.toFixed(2)));
        }
      });
      // Split Base64 string into chunks
      let base64Chunks = response.data.base64_uri.match(/.{1,10000}/g);
      let base64Data = base64Chunks ? base64Chunks.join('') : '';
      setSampleUrl(base64Data);
    } catch (error) {
      if (user) {
        navigate('/', { state: { openalert: true, alertmsg: `${docname} signing already complete`, alertseverity: 'success' } });
      } else {
        navigate('/404', { state: { doctitle: `${docname}`, msg: ` signing already complete` } });
      }
      console.error(error.response?.status || error.message);
    }
  };

  // Fetch signer info and document details
  const getSigner = async () => {
    try {
      const { data } = await axios.post(`${constants.devApiBaseUrl}/api/signer/`, { uid: signerguid });
      if (data.docsigningcomplete === 'True') {
        if (user) {
          navigate('/', { state: { openalert: true, alertmsg: `${data.docname} signing already complete`, alertseverity: 'success' } });
        } else {
          navigate('/blocked', { state: { doctitle: `${data.docname}`, msg: ` signing already complete` } });
        }
        return;
      }
      if (data.docvoided === 'True') {
        if (user) {
          navigate('/', { state: { openalert: true, alertmsg: `${data.docname} was voided`, alertseverity: 'success' } });
        } else {
          navigate('/blocked', { state: { doctitle: `${data.docname}`, msg: `Document already voided` } });
        }
        return;
      }
      if (data.phone != null) setOpenDialogOtp(true);
      if (data.authenticate_signer === "True") setAuthenticateUser(true);

      setLoading(false);
      setVerify(data.verify);
      setCurrentSignerEmail(data.email);
      setCurrentSignerPhone(data.phone);
      setDocName(data.docname);
      setDocGuid(data.guid);
      getComments(data.guid);
      setSelfSign(data.selfsign);
      setSigners(data.signers);
      setDocCreated(data.created);
      setDocOwner(data.owner);
      setDocAssignmentDescription(data.assignmentd);
      getCompanyLogo(data.guid);
      getAnnotationsBySignerEmailAndDocument(data.email);

      // Get IP and log
      try {
        // Using ipify - reliable and CORS-friendly
        const ipResponse = await axios.get(PUBLIC_IP_URL);
        setIp(ipResponse.data.ip);
        log(data.docname, data.guid, ipResponse.data.ip, data.email);
      } catch {
        setIp("hidden");
        log(data.docname, data.guid, "hidden", data.email);
      }

    } catch (error) {
      // console.log(error);
    }
  };

  // Fetch company logo
  const getCompanyLogo = async (guid) => {
    try {
      const { data } = await axios.post(`${constants.devApiBaseUrl}/api/logo2/`, { docguid: guid });
      setCompanyLogo(data.logo);
    } catch { }
  };

  // Fetch avatar
  const getAvatar = () => {
    axios.get(`${constants.devApiBaseUrl}/api/avatar/`, {
      headers: { 'Authorization': `Bearer ${authTokens.access} ` }
    })
      .then(response => {
        let url = `${constants.devApiBaseUrl}${response.data['avatar_url']}`;
        setAvatar(url);
      })
      .catch(() => { });
  };

  // Fetch comments
  function getComments(documentguid) {
    axios.post(`${constants.devApiBaseUrl}/api/comments/`, { guid: `${documentguid}` })
      .then((response) => setComments(response.data))
      .catch(() => { });
  }

  // Fetch saved signatures / stamps. Each resolves with the list (or null), so the
  // signature dialog can wait for it before offering the default one.
  const getSavedSignatures = () => axios
    .post(`${constants.devApiBaseUrl}/api/savedsignatures/`, { email: currentsignerEmail })
    .then((response) => {
      setSignerSavedSignatures(response.data);
      return response.data;
    })
    .catch((error) => {
      console.error("Error fetching saved signatures:", error);
      return null;
    });

  const getSavedStamps = () => axios
    .post(`${constants.devApi2BaseUrl}/api/SaveStamp/Receive?Email=${currentsignerEmail}`)
    .then((response) => {
      setSignerSavedStamps(response.data);
      return response.data;
    })
    .catch(() => null);

  // Fetch annotations by signer email and document
  const getAnnotationsBySignerEmailAndDocument = async (email) => {
    try {
      const documentId = fileurl?.split("_")?.[1]?.split(".")?.[0];

      if (!documentId || !email) return;

      const { data } = await axios.post(
        `${constants.devApiBaseUrl}/api/annotations-by-email-and-document/`,
        {
          email,
          documentId,
        }
      );
      console.log("Fetched signer annotations:", data);

      setSignerAnnotations(data);
    } catch (error) {
      console.error("Failed to fetch signer annotations:", error);
    }
  };

  // Add comment
  const addComment = (comment, signer) => {
    if (comment) {
      axios.post(`${constants.devApiBaseUrl}/api/new/comments/`, {
        signer: `${signer}`,
        comment: `${comment}`
      })
        .then(() => {
          getComments(docguid);
          setText('');
          document.getElementById('textarea').value = '';
        })
        .catch(() => { });
    } else {
      setOpenAlert(true);
      setAlertMsg('comment text is required');
      setAlertSeverity('success');
      setTimeout(() => setOpenAlert(false), 3000);
    }
  };

  // Logging
  async function log(doc_name, guid, ip, email) {
    axios.post(`${constants.devApiBaseUrl}/api/new/log/`, {
      activity: "preview",
      description: `previewed ${doc_name}`,
      guid: `${guid}`,
      ip: ip,
      user: email
    }).catch(() => { });
  }

  // Signature box logic
  const SignSignatureBoxes = () => {
    // 1. Collect the unique pages that have annotations
    const pagesWithAnnotations = new Set(
      signerAnnotations.map((annotation) => annotation.page_number)
    );

    // 2. Decide if signatures are across multiple pages or just one
    if (pagesWithAnnotations.size > 1) {

      setSinglepage(false);  // only one page → single-page mode OFF
      setMultipage(true);    // multi-page mode ON
    } else {
      setSinglepage(true);   // multiple pages → single-page mode ON
      setMultipage(false);   // multi-page mode OFF
    }

    // 3. Reset signing pad & signature add mode
    setSigningPadDisabled(true);
    setAddSignature(false);

    // 4. Style buttons (probably toggle UI buttons for one-page vs all-page signing)
    setOnePgebtnCssClass('e-custom-primary');
    setAllPgebtnCssClass('e-custom-light');

    // 5. Clear any temp stored signature, then open the signature dialog
    //    (it loads the saved signatures and stamps itself and starts with a fresh pad).
    setTempSignature('');
    setOpenDialogSignature(true);
  };


  // Check signing status
  const checkSigning = () => {
    setOpenDialogLoading(false);
    if (voided) {
      if (user) {
        navigate('/', { state: { openalert: true, alertmsg: ` ${docname} voided successfully`, alertseverity: 'success' } });
      } else {
        navigate('/declined', { state: { doctitle: docname } });
      }
    } else if (signed) {
      if (user) {
        navigate('/', { state: { openalert: true, alertmsg: ` ${docname} signed successfully`, alertseverity: 'success' } });
      } else {
        navigate('/complete', { state: { doctitle: docname } });
      }
    }
  };

  // Void document
  const voidDocument = () => {
    const pdfViewer = document.getElementById('previewer2').ej2_instances[0];
    pdfViewer.serverActionSettings.download = "SaveDocument2";
    pdfViewer.download();
    pdfViewer.serverActionSettings.download = "Download";
    setVoided(true);
  };

  // Sign all pages
  // (The signature dialog loads the saved signatures/stamps when it opens.)
  const signAllpages = () => {
    setMultipage(true);
    setSinglepage(false);
    setSigningPadDisabled(true);
    setAddSignature(false);
    setAllPgebtnCssClass('e-custom-primary');
    setOnePgebtnCssClass('e-custom-light');
    setTempSignature('');
    setOpenDialogSignature(true);
  };

  // Sign one page
  const signonePage = () => {
    setSinglepage(true);
    setMultipage(false);
    setSigningPadDisabled(true);
    setAddSignature(false);
    setOnePgebtnCssClass('e-custom-primary');
    setAllPgebtnCssClass('e-custom-light');
    setTempSignature('');
    setOpenDialogSignature(true);
  };

  // New signature
  const newSignature = () => setTempSignature('');

  // Effects
  useEffect(() => {
    getFileURL();
    getSigner();
    if (user) getAvatar();
    // eslint-disable-next-line
  }, []);

  // Logo style
  const logostyle = {
    width: '45%',
    backgroundColor: 'white'
  };

  return (
    <>
      {loading ? (
        <Loading />
      ) : (
        <>
          <AuthGuestDialog
            setOpenDialogAuthGuest={setOpenDialogAuthGuest}
            opendialogauthguest={opendialogauthguest}
            signersEmail={currentsignerEmail}
            setLocked={setFileLocked}
            locked={fileLocked}
            placedSignature={placedSignature}
            selfSign={false}
          />
          <ConfirmVoid
            voidDocument={voidDocument}
            setOpenDialogVoid={setOpenDialogVoid}
            setOpenDialogLoading={setOpenDialogLoading}
            opendialogvoid={opendialogvoid}
            docname={docname}
            signerguid={signerguid}
            fileurl={fileurl}
            user={user}
            ip={ip}
          />
          <CommentsDialog
            docoassignmentdescription={docoassignmentdescription}
            setText={setText}
            text={text}
            addComment={addComment}
            signerguid={signerguid}
            comments={comments}
            opendialogcomments={opendialogcomments}
            setOpenDialogComments={setOpenDialogComments}
          />
          <LoadingDialog opendialogloading={opendialogloading} />
          <HelpBubble content='' base64={sampleURL} filename={docname} />
          <div className="row bg-white signing-layout">
            <div className="col-lg-9 col-md-12 col-sm-12 order-lg-1 order-sm-1 bg-white signing-viewer-col">
              {sampleURL ? (
                <PDFViewerSigningLoader
                  onOtpVerified={(at) => setSigners((prev) => prev.map((s) => (
                    s.uid === signerguid ? { ...s, otp_verified: true, otp_verified_at: at } : s
                  )))}
                  getSavedSignatures={getSavedSignatures}
                  getSavedStamps={getSavedStamps}
                  document={sampleURL}
                  setOpenDialogAuthGuest={setOpenDialogAuthGuest}
                  authenticateUser={authenticateUser}
                  setFileLocked={setFileLocked}
                  setPlacedSignature={setPlacedSignature}
                  currentsignerphone={currentsignerphone}
                  pdfInstance={pdfInstance}
                  setPdfInstance={setPdfInstance}
                  opendialogsignature={opendialogsignature}
                  user={user}
                  savedsignature={savedsignature}
                  setSaveSignature={setSaveSignature}
                  setSignerSavedStamps={setSignerSavedStamps}
                  setAddSignature={setAddSignature}
                  tempUploadedsignature={tempUploadedsignature}
                  setTempSignature={setTempSignature}
                  signersavedsignatures={signersavedsignatures}
                  signersavedstamps={signersavedstamps}
                  currentsignerEmail={currentsignerEmail}
                  pagetype="redirectsign"
                  isstampuload={isstampuload}
                  signingpaddidabled={signingpaddidabled}
                  setSigningPadDisabled={setSigningPadDisabled}
                  signerguid={signerguid}
                  setSignatureHeight={setSignatureHeight}
                  setSignatureWidth={setSignatureWidth}
                  uploadedsignatureheight={uploadedsignatureheight}
                  uploadedsignaturewidth={uploadedsignaturewidth}
                  setUploadedHeight={setUploadedHeight}
                  setUploadedWidth={setUploadedWidth}
                  setHasAnnotations={setHasAnnotations}
                  instance={pdfInstance}
                  hasannotations={hasannotations}
                  width={signaturewidth}
                  height={signatureheight}
                  allpagebtncssclass={allpagebtncssclass}
                  onepagebtncssclass={onepagebtncssclass}
                  newSignature={newSignature}
                  signonePage={signonePage}
                  signAllpages={signAllpages}
                  annotationList={annotationList}
                  setAnnotationList={setAnnotationList}
                  setSinglepage={setSinglepage}
                  setMultipage={setMultipage}
                  setAllPgebtnCssClass={setAllPgebtnCssClass}
                  setOnePgebtnCssClass={setOnePgebtnCssClass}
                  opendialogloading={opendialogloading}
                  setOpenDialogLoading={setOpenDialogLoading}
                  openconfirmcompletedialog={openconfirmcompletedialog}
                  setOpenConfirmCompleteDialog={setOpenConfirmCompleteDialog}
                  fileurl={fileurl}
                  ip={ip}
                  checkSigning={checkSigning}
                  setOpenDialogSignature={setOpenDialogSignature}
                  docname={docname}
                  setOpenDialogVoid={setOpenDialogVoid}
                  guid={docguid}
                  multipage={multipage}
                  sampleURL={sampleURL}
                  alertseverity={alertseverity}
                  alertmsg={alertmsg}
                  openalert={openalert}
                  setAlertMsg={setAlertMsg}
                  setAlertSeverity={setAlertSeverity}
                  setOpenAlert={setOpenAlert}
                  setOpenDialogOtp={setOpenDialogOtp}
                  opendialogotp={opendialogotp}
                  signerAnnotations={signerAnnotations}
                  clickedSignatureBox={clickedSignatureBox}
                  setClickedSignatureBox={setClickedSignatureBox}
                  SignSignatureBoxes={SignSignatureBoxes}
                />
              ) : (
                <div className="bg-white" style={{ height: '100vh' }}>
                  <DocumentLoading
                    filename={docname}
                    percent={loadingPercentage}
                    logo={logo}
                    companylogo={companylogo}
                    logostyle={logostyle}
                  />
                </div>
              )}
            </div>
            <div className="bg-white col-lg-3 col-md-12 col-sm-12 shadow-lg order-lg-2 order-sm-2 d-flex flex-column signing-details p-0">
              {/* Document details: same panel as the dashboard preview */}
              <DocumentDetailsPanel
                topLogo={(
                  <BrandLogo
                    src={companylogo}
                    fallback={logo}
                    alt="Organization logo"
                    className="logo"
                    style={{ width: "auto", maxWidth: "80%", maxHeight: "48px", objectFit: "contain" }}
                  />
                )}
                title={docname}
                owner={docowner}
                created={doccreated}
                signers={signers}
                instructions={docoassignmentdescription}
                commentsCount={comments.length}
                onComments={handleComments}
              />
            </div>
          </div>
        </>
      )}
    </>
  );
}

export default SigningRedirectPage;