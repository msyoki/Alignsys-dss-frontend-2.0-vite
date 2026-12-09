import React, { useState, useEffect, useRef, useContext } from 'react';
import { PILL_COMPACT } from '../common/pillButton';
import {
  FaTrash,
  FaBars,
  FaBarsStaggered,
  FaStamp,
  FaSignature,
  FaMagnifyingGlassMinus,
  FaMagnifyingGlassPlus,
  FaRotateRight
} from 'react-icons/fa6';
import { FaThList } from "react-icons/fa";
import { Document, Page } from 'react-pdf';
import '../../config/pdfWorker';
import SmoothPage from './SmoothPage';
import useFitWidthZoom from './useFitWidthZoom';
import usePanelWidth from './usePanelWidth';
import 'react-pdf/dist/Page/AnnotationLayer.css';
import Draggable from 'react-draggable';
import '../../styles/PDFViewerTechedge.css';
import { Tooltip, Slider } from '@mui/material';
import DeleteAnnotationDialog from '../dialogs/DeleteAnnotationDialog';
import MultipageInfoDialog from '../dialogs/MultipageInfoDialog';
// eslint-disable-next-line no-unused-vars -- "Sign assigned areas" confirmation, switched off for now (see below)
import SignSignatureBoxesDialog from '../dialogs/SignSignatureBoxesDialog';
import { PDFDocument, rgb } from 'pdf-lib';
import { Button, Box, Typography, Switch } from '@mui/material';
import { FaImages } from "react-icons/fa";
import { FaChevronRight } from "react-icons/fa";
import { FaChevronLeft } from "react-icons/fa";
import { IoDocuments } from "react-icons/io5";
import { GoSidebarCollapse } from "react-icons/go";
import { GoSidebarExpand } from "react-icons/go";
import { TfiLayoutSidebarLeft } from "react-icons/tfi";
import { TfiLayoutSidebarNone } from "react-icons/tfi";
import ThumbnailOverlay from "./ThumbnailOverlay";
import ViewerToolbar from './ViewerToolbar';
import { localDateISO, formatPattern } from '../../utils/datetime';
import AuthContext from '../../context/AuthContext';
import { TextStyleBar, AddTextButton, TextBoxEditor, DEFAULT_FONT_SIZE, fitTextBox, fitTextAnnotation, textPadding, TEXT_PAD, TEXT_LINE_HEIGHT, TEXT_FONT, TEXT_PLACEHOLDER } from './TextTools';

