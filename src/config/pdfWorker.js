// pdf.js runs in a worker script. Every PDF viewer imports this file, so the
// worker is set up once, in one place (it used to be repeated in each viewer).
import { pdfjs } from 'react-pdf';

pdfjs.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjs.version}/pdf.worker.js`;
