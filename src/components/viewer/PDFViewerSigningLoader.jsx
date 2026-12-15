import React, { useEffect, useRef, useState } from "react";
import PropTypes from "prop-types";
import SignatureDialog, { isDefaultItem } from "../dialogs/SignatureDialog";
import { CircularProgress, Tooltip } from '@mui/material';
import Button from '@mui/material/Button';
import { FaSignature, FaStamp, FaPenNib, FaBan, FaTimes, FaSlidersH } from 'react-icons/fa';
import { LuImages, LuMousePointerClick, LuReplace, LuX } from "react-icons/lu";
import { useNavigate } from "react-router-dom";
import ConfirmCompleteDialog from "../dialogs/ConfirmCompleteDialog";
import SigningOptionDialog from "../dialogs/SigningOptionDialog";
import OtpDialog from "../dialogs/OtpDialog";
import { PILL } from '../common/pillButton';
import { TiArrowBack } from "react-icons/ti";


// Custom compoenent imports

import '../../config/pdfWorker';
import 'react-pdf/dist/Page/AnnotationLayer.css';

import '../../styles/CustomViewer.css';
import LoadingDialog from "../loaders/LoadingDialog";
import PDFViewerSigning from "./PDFViewerSigning";
// Custom compoenent end


function PDFViewerSigningLoader(props) {
    const navigate = useNavigate();
    // const containerRef = useRef(null);
    const [textAnnotation, setTextAnnotations] = useState([])
    const [signedAt, setSignedAt] = useState(null) // when Finish was clicked
    const [isStamp, setIsStamp] = useState(false)
    const [pickerMode, setPickerMode] = useState('auto') // auto: one-click signing | choose: always show the dialog
    const [openSignatureOptions, setOpenSignatureOptions] = React.useState(false);
    const [hasSignature, setSignatureExists] = useState(false)

    // custom viewer constants start 
    const [numPages, setNumPages] = useState(0);
    const [annotations, setAnnotations] = useState([]);
    const [selectedTool, setSelectedTool] = useState(null);
    const [customImage, setCustomImage] = useState(null);
    const [loading, setLoading] = useState(true); // New state for document loading
    const [pagesLoaded, setPagesLoaded] = useState(0); // Track loaded pages
    const [signatureHasAnnotations, setSignatureHasAnnotations] = useState(false)
    const [annotatingDocument, setAnnotatingDocument] = useState(false)
    const [clickedPlaceAgain, setClickedPlaceAgain] = useState(false)
    const [landscape, setLandscape] = useState(false)
    const [isRotated, setIsRotated] = useState(false);
    const [pendingMultipage, setPendingMultipage] = useState(false);
    // Replace / Customise signature: the signature is chosen first, then the pages.
    const [chooseFirst, setChooseFirst] = useState(false);
    const [pendingImage, setPendingImage] = useState(null); // the chosen signature, held until the pages are picked
    const [loadingPercentage, setLoadingPercentage] = useState(0);
    const [windowWidth, setWindowWidth] = useState(window.innerWidth);
    const [openDialogSignBoxes, setOpenDialogSignBoxes] = useState(false)
    const [pageDimensions, setPageDimensions] = useState({})


    // Add window resize listener
    useEffect(() => {
        const handleResize = () => {
            setWindowWidth(window.innerWidth);
        };

        window.addEventListener('resize', handleResize);
        return () => window.removeEventListener('resize', handleResize);
    }, []);


    const updateAnnotations = (updatedAnnotations) => {
        viewAnnotations()
        setAnnotations(updatedAnnotations);
        // saveAnnotations(updatedAnnotations);
        // logAnnotations(updatedAnnotations);
    };

    const viewAnnotations = () => {

        const imageAnnotations = [];
        const textAnnotations = [];

        const hexToRgb = (hex) => {
            // Remove the '#' if it exists
            hex = hex.replace(/^#/, "");

            // Convert shorthand hex (e.g., #abc) to full format (e.g., #aabbcc)
            if (hex.length === 3) {
                hex = hex.split("").map(char => char + char).join("");
            }

            // Convert hex to RGB
            const bigint = parseInt(hex, 16);
            const r = (bigint >> 16) & 255;  // Extract red component
            const g = (bigint >> 8) & 255;   // Extract green component
            const b = bigint & 255;          // Extract blue component

            return { r, g, b, transparent: false };
        };

        annotations.map(annotation => {
            // Adjust structure for text or image types

            if (annotation.type === 'text') {
                let fontColor = hexToRgb(annotation.color);
                if (annotation.content !== "Double click to edit text") {


                    let formattedAnnotation = {
                        id: `${annotation.id}`,
                        type: annotation.type,
                        text: {
                            // the text as shown on screen, with its line breaks
                            value: annotation.printText ?? annotation.content,
                            format: "plain"
                        },
                        pageIndex: annotation.pageNumber - 1,
                        pageWidth: annotation.pageWidth,
                        pageHeight: annotation.pageHeight,
                        font: "Helvetica",
                        fontColor: fontColor,
                        fontSize: annotation.fontSize || 10,

                        boundingBox: {
                            left: annotation.x,
                            top: annotation.y,
                            width: 0,
                            height: 0,
                        },
                        opacity: 1,
                        isBold: !!annotation.bold,
                        isItalic: false,
                        horizontalAlign: "left",
                        verticalAlign: "top",
                        callout: null,
                        borderStyle: null,
                        borderWidth: null,
                        borderColor: null,
                        isFitting: true,
                        lineHeightFactor: null
                    };
                    textAnnotations.push(formattedAnnotation);
                }
            } else if (annotation.type === 'image') {
                // console.log(`PgWidth: ${annotation.pageWidth}`)
                // console.log(`PgHeight: ${annotation.pageHeight}`)
                let formattedAnnotation = {
                    id: `${annotation.id}`,
                    type: annotation.type,
                    description: annotation.isSignature ? "Signature" : "Stamp",
                    isSignature: annotation.isSignature,
                    locked: false,
                    contentType: 'image/png',
                    signature: annotation.src,
                    pageIndex: annotation.pageNumber - 1,
                    pageWidth: annotation.pageWidth,
                    pageHeight: annotation.pageHeight,
                    boundingBox: {
                        left: annotation.x,
                        top: annotation.y,
                        width: annotation.width,
                        height: annotation.height,
                    },

                };
                imageAnnotations.push(formattedAnnotation);

            }
        });

        const checkSignatureExists = () => {
            const signatureExists = annotations.some(annotation => annotation.isSignature === true);
            setSignatureExists(signatureExists);
        };

        checkSignatureExists()


        setTextAnnotations(textAnnotations)
        props.setAnnotationList(imageAnnotations)
        // console.log('Image Annotations:', imageAnnotations);
        // console.log('Text Annotations:', textAnnotations);
    };

    // Saved signatures are loaded up front, so the toolbar knows whether to offer
    // "Sign with default signature" and "Customize signature" (the signature dialog
    // refreshes them again when it opens). The Sign buttons wait for this check, so
    // their label doesn't change under the signer; after 8 s they show regardless.
    const [signaturesCheckedFor, setSignaturesCheckedFor] = useState(null);
    useEffect(() => {
        const email = props.currentsignerEmail;
        if (!email) return undefined;
        let done = false;
        const finish = () => { if (!done) { done = true; setSignaturesCheckedFor(email); } };
        const timer = setTimeout(finish, 8000);
        Promise.resolve(props.getSavedSignatures?.()).catch(() => null).finally(() => { clearTimeout(timer); finish(); });
        return () => clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [props.currentsignerEmail]);
    const savedSignaturesChecked = !props.currentsignerEmail || signaturesCheckedFor === props.currentsignerEmail;
    const savedSignatureCount = Array.isArray(props.signersavedsignatures) ? props.signersavedsignatures.length : 0;
    // "Sign with default signature" only when one of the saved signatures is the default.
    const hasDefaultSignature = Array.isArray(props.signersavedsignatures) && props.signersavedsignatures.some(isDefaultItem);

    /**
     * Sign (and the signer's "Sign here" boxes): after choosing where it goes,
     * the signature is placed in one click when possible (see SignatureDialog).
     * mode "choose" always opens the signature dialog: "Customize signature", and
     * "Replace Signature" once one is placed. There the signature is chosen first and
     * "current page or all pages" is asked afterwards (see placeSignature).
     */
    function handleSign(modeArg) {
        const mode = typeof modeArg === 'string' ? modeArg : (hasSignature ? 'choose' : 'auto');
        setPickerMode(mode);
        setPendingMultipage(false);
        const signatureExists = annotations.some(annotation => annotation.isSignature === true);
        if (signatureExists) {
            // Clear all signature annotations before proceeding
            const nonSignatureAnnotations = annotations.filter(a => !a.isSignature);
            setAnnotations(nonSignatureAnnotations);
            setSignatureExists(false);
        }
        setIsStamp(false);
        // console.log(props.signerAnnotations);

        if (props.signerAnnotations && props.signerAnnotations.length > 0) { // Check if the list is defined and not empty
            setChooseFirst(false);
            props.setClickedSignatureBox(true);
            props.SignSignatureBoxes();
        } else if (mode === 'choose') {
            // Replace / Customise: the signature dialog first; the pages are asked once it's chosen.
            setChooseFirst(true);
            props.newSignature();
            props.setSinglepage(false);
            props.setMultipage(false);
            props.setAllPgebtnCssClass('e-custom-light');
            props.setOnePgebtnCssClass('e-custom-light');
            props.setSigningPadDisabled(true);
            props.setAddSignature(false);
            props.setOpenDialogSignature(true);
        } else {
            setChooseFirst(false);
            props.newSignature();
            setOpenSignatureOptions(true);
            props.setSinglepage(false);
            props.setMultipage(false);
            props.setAllPgebtnCssClass('e-custom-light');
            props.setOnePgebtnCssClass('e-custom-light');
            setOpenSignatureOptions(true);
        }
    }




    async function handleStamp() {
        setPendingMultipage(false);
        const signatureExists = annotations.some(annotation => annotation.isSignature === true);
        if (signatureExists) {
            setSignatureExists(true);
        }

        setIsStamp(true);
        setChooseFirst(false);
        setPickerMode('choose');
        props.newSignature();
        props.setSinglepage(false);
        props.setMultipage(false);
        props.setAllPgebtnCssClass('e-custom-light');
        props.setOnePgebtnCssClass('e-custom-light');
        setOpenSignatureOptions(true);
    }

    const completeSigning = async () => {
        // The moment Finish was clicked; sent as the signing timestamp.
        setSignedAt(new Date());
        if (props.authenticateUser) {
            viewAnnotations()
            props.setFileLocked(true)
            props.setOpenDialogAuthGuest(true)
        } else {
            viewAnnotations()
            props.setOpenConfirmCompleteDialog(true);
        }



    };

    let placeSignature = async (combinedBase64String, signatureType, annotations) => {

        setClickedPlaceAgain(false)
        props.setPlacedSignature(combinedBase64String)

        // if (props.authenticateUser) {
        //     props.setFileLocked(true)
        //     props.setOpenDialogAuthGuest(true)
        // }


        if (annotations) {
            setSignatureHasAnnotations(true)
        }
        else {
            setSignatureHasAnnotations(false)
        }
        // Replace / Customise: now that the signature is chosen, ask where it goes. It only
        // follows the pointer once an option is picked and that dialog has closed.
        if (chooseFirst && !isStamp && !props.clickedSignatureBox) {
            setPendingImage(combinedBase64String);
            setOpenSignatureOptions(true);
            return;
        }

        // Set signature type and base64 string
        setSelectedTool('image')
        setCustomImage(combinedBase64String)
    };

    // After choosing first: put it on the current page or on all pages (the signature is already chosen).
    const choosePagesAfter = (allPages) => {
        props.setMultipage(allPages);
        props.setSinglepage(!allPages);
        props.setAllPgebtnCssClass(allPages ? 'e-custom-primary' : 'e-custom-light');
        props.setOnePgebtnCssClass(allPages ? 'e-custom-light' : 'e-custom-primary');
        setChooseFirst(false);
        // It follows the pointer once the dialog has finished closing (its fade is ~225 ms).
        const image = pendingImage;
        setPendingImage(null);
        setTimeout(() => {
            setSelectedTool('image');
            setCustomImage(image);
        }, 250);
    };
    // Closing "where should it go" after choosing cancels placing it.
    const cancelChooseFirst = () => {
        setPendingImage(null);
        setChooseFirst(false);
    };

    const placeSignatureAgain = async () => {
        setClickedPlaceAgain(true)
        props.setPlacedSignature(props.tempUploadedsignature)

        // if (props.authenticateUser) {
        //     props.setFileLocked(true)
        //     props.setOpenDialogAuthGuest(true)
        // }

        setSelectedTool('image')
        setCustomImage(props.tempUploadedsignature)
        viewAnnotations()


    }

    return (
        <>
            <LoadingDialog
                opendialogloading={annotatingDocument}
                msg="Signing document"
                detail="Applying your signature and securing the document. This usually takes a few seconds."
                variant="signing"
                fileName={props.docname}
            />
            {/* <LoadingDialog percentage={loadingPercentage} opendialogloading={loading} msg={`Loading ${numPages} pages...`} /> */}
            <OtpDialog
                signerguid={props.signerguid}
                otpphone={props.currentsignerphone}
                alertseverity={props.alertseverity}
                alertmsg={props.alertmsg}
                openalert={props.openalert}
                setAlertMsg={props.setAlertMsg}
                setAlertSeverity={props.setAlertSeverity}
                setOpenAlert={props.setOpenAlert}
                setOpenDialogOtp={props.setOpenDialogOtp}
                opendialogotp={props.opendialogotp}
                onVerified={props.onOtpVerified}
            />

            <ConfirmCompleteDialog
                opendialogloading={props.opendialogloading}
                setOpenDialogLoading={props.setOpenDialogLoading}
                openconfirmcompletedialog={props.openconfirmcompletedialog}
                setOpenConfirmCompleteDialog={props.setOpenConfirmCompleteDialog}
                completeSigning={props.handleClickOpenDialogOtp}
                textAnnotation={textAnnotation}
                signedAt={signedAt}
                fileurl={props.fileurl}
                signerguid={props.signerguid}
                ip={props.ip}
                checkSigning={props.checkSigning}
                setOpenDialogSignature={props.setOpenDialogSignature}
                docname={props.docname}
                pagetype={props.pagetype}
                guid={props.guid}

                annotationList={props.annotationList}
                displayPercentageWaitingTime={props.displayPercentageWaitingTime}
                setAnnotatingDocument={setAnnotatingDocument}
                authenticateUser={props.authenticateUser}
                setFileLocked={props.setFileLocked}
                setOpenDialogAuthGuest={props.setOpenDialogAuthGuest}




            />
            <SigningOptionDialog
                open={openSignatureOptions}
                setOpen={setOpenSignatureOptions}
                onepagebtncssclass={props.onepagebtncssclass}
                allpagebtncssclass={props.allpagebtncssclass}
                signonePage={chooseFirst ? () => choosePagesAfter(false) : props.signonePage}
                signAllpages={chooseFirst ? () => choosePagesAfter(true) : props.signAllpages}
                onCancel={chooseFirst ? cancelChooseFirst : undefined}
                isStamp={isStamp}
                numPages={numPages}
                docname={props.docname}
            />

            <SignatureDialog
                getSavedSignatures={props.getSavedSignatures}
                getSavedStamps={props.getSavedStamps}

                opendialogsignature={props.opendialogsignature}
                setOpenDialogSignature={props.setOpenDialogSignature}
                user={props.user}
                savedsignature={props.savedsignature}
                setSaveSignature={props.setSaveSignature}
                setAddSignature={props.setAddSignature}
                tempUploadedsignature={props.tempUploadedsignature}
                setTempSignature={props.setTempSignature}
                signersavedsignatures={props.signersavedsignatures}
                signersavedstamps={props.signersavedstamps}
                signeremail={props.currentsignerEmail}
                pagetype={props.pagetype}
                isstamp={props.isstampuload}
                signingpaddidabled={props.signingpaddidabled}
                setSigningPadDisabled={props.setSigningPadDisabled}
                signerguid={props.signerguid}
                setSignatureHeight={props.setSignatureHeight}
                setSignatureWidth={props.setSignatureWidth}
                signaturewidth={props.signaturewidth}
                signatureheight={props.signatureheight}
                uploadedsignatureheight={props.uploadedsignatureheight}
                uploadedsignaturewidth={props.uploadedsignaturewidth}
                setUploadedHeight={props.setUploadedHeight}
                setUploadedWidth={props.setUploadedWidth}
                setHasAnnotations={props.setHasAnnotations}

                pdskPlaceSignature={placeSignature}
                isStamp={isStamp}
                autoPlace={pickerMode === 'auto' && !isStamp}
                setOpenDialogSignBoxes={setOpenDialogSignBoxes}
                clickedSignatureBox={props.clickedSignatureBox}
                multipage={props.multipage}
                pagesChosenAfter={chooseFirst}
            />

            <div className="row bg-white shadow-lg p-2 align-items-center signing-toolbar">
                {(() => {
                    const isPhone = windowWidth < 768; // narrower pills so the actions wrap tidily
                    const pillBtn = {
                        ...PILL,
                        minHeight: { xs: 38, md: 34 },  // easier to tap on phones
                        // Phones/tablets: a comfortable fixed width, centred,
                        // rather than stretched across the whole row.
                        flex: "0 0 auto",
                        minWidth: { xs: isPhone ? 0 : 128, md: 0 },
                        ...(isPhone ? { px: 1.75 } : {}),

                        "&:hover": {
                            boxShadow: "0 2px 8px rgba(0,0,0,.12)",
                            transform: "translateY(-1px)",
                        },

                        transition: "all .2s ease",
                    };

                    const iconSize = 13;

                    // Next to Sign, before a signature is placed, when the signer has saved
                    // signatures: always opens the signature dialog (pick, set default, draw…).
                    const chooseSignatureBtn = !hasSignature && savedSignatureCount > 0 ? (
                        <Tooltip title="Use a different signature, or turn the email and date on or off">
                            <Button
                                variant="outlined"
                                color="inherit"
                                onClick={() => handleSign('choose')}
                                startIcon={<FaSlidersH style={{ color: '#2757aa' }} size={iconSize} />}
                                sx={pillBtn}
                            >
                                <span style={{ color: '#2757aa' }}>Customize signature</span>
                            </Button>
                        </Tooltip>
                    ) : null;

                    // A signature or stamp has been picked and follows the pointer until the
                    // page is clicked: show only that prompt (and Cancel) instead of Sign,
                    // Customize signature and Stamp.
                    const placing = selectedTool === 'image' && !!customImage && !props.openDialogSignBoxes;
                    const cancelPlacing = () => { setSelectedTool(null); setCustomImage(null); };

                    return (
                        <>
                            {/* Signature / Stamp */}
                            <div className="col-12 col-md-6 d-flex flex-wrap justify-content-center justify-content-md-start align-items-center gap-2 mb-2 mb-md-0">

                                {placing ? (
                                    <>
                                        <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, background: '#e3edf7', color: '#1a3a7a', fontSize: 13, fontWeight: 600 }}>
                                            <LuMousePointerClick size={16} aria-hidden />
                                            {windowWidth < 768 ? 'Tap' : 'Click'} the page to place your {isStamp ? 'stamp' : 'signature'}
                                        </span>
                                        <Tooltip title={`Don't place the ${isStamp ? 'stamp' : 'signature'}`}>
                                            <Button variant="outlined" color="inherit" onClick={cancelPlacing} startIcon={<LuX size={iconSize} />} sx={pillBtn}>
                                                Cancel
                                            </Button>
                                        </Tooltip>
                                    </>
                                ) : !savedSignaturesChecked ? (
                                    <span role="status" style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 14px', borderRadius: 999, background: '#f2f4f7', color: '#475467', fontSize: 13, fontWeight: 500 }}>
                                        <CircularProgress size={14} color="inherit" aria-hidden />
                                        Checking your saved signatures…
                                    </span>
                                ) : props.tempUploadedsignature ? (
                                    <>
                                        <Tooltip title="Place signature on current page">
                                            <Button
                                                variant="contained"
                                                color={hasSignature ? 'warning' : 'primary'}
                                                onClick={handleSign}
                                                startIcon={hasSignature ? <LuReplace size={iconSize} /> : <FaSignature size={iconSize} />}
                                                sx={pillBtn}
                                            >
                                                {hasSignature ? 'Replace Signature' : (hasDefaultSignature ? 'Sign with default signature' : 'Sign')}
                                            </Button>
                                        </Tooltip>
                                        {chooseSignatureBtn}
                                             {/* Secondary action LAST on mobile */}
                                        {!props.clickedSignatureBox &&
                                            !pendingMultipage &&
                                            hasSignature && (
                                                <Tooltip title="Place again">
                                                    <Button
                                                        variant="outlined"
                                                        color="inherit"
                                                        onClick={placeSignatureAgain}
                                                        startIcon={<LuImages style={{ color: '#2757aa' }} size={iconSize} />}
                                                        sx={pillBtn}
                                                    >
                                                        <span style={{ color: '#2757aa' }}> Place {isStamp ? 'Stamp' : 'Signature'} Again</span>

                                                    </Button>
                                                </Tooltip>
                                            )}

                                        <Tooltip title="Place stamp on current page">
                                            <Button
                                                variant="contained"
                                                onClick={handleStamp}
                                                startIcon={<FaStamp size={iconSize} />}
                                                sx={pillBtn}
                                            >
                                                Stamp
                                            </Button>
                                        </Tooltip>

                                   
                                    </>
                                ) : (
                                    <>
                                        <Tooltip title="Place signature on current page">
                                            <Button
                                                variant="contained"
                                                onClick={handleSign}
                                                startIcon={<FaSignature size={iconSize} />}
                                                sx={pillBtn}
                                            >
                                                {hasDefaultSignature ? 'Sign with default signature' : 'Sign'}
                                            </Button>
                                        </Tooltip>
                                        {chooseSignatureBtn}

                                        <Tooltip title="Place stamp on current page">
                                            <Button
                                                variant="contained"
                                                onClick={handleStamp}
                                                startIcon={<FaStamp size={iconSize} />}
                                                sx={pillBtn}
                                            >
                                                Stamp
                                            </Button>
                                        </Tooltip>
                                    </>
                                )}
                            </div>

                            {/* Complete (make it visually centered & dominant on mobile) */}
                            <div className="col-12 col-md-2 d-flex justify-content-center mb-2 mb-md-0 empty-collapse">
                                {hasSignature && !pendingMultipage && !placing && (
                                    <Tooltip title="Complete signing">
                                        <Button
                                            fullWidth
                                            variant="contained"
                                            color="success"
                                            onClick={completeSigning}
                                            startIcon={<FaPenNib size={iconSize} />}
                                            sx={{
                                                ...pillBtn,
                                                fontWeight: 700,
                                                minWidth: { xs: 180, md: 0 },
                                                maxWidth: { xs: 220, md: 150 },
                                            }}
                                        >
                                            Finish
                                        </Button>
                                    </Tooltip>
                                )}
                            </div>

                            {/* Void / Cancel (secondary cluster grouped better) */}
                            <div className="col-12 col-md-4 d-flex flex-wrap justify-content-center justify-content-md-end gap-2">

                                <Tooltip title="Void the document">
                                    <Button
                                        variant="contained"
                                        color="error"
                                        onClick={props.setOpenDialogVoid}
                                        startIcon={<FaBan size={iconSize} />}
                                        sx={pillBtn}
                                    >
                                        Decline
                                    </Button>
                                </Tooltip>

                                {props.user && (
                                    <Tooltip title="Cancel">
                                        <Button
                                            variant="outlined"
                                            color="warning"
                                            onClick={() => navigate('/')}
                                            startIcon={<TiArrowBack size={iconSize} />}
                                            sx={pillBtn}
                                        >
                                            Back Home
                                        </Button>
                                    </Tooltip>
                                )}
                            </div>
                        </>
                    );
                })()}
            </div>


            <PDFViewerSigning hasSignature={hasSignature} pendingMultipage={pendingMultipage} signerAnnotations={props.signerAnnotations} setLoadingPercentage={setLoadingPercentage} setPendingMultipage={setPendingMultipage} isRotated={isRotated} setIsRotated={setIsRotated} setLandscape={setLandscape} clickedPlaceAgain={clickedPlaceAgain} signatureHasAnnotations={signatureHasAnnotations} multipage={props.multipage} setCustomImage={setCustomImage} customImage={customImage} setSelectedTool={setSelectedTool} selectedTool={selectedTool} setAnnotations={setAnnotations} annotations={annotations} updateAnnotations={updateAnnotations} isStamp={isStamp} setAnnotationList={props.setAnnotationList} setTextAnnotations={setTextAnnotations} setSignatureExists={setSignatureExists} setLoading={setLoading} pagesLoaded={pagesLoaded} setNumPages={setNumPages} setPagesLoaded={setPagesLoaded} document={props.document} handleSign={handleSign}
                setClickedSignatureBox={props.setClickedSignatureBox}
                SignSignatureBoxes={props.SignSignatureBoxes} clickedSignatureBox={props.clickedSignatureBox} openDialogSignBoxes={openDialogSignBoxes} setOpenDialogSignBoxes={setOpenDialogSignBoxes} />







        </>
    );
}

PDFViewerSigningLoader.propTypes = {
    document: PropTypes.string.isRequired,
};

export default PDFViewerSigningLoader;