const PDFViewerSigning = (props) => {
  // State
  const [color, setColor] = useState("#000000");
  const [textBold, setTextBold] = useState(false); // style for the next text box
  const [textSize, setTextSize] = useState(DEFAULT_FONT_SIZE);
  const [pendingText, setPendingText] = useState(''); // Quick insert: placed on the next page click
  const { user } = useContext(AuthContext);
  const [numPages, setNumPages] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [selectedAnnotationId, setSelectedAnnotationId] = useState(null);
  const [editingAnnotationId, setEditingAnnotationId] = useState(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageInput, setPageInput] = useState('');
  const containerRef = useRef(null);
  const mainContainerRef = useRef(null);
  const [pageDimensions, setPageDimensions] = useState([]);
  const [cleanedPdf, setCleanedPdf] = useState(null);
  const [error, setError] = useState(null);
  const [deleteAnnotationDialog, setDeleteAnnotationDialog] = useState(false);
  // The annotation the delete dialog is about (kept even if the selection changes while it is open).
  const [deleteTargetId, setDeleteTargetId] = useState(null);
  const askToDelete = (id) => { setDeleteTargetId(id); setDeleteAnnotationDialog(true); };
  const [isRotated, setIsRotated] = useState(false);
  const [initialPageForMultipage, setInitialPageForMultipage] = useState(null);
  const [multipageAnnotation, setMultipageAnnotation] = useState({});
  const [openMultipageInfoDialog, setOpenMultipageInfoDialog] = useState(false);
  // An assigned area is hidden only while a placed signature fills it. (This was a
  // flag that was never switched back on, so after Replace Signature, deleting the
  // signature or closing the dialog the areas stayed hidden with nothing in them.)
  const areaKey = (a) => String(a.annotation_id ?? `${a.page_number}:${a.x}:${a.y}`);
  const filledAreas = new Set(
    (props.annotations || []).filter(a => a.isSignature && a.assignedArea).map(a => a.assignedArea)
  );
  const isAreaOpen = (a) => !filledAreas.has(areaKey(a));
  const showSignatureBoxes = (props.signerAnnotations || []).some(isAreaOpen);
  const [isMobile, setIsMobile] = useState(window.innerWidth <= 768);
  const [isAsideOpen, setIsAsideOpen] = useState(false);
  const [signatureBox, setSignatureBox] = useState({ x: 200, y: 350, width: 100, height: 25 });
  const [pageOrientations, setPageOrientations] = useState({});
  const [isImageLocked, setIsImageLocked] = useState(false);
  const [imagePosition, setImagePosition] = useState({ x: 0, y: 0 });
  const [dimensions, setDimensions] = useState({ width: 50, height: 50 });
  const [compact, setCompact] = useState(true);
  // Navigation
  const goToPreviousPage = () => setPageNumber(prevPage => Math.max(prevPage - 1, 1));
  const goToNextPage = () => setPageNumber(prevPage => Math.min(prevPage + 1, numPages));

  // Zoom controls
  // const zoomIn = () => setZoom(prev => Math.min(prev + 0.01, 1.51));
  // const zoomOut = () => setZoom(prev => Math.max(prev - 0.01, 0.5));
  const zoomIn = () => setZoom(prev => Math.min(prev + 0.01, 2));
  const zoomOut = () => setZoom(prev => Math.max(prev - 0.01, 0.25));


  const resetZoom = () => setZoom(1);

  const toggleAside = () => setIsAsideOpen(!isAsideOpen);

  // Page load
  const onPageLoadSuccess = (page) => {
    const viewport = page.getViewport({ scale: 1 });
    const isLandscape = viewport.width > viewport.height;
    setPageOrientations((prev) => ({
      ...prev,
      [page.pageNumber]: isLandscape ? 'landscape' : 'portrait',
    }));

    const { pageNumber, width, height, rotate } = page;
    if (pageNumber <= numPages) {
      props.setPagesLoaded(prev => Math.min(prev + 1, numPages));
      const newPercentage = ((props.pagesLoaded + 1) / numPages) * 100;
      if (newPercentage >= 100) {
        props.setLoading(false);
      }
      if (newPercentage <= 100) {
        props.setLoadingPercentage(newPercentage);
      }
    }
    const isRotated = rotate % 360 !== 0;
    if (isRotated) props.setIsRotated(true);

    // Use the scale-1 viewport directly as the natural page size (it already
    // accounts for the page's own rotation). Previously this divided the
    // *rendered* width/height by `zoom` alone, but the page can render at
    // getScaleForPage(pageNumber) * zoom (landscape pages get fit-scaled),
    // so that back-calculation baked the fit-scale into the stored size.
    // That shrank/grew the stored width every render, which fed back into
    // getScaleForPage's fit calculation and caused an oscillating flicker
    // (most visible once landscape pages also had signature boxes drawn,
    // since those pushed the container width enough to tip the loop).
    const adjustedWidth = viewport.width;
    const adjustedHeight = viewport.height;

    setPageDimensions(prev => {
      const pageExists = prev.find(p => p.pageNumber === pageNumber);
      if (pageExists) {
        return prev.map(p =>
          p.pageNumber === pageNumber ? { pageNumber, width: adjustedWidth, height: adjustedHeight } : p
        );
      } else {
        return [...prev, { pageNumber, width: adjustedWidth, height: adjustedHeight }];
      }
    });

    if (props.pagesLoaded + 1 === numPages) {
      props.setLoading(false);
      props.setPagesLoaded(0);
      props.setLoadingPercentage(100);
    }
  };

  const getPageSize = (pageNumber) => {
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    return {
      width: pageDim?.width ?? 0,
      height: pageDim?.height ?? 0,
    };
  };

  const onDocumentLoadSuccess = ({ numPages }) => {
    setNumPages(numPages);
    props.setNumPages(numPages);
  };

  // Annotation handlers
  const handleAnnotation = async (event, pageNumber) => {
    event.preventDefault();
    const pageElement = document.getElementById(`page_${pageNumber}`);
    if (!pageElement) return;
    const { clientX, clientY } = event;
    const { left, top } = pageElement.getBoundingClientRect();
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    const pageWidth = pageDim?.width || 0;
    const pageHeight = pageDim?.height || 0;
    const pageScale = getScaleForPage(pageNumber) * zoom;
    let x = (clientX - left) / pageScale;
    let y = (clientY - top) / pageScale;
    const { selectedTool, customImage, setSelectedTool, setCustomImage } = props;

    if (selectedTool === 'image' && customImage) {
      try {
        const img = new Image();
        img.src = customImage;
        await img.decode();
        let annWidth = img.naturalWidth / 4;
        let annHeight = img.naturalHeight / 4;
        let px = x - (props.signatureHasAnnotations ? 90 : 40);
        let py = y - 30;
        // Clamp to page bounds using rendered size
        px = Math.max(0, Math.min(px, pageWidth - annWidth));
        py = Math.max(0, Math.min(py, pageHeight - annHeight));
        addImageToCanvas(
          customImage,
          img.naturalWidth,
          img.naturalHeight,
          px,
          py,
          pageNumber,
          pageDim
        );
        setSelectedTool(null);
        setCustomImage(null);
      } catch (error) {
        console.error("Image decoding failed:", error);
      }
    } else if (selectedTool === 'text') {
      // The text starts where the page was clicked (the middle of its first line).
      // Only the empty box (or the Quick insert text) must fit; it then grows to the right.
      const box = fitTextBox({ content: pendingText, fontSize: textSize, bold: textBold });
      let px = x - TEXT_PAD;
      let py = y - TEXT_PAD - (textSize * TEXT_LINE_HEIGHT) / 2;
      px = Math.max(0, Math.min(px, pageWidth - box.width));
      py = Math.max(0, Math.min(py, pageHeight - box.height));
      addTextToCanvas(pendingText, px, py, pageNumber, pageDim);
      setPendingText('');
      setSelectedTool(null);
    }
  };

  // Once the signature for the assigned areas is chosen, the signature dialog asks
  // for openDialogSignBoxes. The "Sign assigned areas" confirmation is switched off
  // for now (commented out below), so place it in every area straight away.
  // To bring the confirmation back: remove this effect and uncomment the dialog.
  useEffect(() => {
    if (!props.openDialogSignBoxes) return;
    addPredefinedAnnotationsWithPageDims();
    props.setOpenDialogSignBoxes(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.openDialogSignBoxes]);

  const addPredefinedAnnotationsWithPageDims = () => {
    let updatedAnnotations = [...props.annotations]; // start from existing

    props.signerAnnotations.forEach(annotation => {
      const pageDim = pageDimensions.find(dim => dim.pageNumber === annotation.page_number);

      const newAnnotation = {
        id: annotation.annotation_id || Date.now() + Math.random(),
        type: 'image',
        src: props.customImage,
        x: annotation.x,
        y: annotation.y,
        isSignature: true,
        pageNumber: annotation.page_number,
        width: annotation.width,
        height: annotation.height,
        pageWidth: pageDim?.width || 0,
        pageHeight: pageDim?.height || 0,
        originalText: annotation.text,
        originalColor: annotation.color,
        isDraggable: false,
        assignedArea: areaKey(annotation), // which assigned area it fills
      };

      // Check if there's an existing annotation that matches everything except `src`
      const existingIndex = updatedAnnotations.findIndex(a =>
        a.type === newAnnotation.type &&
        a.pageNumber === newAnnotation.pageNumber &&
        a.x === newAnnotation.x &&
        a.y === newAnnotation.y &&
        a.width === newAnnotation.width &&
        a.height === newAnnotation.height &&
        a.isSignature === newAnnotation.isSignature
      );

      if (existingIndex !== -1) {
        // If found, update the image (keep the same ID)
        updatedAnnotations[existingIndex] = {
          ...updatedAnnotations[existingIndex],
          src: newAnnotation.src,
        };
      } else {
        // Otherwise, add as a new one
        updatedAnnotations.push(newAnnotation);
      }
    });

    // Commit updates once
    props.updateAnnotations(updatedAnnotations);
    props.setCustomImage(null);
    props.setSignatureExists(true);
  };




  // A new text box: empty and ready to type (a box left empty is removed), or
  // pre-filled from Quick insert. Size, colour and bold follow the last choice.
  const addTextToCanvas = (text, x, y, pageNumber, pageDim) => {
    const fontSize = textSize;
    const newAnnotation = {
      id: Date.now(),
      type: 'text',
      content: text,
      x,
      y,
      pageNumber,
      color: color,
      fontSize,
      bold: textBold,
      size: `${fontSize}px`,
      pageWidth: pageDim?.width || 0,
      pageHeight: pageDim?.height || 0,
      isDraggable: true,
    };
    Object.assign(newAnnotation, fitTextAnnotation(newAnnotation));
    props.updateAnnotations([...props.annotations, newAnnotation]);
    setSelectedAnnotationId(newAnnotation.id);
    if (!text) setEditingAnnotationId(newAnnotation.id);
  };

  // Size, colour or bold for one text box; also the style for the next new box.
  const applyTextStyle = (id, patch) => {
    if (patch.color) setColor(patch.color);
    if (patch.fontSize) setTextSize(patch.fontSize);
    if (patch.bold !== undefined) setTextBold(patch.bold);
    props.updateAnnotations(props.annotations.map((a) => {
      if (a.id !== id) return a;
      const next = { ...a, ...patch };
      if (patch.fontSize) next.size = `${patch.fontSize}px`;
      return { ...next, ...fitTextAnnotation(next) };
    }));
  };

  // Ready-made texts for Quick insert (name and initials only when signed in).
  const fullName = [user?.first_name, user?.last_name].filter(Boolean).join(' ').trim();
  const initials = fullName.split(/\s+/).filter(Boolean).map((w) => w[0].toUpperCase()).join('');
  const quickInsertItems = [
    { label: "Today's date", text: formatPattern(new Date(), 'DD MMM YYYY') },
    ...(fullName ? [{ label: 'My name', text: fullName }] : []),
    ...(initials ? [{ label: 'My initials', text: initials }] : []),
    { label: 'Cross mark (for a box)', text: 'X' },
  ];

  const addImageToCanvas = async (src, w, h, x, y, pageNumber, pageDim) => {
    const newAnnotation = {
      id: Date.now(),
      type: 'image',
      src,
      x,
      y,
      isSignature: props.isStamp ? false : true,
      pageNumber,
      width: w / 4,
      height: h / 4,
      pageWidth: pageDim?.width || 0,
      pageHeight: pageDim?.height || 0,
      isDraggable: true
    };
    props.updateAnnotations([...props.annotations, newAnnotation]);
    if (props.multipage && !props.clickedPlaceAgain) {
      setMultipageAnnotation(newAnnotation);
      setInitialPageForMultipage(pageNumber);
      props.setPendingMultipage(true);
      setOpenMultipageInfoDialog(true);
    } else {
      const signatureExists = props.annotations.some(annotation => annotation.isSignature === true);
      if (signatureExists || newAnnotation.isSignature) {
        props.setSignatureExists(true);
      }
    }
  };

  // Multipage annotation logic
  const handleAbortMultipageAnnotation = () => {
    props.setPendingMultipage(false);
    const signatureExists = props.annotations.some(annotation => annotation.isSignature === true);
    if (signatureExists) {
      props.setSignatureExists(true);
    }
  };

  const addMultipageAnnotation = () => {
    let currentPage = 1;
    while (currentPage <= numPages && currentPage <= 500) {
      if (currentPage !== initialPageForMultipage) {
        const pageAnnotation = { ...multipageAnnotation, pageNumber: currentPage };
        props.updateAnnotations((prevAnnotations) => [...prevAnnotations, pageAnnotation]);
      }
      currentPage++;
    }
    const signatureExists = props.annotations.some(annotation => annotation.isSignature) || multipageAnnotation.isSignature;
    if (signatureExists) {
      props.setSignatureExists(true);
    }
    props.setPendingMultipage(false);
  };

  // While placing text, a faint preview of the box follows the pointer (moved directly,
  // without re-rendering the pages) so it is clear where the text will start.
  const textGhostRef = useRef(null);
  useEffect(() => {
    if (props.selectedTool !== 'text') return undefined;
    const move = (e) => {
      const el = textGhostRef.current;
      if (!el) return;
      el.style.opacity = e.target.closest?.('.pdf-page-wrapper') ? '1' : '0';
      el.style.transform = `translate(${e.clientX}px, ${e.clientY}px)`;
    };
    document.addEventListener('mousemove', move);
    return () => document.removeEventListener('mousemove', move);
  }, [props.selectedTool]);

  // Annotation selection and editing
  const selectAnnotation = (annotationId) => setSelectedAnnotationId(annotationId);

  // Always the latest annotations, for callbacks that run after a re-render (editing ends).
  const annotationsRef = useRef(props.annotations);
  annotationsRef.current = props.annotations;

  // Editing a text box ended: keep its text and fit the box to it, or remove the box if empty.
  const finishTextEdit = (id, text) => {
    const current = annotationsRef.current;
    const target = current.find((a) => a.id === id);
    if (!target) return; // deleted while editing
    if (!String(text || '').trim()) {
      props.updateAnnotations(current.filter((a) => a.id !== id));
      setSelectedAnnotationId((sel) => (sel === id ? null : sel));
      return;
    }
    props.updateAnnotations(current.map((a) => (a.id === id ? { ...a, content: text, ...fitTextAnnotation(a, text) } : a)));
  };

  // The text typed in the box being edited (kept here, not in state, so typing is smooth).
  // When editing moves off a box, its text is saved (or the box removed if empty).
  const textDraftRef = useRef({ id: null, text: '' });
  const lastEditedRef = useRef(null);
  useEffect(() => {
    const previous = lastEditedRef.current;
    lastEditedRef.current = editingAnnotationId;
    if (previous && previous !== editingAnnotationId) {
      const draft = textDraftRef.current;
      const saved = annotationsRef.current.find((a) => a.id === previous);
      finishTextEdit(previous, draft.id === previous ? draft.text : saved?.content);
    }
    if (editingAnnotationId) {
      const editing = annotationsRef.current.find((a) => a.id === editingAnnotationId);
      textDraftRef.current = { id: editingAnnotationId, text: editing?.content || '' };
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingAnnotationId]);

  const deleteAnnotation = (annotationId) => {
    if (annotationId === multipageAnnotation.id) handleAbortMultipageAnnotation();
    const updatedAnnotations = props.annotations.filter(annotation => annotation.id !== annotationId);
    props.updateAnnotations(updatedAnnotations);
    const signatureExists = updatedAnnotations.some(annotation => annotation.isSignature === true);
    props.setSignatureExists(signatureExists);
    setSelectedAnnotationId(null);
  };

  const handleResize = (e, size, id) => {
    e.preventDefault();
    e.stopPropagation();
    const updatedAnnotations = props.annotations.map(annotation => {
      if (annotation.id === id) {
        return {
          ...annotation,
          width: size.width,
          height: size.height
        };
      }
      return annotation;
    });
    props.updateAnnotations(updatedAnnotations);
    if (props.pendingMultipage) {
      setMultipageAnnotation(prevAnnotation => ({
        ...prevAnnotation,
        width: size.width,
        height: size.height
      }));
    }
  };

  const handleResizeMouseDown = (e, annotation) => {
    e.preventDefault();
    e.stopPropagation();
    const startX = e.clientX;
    const startY = e.clientY;
    const startWidth = annotation.width * zoom;
    const startHeight = annotation.height * zoom;

    const onMouseMove = (moveEvent) => {
      const deltaX = moveEvent.clientX - startX;
      const deltaY = moveEvent.clientY - startY;
      const newWidth = Math.max(startWidth + deltaX, 50);
      const newHeight = Math.max(startHeight + deltaY, 50);
      handleResize(moveEvent, { width: newWidth, height: newHeight }, annotation.id);
    };

    const onMouseUp = () => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
    };

    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
  };

  // Drag handler
  const handleDragStop = (annotation, data) => {
    const { x, y } = data;
    const pageNumber = annotation.pageNumber;
    const rotation = props.pageRotations?.[pageNumber] || 0;
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    const pageWidth = pageDim?.width || 0;
    const pageHeight = pageDim?.height || 0;
    const pageScale = getScaleForPage(pageNumber) * zoom;
    let scaledX = x / pageScale;
    let scaledY = y / pageScale;
    let newX = scaledX;
    let newY = scaledY;
    switch (rotation) {
      case 90:
        newX = pageWidth - scaledY;
        newY = scaledX;
        break;
      case 180:
        newX = pageWidth - scaledX;
        newY = pageHeight - scaledY;
        break;
      case 270:
        newX = scaledY;
        newY = pageHeight - scaledX;
        break;
      // case 0: use scaledX, scaledY
    }
    const annotationWidth = annotation.width || 100;
    const annotationHeight = annotation.height || 30;
    // Clamp to bounds so annotation never crosses left/right/top/bottom
    newX = Math.max(0, Math.min(newX, pageWidth - annotationWidth));
    newY = Math.max(0, Math.min(newY, pageHeight - annotationHeight));
    if (props.pendingMultipage) {
      setMultipageAnnotation(prevAnnotation => ({
        ...prevAnnotation,
        x: newX,
        y: newY,
      }));
    }
    const updatedAnnotations = props.annotations.map(a =>
      a.id !== annotation.id ? a
        // a moved text box re-wraps for the room it now has to the page's right edge
        : a.type === 'text' ? { ...a, x: newX, y: newY, ...fitTextAnnotation({ ...a, x: newX, y: newY }) }
        : { ...a, x: newX, y: newY }
    );
    props.updateAnnotations(updatedAnnotations);
  };

  // Annotation rendering
  const renderAnnotations = (pageNumber) => {
    const container = containerRef.current;
    const containerWidth = container ? container.offsetWidth : 0;
    const containerHeight = container ? container.offsetHeight : 0;
    const rotation = props.pageRotations?.[pageNumber] || 0;
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    const pageWidth = pageDim?.width || containerWidth;
    const pageHeight = pageDim?.height || containerHeight;
    const pageScale = getScaleForPage(pageNumber) * zoom;

    return props.annotations
      .filter(annotation => annotation.pageNumber === pageNumber)
      .map(annotation => {
        let { x, y } = annotation;
        switch (rotation) {
          case 90:
            [x, y] = [y, pageWidth - x];
            break;
          case 180:
            x = pageWidth - x;
            y = pageHeight - y;
            break;
          case 270:
            [x, y] = [pageHeight - y, x];
            break;
        }
        // Clamp annotation position so it never renders outside page
        const renderX = Math.max(0, Math.min(x * pageScale, (pageWidth * pageScale) - (annotation.width * pageScale)));
        const renderY = Math.max(0, Math.min(y * pageScale, (pageHeight * pageScale) - (annotation.height * pageScale)));


        return (
          <Draggable
            key={annotation.id}
            position={{ x: renderX, y: renderY }}
            onStop={(e, data) => handleDragStop(annotation, data)}
            bounds={{
              left: 0,
              top: 0,
              right: (pageWidth * pageScale) - (annotation.width * pageScale),
              bottom: (pageHeight * pageScale) - (annotation.height * pageScale),
            }}
            disabled={!annotation.isDraggable || editingAnnotationId === annotation.id}
            cancel=".text-style-bar"
          >
            <div
              className={`annotation ${annotation.type} ${selectedAnnotationId === annotation.id ? 'selected' : ''} ${editingAnnotationId === annotation.id ? 'editing' : ''}`}
              style={{
                // While typing, the box wraps the editor, which sizes itself to the text.
                width: editingAnnotationId === annotation.id ? 'auto' : `${annotation.width * pageScale}px`,
                height: editingAnnotationId === annotation.id ? 'auto' : `${annotation.height * pageScale}px`,
                position: 'absolute',
                cursor: 'move',
              }}
              onClick={(e) => {
                e.stopPropagation();
                // A second click (or tap) on a selected text box starts editing it.
                if (annotation.type === 'text' && selectedAnnotationId === annotation.id) setEditingAnnotationId(annotation.id);
                selectAnnotation(annotation.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                if (annotation.type === 'text') setEditingAnnotationId(annotation.id);
              }}
            >
              {annotation.type === 'text' ? (
                editingAnnotationId === annotation.id ? (
                  <TextBoxEditor
                    annotation={annotation}
                    pageScale={pageScale}
                    onDraft={(text) => { textDraftRef.current = { id: annotation.id, text }; }}
                    onBlur={() => setEditingAnnotationId(null)}
                  />
                ) : (
                  <div
                    className="annotation-item"
                    onDoubleClick={() => setEditingAnnotationId(annotation.id)}
                    style={{
                      whiteSpace: 'pre',
                      color: annotation.color,
                      fontSize: `${(annotation.fontSize || DEFAULT_FONT_SIZE) * pageScale}px`,
                      fontWeight: annotation.bold ? 700 : 400,
                      fontFamily: TEXT_FONT,
                      lineHeight: TEXT_LINE_HEIGHT,
                      background: 'transparent',
                      cursor: annotation.isSelected ? 'grab' : 'text',
                      userSelect: 'none',
                      width: '100%',
                      height: '100%',
                      overflow: 'hidden',
                      display: 'block',
                      padding: textPadding(pageScale),
                      boxSizing: 'border-box',
                    }}
                    onMouseEnter={(e) => {
                      if (annotation.isSelected) e.currentTarget.style.cursor = 'grab';
                    }}
                    onMouseLeave={(e) => {
                      e.currentTarget.style.cursor = annotation.isSelected ? 'grab' : 'text';
                    }}
                  >
                    {annotation.printText ?? annotation.content}
                  </div>
                )

              ) : (
                <img
                  src={annotation.src}
                  width={annotation.width * pageScale}
                  height={annotation.height * pageScale}
                  alt="image"
                  style={{ pointerEvents: 'none' }}

                />
              )}
              {selectedAnnotationId === annotation.id && annotation.type === 'text' && (
                <TextStyleBar
                  annotation={annotation}
                  onChange={(patch) => applyTextStyle(annotation.id, patch)}
                  onDelete={() => askToDelete(annotation.id)}
                />
              )}
              {selectedAnnotationId === annotation.id && annotation.type !== 'text' && (
                <FaTrash
                  className="delete-icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    askToDelete(annotation.id);
                  }}
                  style={{
                    position: 'absolute',
                    top: '-10px',
                    right: '-10px',
                    cursor: 'pointer',
                    color: '#d32f2f',
                    background: 'white',
                    borderRadius: '50%',
                    boxShadow: '0 1px 4px rgba(0,0,0,0.12)',
                    padding: 2,
                    fontSize: 18
                  }}
                />
              )}
              {annotation.type === 'image' && (
                <div
                  className="resize-corner"
                  onMouseDown={(e) => handleResizeMouseDown(e, annotation)}
                  style={{
                    position: 'absolute',
                    width: '15px',
                    height: '15px',
                    bottom: '0',
                    right: '0',
                    cursor: 'se-resize',
                  }}
                />
              )}
            </div>
          </Draggable>
        );
      });
  };

  // const renderThumbnailAnnotations = (pageNumber) => {
  //   const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
  //   const pageWidth = pageDim?.width || 1;
  //   const pageHeight = pageDim?.height || 1;

  //   const thumbScale = getScaleForPageThumbnail(pageNumber);

  //   return props.annotations
  //     .filter(a => a.pageNumber === pageNumber)
  //     .map(annotation => {
  //       const x = annotation.x * thumbScale;
  //       const y = annotation.y * thumbScale;

  //       const width = annotation.width * thumbScale;
  //       const height = annotation.height * thumbScale;

  //       return (
  //         <div
  //           key={`thumb_ann_${annotation.id}`}
  //           style={{
  //             position: 'absolute',
  //             left: `${x}px`,
  //             top: `${y}px`,
  //             width: `${width}px`,
  //             height: `${height}px`,
  //             pointerEvents: 'none',
  //             background: annotation.type === 'text'
  //               ? 'rgba(0,0,0,0.15)'
  //               : 'transparent',
  //             border: annotation.type === 'image'
  //               ? '1px solid rgba(0,0,0,0.2)'
  //               : 'none',
  //             fontSize: `${10 * thumbScale}px`,
  //             overflow: 'hidden'
  //           }}
  //         >
  //           {annotation.type === 'text' ? annotation.content : null}

  //           {annotation.type === 'image' && (
  //             <img
  //               src={annotation.src}
  //               style={{
  //                 width: '100%',
  //                 height: '100%',
  //                 objectFit: 'contain'
  //               }}
  //             />
  //           )}
  //         </div>
  //       );
  //     });
  // };

  const renderSigningBoxAnnotations = (pageNumber) => {
    const container = containerRef.current;
    const containerWidth = container ? container.offsetWidth : 0;
    const containerHeight = container ? container.offsetHeight : 0;
    const filteredAnnotations = (props.signerAnnotations || [])
      .filter((annotation) => annotation && annotation.page_number === pageNumber && isAreaOpen(annotation));

    const pageScale = getScaleForPage(pageNumber) * zoom;

    return (
      <>
        {filteredAnnotations.map((annotation) => {
          const pageDim = pageDimensions.find((dim) => dim.pageNumber === pageNumber) || {};
          const { width: pageWidth = containerWidth, height: pageHeight = containerHeight } = pageDim;
          return (
            <button
              key={annotation.annotation_id}
              onClick={(e) => {
                e.stopPropagation();
                // Same as the Sign button (one-click signing when possible).
                props.handleSign();
              }}
              style={{
                position: "absolute",
                top: `${(annotation.y * pageScale)}px`,
                left: `${annotation.x * pageScale}px`,
                width: `${annotation.width * pageScale}px`,
                height: `${annotation.height * pageScale}px`,
                border: "2px dashed rgba(169, 169, 169, 0.7)",
                boxShadow: "0 0 5px rgba(0, 0, 0, 0.2)",
                backgroundColor: annotation.color
                  ? `${annotation.color}33`
                  : "rgba(255, 255, 0, 0.1)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                textAlign: "center",
                pointerEvents: 'auto',
                cursor: "pointer",
                transition: "background-color 0.3s ease-in-out",
              }}
            >
              <p style={{ margin: 0, fontSize: `${11 * pageScale}px` }}>
                Sign Here
              </p>
            </button>
          );
        })}
      </>
    );
  };

  // Utility
  // const getScaleForPage = (pageNumber) => {
  //   const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
  //   if (!pageDim) return 1;
  //   const { width, height } = pageDim;
  //   const isLandscape = width > height;
  //   props.setLandscape(isLandscape);
  //   const rotation = props.pageRotations?.[pageNumber] || 0;
  //   if (isLandscape) {
  //     if (rotation === 90 || rotation === 270) return 1;
  //     return props.isRotated ? 1 : 0.7;
  //   }
  //   return 1;
  // };
  const getScaleForPage = (pageNumber) => {
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    if (!pageDim) return 1;
    const { width, height } = pageDim;
    const isLandscape = width > height;
    // Pure calculation: this runs during render, so it must not set parent state
    // (props.setLandscape here caused "Cannot update a component while rendering
    // a different component"; the parent's `landscape` value was never read).

    if (isLandscape) {
      const container = mainContainerRef.current;
      // leave some breathing room for page margin/padding
      const availableWidth = container ? container.clientWidth - 48 : width;
      const fitScale = availableWidth / width;
      return Math.min(1, fitScale); // never upscale beyond natural size
    }
    return 1;
  };

  const getScaleForPageThumbnail = (pageNumber) => {
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    return pageDim && pageDim.width > pageDim.height ? 0.18 : 0.28;
  };

  // View-only copy of the page's placed signatures, stamps, text and unsigned signature
  // boxes on its thumbnail (same positions as the main page, scaled down).
  const renderThumbnailOverlay = (pageNumber) => {
    const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
    if (!pageDim) return null;
    const { width: pageWidth, height: pageHeight } = pageDim;
    const scale = thumbWidth ? thumbWidth / pageWidth : getScaleForPageThumbnail(pageNumber);
    const rotation = props.pageRotations?.[pageNumber] || 0;

    const placed = (props.annotations || [])
      .filter(a => a.pageNumber === pageNumber)
      .map(a => {
        let { x, y } = a;
        // Same rotation mapping as renderAnnotations.
        if (rotation === 90) [x, y] = [y, pageWidth - x];
        else if (rotation === 180) { x = pageWidth - x; y = pageHeight - y; }
        else if (rotation === 270) [x, y] = [pageHeight - y, x];
        return {
          id: `a_${a.id}`, kind: a.type === 'text' ? 'text' : 'image',
          x, y, width: a.width, height: a.height, src: a.src, content: a.content, color: a.color, size: a.size,
        };
      });
    const boxes = showSignatureBoxes
      ? (props.signerAnnotations || [])
        .filter(b => b && b.page_number === pageNumber && isAreaOpen(b))
        .map(b => ({ id: `b_${b.annotation_id}`, kind: 'box', x: b.x, y: b.y, width: b.width, height: b.height, color: b.color }))
      : [];

    return <ThumbnailOverlay items={[...boxes, ...placed]} scale={scale} pageWidth={pageWidth} pageHeight={pageHeight} />;
  };

  const handlePageInputChange = (e) => {
    const value = parseInt(e.target.value, 10);
    if (value >= 1 && value <= numPages) {
      setPageInput(value);
      goToPage(value);
      const pageElement = document.getElementById(`page_${value}`);
      if (pageElement) {
        pageElement.scrollIntoView({ behavior: 'smooth' });
      }
    } else if (value === '' || isNaN(value)) {
      setPageInput('');
    } else {
      setPageInput(pageNumber);
    }
  };

  const thumbnailNavigation = (pageIndex) => {
    const pageNumber = pageIndex + 1;
    const pageElement = document.getElementById(`page_${pageIndex + 1}`);
    const thumbnailElement = document.getElementById(`thumbnail_${pageIndex + 1}`);
    if (pageElement && thumbnailElement) {
      thumbnailElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => {
        pageElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
        setPageNumber(pageNumber);
      }, 100);
    }
  };

  const goToPage = (pageInput) => {
    const page = parseInt(pageInput, 10);
    if (page >= 1 && page <= numPages) {
      setPageNumber(page);
    }
  };

  // Effects
  useEffect(() => {
    if (Array.isArray(props.signerAnnotations) && props.signerAnnotations.length > 0) {
      setIsImageLocked(false);   // Unlock if annotations exist
    } else {
      setIsImageLocked(true);    // Lock if none or invalid
    }
  }, [props.signerAnnotations]);


  useEffect(() => {
    const handleClickOutside = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setEditingAnnotationId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (event) => {
      const typing = ['TEXTAREA', 'INPUT'].includes(event.target?.tagName) || event.target?.isContentEditable;
      if (event.key === 'Delete' && selectedAnnotationId && !typing) {
        askToDelete(selectedAnnotationId);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedAnnotationId]);

  useEffect(() => {
    const cleanBase64PDF = async (base64Url) => {
      try {
        const base64String = base64Url.split(',')[1];
        const binaryString = window.atob(base64String);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i++) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const isValidPDF = bytes.slice(0, 4).every((byte, index) => byte === [0x25, 0x50, 0x44, 0x46][index]);
        if (!isValidPDF) throw new Error('Invalid PDF data');
        const cleanedPdfBlob = new Blob([bytes], { type: 'application/pdf' });
        const cleanedPdfUrl = URL.createObjectURL(cleanedPdfBlob);
        setCleanedPdf(cleanedPdfUrl);
        setError(null);
      } catch (err) {
        console.error('Error cleaning PDF:', err);
        setError('Failed to load PDF. Please check the file format.');
      }
    };
    if (props.document) cleanBase64PDF(props.document);
  }, [props.document]);

  useEffect(() => {
    const container = containerRef.current;
    const handleScroll = () => {
      if (!container) return;
      const pages = Array.from(container.querySelectorAll('.page-container'));
      const containerTop = container.getBoundingClientRect().top;
      let newCurrentPage = 1;
      pages.forEach((page, index) => {
        const pageRect = page.getBoundingClientRect();
        const pageTop = pageRect.top - containerTop;
        const pageBottom = pageRect.bottom - containerTop;
        if (pageTop < container.clientHeight / 2 && pageBottom > container.clientHeight / 2) {
          newCurrentPage = index + 1;
        }
      });
      setPageNumber(newCurrentPage);
    };
    if (container) container.addEventListener('scroll', handleScroll);
    return () => {
      if (container) container.removeEventListener('scroll', handleScroll);
    };
  }, [numPages]);

  useEffect(() => {
    const handleMouseMove = (event) => {
      if (isImageLocked) setImagePosition({ x: event.clientX, y: event.clientY });
    };
    document.addEventListener("mousemove", handleMouseMove);
    return () => document.removeEventListener("mousemove", handleMouseMove);
  }, [isImageLocked]);

  useEffect(() => {
    const getImageDimensions = (imageSrc) => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.src = imageSrc;
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => reject(new Error("Failed to load image"));
      });
    };
    if (props.customImage) {
      getImageDimensions(props.customImage)
        .then(({ width, height }) => setDimensions({ width, height }))
        .catch((error) => console.error(error));
    }
  }, [props.customImage]);

  // Start every page fitted to the viewer's width (phones, tablets, desktop).
  useFitWidthZoom(mainContainerRef, setZoom);
  // Thumbnails are drawn at the side panel's width, so the panel never scrolls sideways.
  const thumbWidth = usePanelWidth(containerRef, isAsideOpen);


  const downloadPDFWithAnnotations = async () => {
    try {
      // Convert base64 PDF to ArrayBuffer
      const base64String = props.document.split(',')[1];
      const binaryString = window.atob(base64String);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      // Load the existing PDF
      const pdfDoc = await PDFDocument.load(bytes);
      const pages = pdfDoc.getPages();

      // Helper function to convert hex color to RGB
      const hexToRgb = (hex) => {
        const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
        return result ? {
          r: parseInt(result[1], 16) / 255,
          g: parseInt(result[2], 16) / 255,
          b: parseInt(result[3], 16) / 255
        } : { r: 0, g: 0, b: 0 };
      };

      // Helper function to load image from base64
      const loadImageFromBase64 = async (base64String) => {
        try {
          if (base64String.startsWith('data:image/png')) {
            return await pdfDoc.embedPng(base64String);
          } else if (base64String.startsWith('data:image/jpeg') || base64String.startsWith('data:image/jpg')) {
            return await pdfDoc.embedJpg(base64String);
          } else {
            // Try PNG first, then JPG if that fails
            try {
              return await pdfDoc.embedPng(base64String);
            } catch {
              return await pdfDoc.embedJpg(base64String);
            }
          }
        } catch (error) {
          console.error('Error embedding image:', error);
          return null;
        }
      };

      // Process annotations for each page
      for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
        const page = pages[pageIndex];
        const pageNumber = pageIndex + 1;
        const { width: pageWidth, height: pageHeight } = page.getSize();

        // Get page dimensions from our state
        const pageDim = pageDimensions.find(dim => dim.pageNumber === pageNumber);
        const scaleX = pageWidth / (pageDim?.width || pageWidth);
        const scaleY = pageHeight / (pageDim?.height || pageHeight);

        // Filter annotations for this page
        const pageAnnotations = props.annotations.filter(annotation =>
          annotation.pageNumber === pageNumber
        );

        // Add each annotation to the page
        for (const annotation of pageAnnotations) {
          try {
            // Convert coordinates (PDF coordinate system has origin at bottom-left)
            const x = annotation.x * scaleX;
            const y = pageHeight - (annotation.y * scaleY) - (annotation.height || 20) * scaleY;

            if (annotation.type === 'text') {
              // Add text annotation
              const color = hexToRgb(annotation.color || '#000000');
              const fontSize = annotation.fontSize || parseInt(annotation.size?.replace('px', '')) || DEFAULT_FONT_SIZE;

              page.drawText(annotation.printText ?? annotation.content ?? '', {
                x: (annotation.x + TEXT_PAD) * scaleX,
                y: pageHeight - (annotation.y + TEXT_PAD + fontSize) * scaleY,
                lineHeight: fontSize * TEXT_LINE_HEIGHT * scaleY,
                size: fontSize * scaleY,
                color: rgb(color.r, color.g, color.b),
              });

            } else if (annotation.type === 'image' && annotation.src) {
              // Add image annotation
              const embeddedImage = await loadImageFromBase64(annotation.src);
              if (embeddedImage) {
                const width = (annotation.width || 100) * scaleX;
                const height = (annotation.height || 50) * scaleY;

                page.drawImage(embeddedImage, {
                  x: x,
                  y: y,
                  width: width,
                  height: height,
                });
              }
            }
          } catch (error) {
            console.error(`Error adding annotation ${annotation.id}:`, error);
          }
        }
      }

      // Generate the PDF bytes
      const pdfBytes = await pdfDoc.save();

      // Create download link
      const blob = new Blob([pdfBytes], { type: 'application/pdf' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `document-with-annotations-${localDateISO()}.pdf`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      console.log('PDF downloaded successfully with annotations');

    } catch (error) {
      console.error('Error downloading PDF with annotations:', error);
      alert('Error downloading PDF. Please try again.');
    }
  };
  const iconSz = isMobile ? 14 : 18;
  const labelSz = isMobile ? '10px' : '12px';

  // Render
  return (
    <>
      {/* "Sign assigned areas" confirmation: not used for now (the signature goes
          straight into the assigned areas, see the effect above). Keep it here
          in case we go back to asking first.
      <SignSignatureBoxesDialog handleAnnotation={addPredefinedAnnotationsWithPageDims} open={props.openDialogSignBoxes} setOpen={props.setOpenDialogSignBoxes} areas={props.signerAnnotations} />
      */}
      <MultipageInfoDialog open={openMultipageInfoDialog} setOpen={setOpenMultipageInfoDialog} stamp={props.isStamp} addMultipageAnnotation={addMultipageAnnotation} onAbort={() => deleteAnnotation(multipageAnnotation.id)} />
      <DeleteAnnotationDialog findAnnotationById={id => props.annotations.find(a => a.id === id)} deleteAnnotation={deleteAnnotation} selectedAnnotationId={deleteTargetId} numPages={numPages} setDeleteAnnotationDialog={setDeleteAnnotationDialog} deleteAnnotationDialog={deleteAnnotationDialog} />

      {/* Controls Section: shared toolbar (same actions as before, restyled) */}
      <ViewerToolbar
        asideOpen={isAsideOpen}
        onToggleAside={toggleAside}
        asideIcon={isAsideOpen ? <TfiLayoutSidebarLeft size={14} /> : <TfiLayoutSidebarNone size={14} />}
        pageNumber={pageNumber}
        numPages={numPages}
        onPageInput={handlePageInputChange}
        // Previous / next go through the same handler as typing a page number.
        onPrev={() => pageNumber > 1 && handlePageInputChange({ target: { value: String(pageNumber - 1) } })}
        onNext={() => numPages && pageNumber < numPages && handlePageInputChange({ target: { value: String(pageNumber + 1) } })}
        prevIcon={<FaChevronLeft size={12} />}
        nextIcon={<FaChevronRight size={12} />}
        zoom={zoom}
        setZoom={setZoom}
        onZoomIn={zoomIn}
        onZoomOut={zoomOut}
        onResetZoom={resetZoom}
      >
        {/* Multipage */}
        {props.pendingMultipage && (
          <>
            <Tooltip title={props.isStamp ? "Stamp all pages" : "Sign all pages"}>
              <Button
                variant="contained"
                size="small"
                startIcon={props.isStamp ? <FaStamp /> : <FaSignature />}
                onClick={addMultipageAnnotation}
                sx={PILL_COMPACT}
              >
                {props.isStamp ? "Stamp All" : "Sign All"}
              </Button>
            </Tooltip>
            <Tooltip title="Abort Multi-page Annotation">
              <Button
                variant="outlined"
                size="small"
                onClick={handleAbortMultipageAnnotation}
                sx={PILL_COMPACT}
              >
                Abort
              </Button>
            </Tooltip>
          </>
        )}

        <AddTextButton
          items={quickInsertItems}
          active={props.selectedTool === 'text'}
          onAddText={() => { setPendingText(''); props.setSelectedTool("text"); }}
          onPick={(text) => { setPendingText(text); props.setSelectedTool("text"); }}
        />
      </ViewerToolbar>

      <div className="pdf-viewer-container">
        {/* Sidebar Thumbnails */}
        {isAsideOpen && (
          <aside className="pdf-thumbnail-panel scrollbar-custom1" ref={containerRef}>
            <div className="thumbnail-scroll-container">
              <Document
                file={props.document}
                loading={
                  <>
                    {[...Array(typeof numPages === 'number' && numPages >= 1 ? numPages : 1).keys()].map((_, i) => (
                      <div
                        key={`thumb_skeleton_${i}`}
                        style={{
                          width: 90,
                          height: 120,
                          borderRadius: 8,
                          margin: '0 0 18px 0',
                          background: 'linear-gradient(90deg, #e0e0e0 25%, #f5f5f5 37%, #e0e0e0 63%)',
                          backgroundSize: '400% 100%',
                          animation: 'skeleton-loading 1.4s ease infinite',
                        }}
                      />
                    ))}
                  </>
                }
              >
                {[...Array(numPages).keys()].map((pageIndex) => (
                  <div
                    key={`thumbnail_${pageIndex + 1}`}
                    id={`thumbnail_${pageIndex + 1}`}
                    className={`thumbnail-item ${pageNumber === pageIndex + 1 ? 'active' : ''}`}
                    onClick={() => thumbnailNavigation(pageIndex)}
                  >
                    <div style={{ position: 'relative', width: 'fit-content', margin: '0 auto' }}>
                      <Page
                        pageNumber={pageIndex + 1}
                        {...(thumbWidth ? { width: thumbWidth } : { scale: getScaleForPageThumbnail(pageIndex + 1) })}
                        renderTextLayer={false}
                        renderAnnotationLayer={false}
                        className="page-container"
                      />
                      {renderThumbnailOverlay(pageIndex + 1)}
                    </div>
                    <span className="thumbnail-page-number">{pageIndex + 1}</span>

                  </div>
                ))}
              </Document>
            </div>
          </aside>
        )}

        {/* Main PDF Viewer */}
        {/* No fixed height: it stretches to fill .pdf-viewer-container (the rest of the
            column on desktop, 85vh on smaller screens). A fixed 80vh left an empty
            band under the document. */}
        <main
          className="pdf-main-viewer scrollbar-custom"
          ref={mainContainerRef}
        >
          <Document
            file={props.document}
            onLoadSuccess={onDocumentLoadSuccess}
            loading={<div className="pdf-skeleton" />}
            error={<div>Error loading PDF!</div>}
          >
            {[...Array(numPages).keys()].map((pageIndex) => {
              const { width, height } = getPageSize(pageIndex + 1);
              const pageScale = getScaleForPage(pageIndex + 1) * zoom;
              const scaledWidth = width * pageScale;
              const scaledHeight = height * pageScale;
              return (
                <React.Fragment key={`pagefrag_${pageIndex + 1}`}>
                  <div
                    key={`page_${pageIndex + 1}`}
                    id={`page_${pageIndex + 1}`}
                    className="pdf-page-wrapper "
                    onClick={(event) => handleAnnotation(event, pageIndex + 1)}
                    onDoubleClick={() => {
                      setEditingAnnotationId(null);
                      setSelectedAnnotationId(null);
                    }}
                    style={{
                      position: 'relative',
                      width: scaledWidth,
                      height: scaledHeight,
                      margin: '24px auto 24px',
                      display: 'flex',
                      justifyContent: 'center',
                    }}
                  >
                    <SmoothPage
                      pageNumber={pageIndex + 1}
                      scale={pageScale}
                      renderTextLayer={false}
                      renderAnnotationLayer={false}
                      className="page-container"
                      onLoadSuccess={onPageLoadSuccess}
                    />
                    {/* Annotation Layer */}
                    <div
                      className="annotation-canvas"
                      style={{
                        width: `${scaledWidth}px`,
                        height: `${scaledHeight}px`,
                        pointerEvents: props.selectedTool ? 'auto' : 'none',
                        cursor: props.selectedTool === 'text' ? 'text' : undefined,
                        position: 'absolute',
                        top: 0,
                        left: 0,
                      }}
                    >
                      {renderAnnotations(pageIndex + 1)}
                      {showSignatureBoxes && renderSigningBoxAnnotations(pageIndex + 1)}
                    </div>
                  </div>
                  {/* Divider between pages, not after last page */}
                  {pageIndex < numPages - 1 && (
                    <div className="pdf-page-divider" style={{ height: 15 * zoom }} />
                  )}
                </React.Fragment>
              );
            })}
            {props.selectedTool === 'text' && (() => {
              const s = getScaleForPage(1) * zoom;
              const box = fitTextBox({ content: pendingText, fontSize: textSize, bold: textBold });
              return (
                <div ref={textGhostRef} className="text-ghost" aria-hidden="true"
                  style={{ position: 'fixed', top: 0, left: 0, zIndex: 9999, pointerEvents: 'none', opacity: 0 }}>
                  <div style={{
                    width: box.width * s, height: box.height * s, boxSizing: 'border-box',
                    transform: `translate(${-TEXT_PAD * s}px, ${-(TEXT_PAD + (textSize * TEXT_LINE_HEIGHT) / 2) * s}px)`,
                    padding: TEXT_PAD * s, border: '1.5px dashed #2757aa', borderRadius: 4, background: 'rgba(39,87,170,.06)',
                    fontFamily: TEXT_FONT, fontSize: textSize * s, lineHeight: TEXT_LINE_HEIGHT, whiteSpace: 'pre',
                    fontWeight: textBold ? 700 : 400, color: pendingText ? color : '#9ca3af',
                  }}>
                    {pendingText || TEXT_PLACEHOLDER}
                  </div>
                </div>
              );
            })()}
            {/* Floating Image - Locked to Cursor */}
            {isImageLocked && props.customImage && !props.openDialogSignBoxes && (
              <img
                src={props.customImage}
                alt="Floating"
                style={{
                  position: 'fixed',
                  top: `${imagePosition.y}px`,
                  left: `${imagePosition.x}px`,
                  width: `${(dimensions.width / 4) * zoom}px`,
                  height: `${(dimensions.height / 4) * zoom}px`,
                  pointerEvents: 'none',
                  transform: 'translate(-50%, -50%)',
                  zIndex: 9999,
                }}
              />
            )}
          </Document>
        </main>
      </div>
    </>
  );
};

export default PDFViewerSigning;