# Alignsys DSS: frontend

The web app for **Alignsys Digital Signing Service (DSS)**. People use it to sign documents, send documents to others for signing, and track every document through to completion. Organisation admins manage their users and documents, and Alignsys super admins manage organisations and licences.

Built with **React 18**, **Vite** and **MUI v5**. It talks to the DSS backend (Django) over a REST API.

**Documentation:** [features](docs/features.md) · [architecture](docs/architecture.md) · [user manual (Word)](docs/user-manual.docx)

---

## Features

**Signing**
- Sign your own documents: place a signature or stamp on one page or on every page, then move and resize it.
- Saved signatures and stamps, with a default signature for one-click signing ("Sign with default signature").
- Draw or upload a new signature, with optional email and date/time on the signature image.
- Send documents to others: add signers, then draw each signer's signature boxes on the document.
- Signers sign in the assigned boxes from the link in their email, optionally after an SMS code (OTP).
- Text annotations, decline or void a document, and a QR code verification page for signed documents.

**Dashboard**
- Inbox (waiting for me), Outbox (waiting for others), Completed, Voided, Saved for later, Trashed.
- Document details: signers and their status, activity log, comments, preview and download.
- AI assistant panel for questions about the document you're viewing.

**Organisation admin**
- Users (add, import, edit), all of the organisation's documents and their logs, workflows.
- Reports and logs, SMTP settings, time zone.

**Super admin (Alignsys)**
- Organisations, sign-ups waiting for approval, users, individual accounts and licences.

**Integration**
- Send for signing from Alignsys EDMS / M-Files (`/integration/sendforothers/:guid`).

---

## Getting started

### Requirements
- **Node.js 18 or later** (developed on Node 22) and npm.
- A running DSS backend, plus the document and viewer services listed in `.env.example`.
- **Google Chrome**, only for the smoke tests.

### Install and run

```bash
npm install
cp .env.example .env    # then fill in the addresses (see below)
npm run dev             # http://127.0.0.1:3000
```

### Environment variables

All settings live in `.env`, which is never committed. `.env.example` lists every variable the app reads. Only variables that start with `VITE_` reach the browser, and they're fixed at build time, so rebuild after changing them.

| Variable | What it is |
|---|---|
| `VITE_AUTH_URL` | DSS backend (sign-in, users, documents, signing) |
| `VITE_CORP_URL` | Document file service |
| `VITE_VIEWER_SERVICE` | Document viewer service |
| `VITE_ANNOTATIONS_URL` | Annotations service |
| `VITE_BOT_URL` | AI assistant service |
| `VITE_PUBLIC_FILE_URL` | *Optional.* Temporary public links, used to preview Office files before upload |
| `VITE_SUPPORT_EMAIL` | *Optional.* Shown for "Request more licences" |
| `VITE_ALIGNSYS_WEBSITE`, `VITE_EDMS_WEBSITE` | Public links (logo, sign-in page). Defaults are built in. |
| `VITE_PUBLIC_IP_URL`, `VITE_GEO_IP_URL` | IP lookup recorded with signing and sign-in. Defaults are built in. |

The backend addresses are read in [`src/config/env.js`](src/config/env.js), and the public links in [`src/config/links.js`](src/config/links.js).

---

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Development server on port 3000 |
| `npm run build` | Production build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run smoke` | Browser smoke tests (below) |
| `npm run docs:manual` | Rebuild `docs/user-manual.docx` from `docs/user-manual.md` |

---

## Testing

`npm run smoke` starts a dev server on port 3010, runs every test in `tests/smoke/` in headless Chrome, and exits with code 1 if any check fails. `npm run smoke -- admin` runs only the tests whose file name contains "admin". The backend is mocked, so no server or real account is needed.

| Test | Covers |
|---|---|
| `routes.mjs` | Every route renders for a signed-out user, a user, an organisation admin and a super admin, with no errors |
| `sign-order.mjs` | Customize and Replace Signature: the signature dialog first, then current page or all pages, the signature only follows the pointer once an option is picked and that dialog has closed, and closing it cancels; Sign and Stamp ask where first; no line under the options |
| `signature-dialog.mjs` | Choosing, creating, making default and deleting saved signatures; one card each (default first with Use default, the others with Set as default and a bin) on desktop and a 360px phone; previews 200 × 76; after saving one, coming back suggests the next name, not the one just used; with 5 saved the list scrolls on a 1366 × 768 laptop with Create new in view; with 10 saved the others scroll in a box about 4 cards tall (2½ on a phone) with the count, "Scroll for more", fades top and bottom, and previews lined up with the default |
| `placing-toolbar.mjs` | Toolbar while placing a signature, Place again, Cancel |
| `multipage.mjs` | Signing every page: proceed, Abort, the dialog can't be dismissed by accident |
| `delete-in-viewer.mjs` | Deleting a placed signature through the confirmation dialog, with its location |
| `delete-dialog.mjs` | Delete dialog for signatures, stamps and text |
| `slide-dialogs.mjs` | Dialogs that use the shared slide-up animation open and close |
| `admin-settings.mjs` | Admin Workflows (pick, signers, Create tab) and Email (SMTP) panels, the SMTP confirm dialog |
| `upload-error.mjs` | A failed upload shows in the panel, not an alert: 413 too large with the size, 413 hidden by CORS, 500 on save for later; three compact lines: title, file and size (long names cut short), what to do; Try again, ✕, renaming clears it; fits 360px |
| `upload.mjs` | Upload panel (the four buttons under "What would you like to do next?": one width, centred, spaced): choose files, unusable file listed and not uploaded (list opens, only cancel works), whole-page drop, collapsible list and merge order, name, the four buttons, upload progress, 10 files on a short screen keep the buttons in view, cancel & upload again |
| `navbar-logo.mjs` | The Alignsys logo beside the menu button: hidden while the sidebar is open, shown once it's closed; fits a 360px phone |
| `sidebar.mjs` | The dashboard sidebar starts closed; the edge tab opens and closes it on desktop and a 360px phone, the choice survives a reload, and on a phone a tap outside closes it |
| `not-found.mjs` | 404 page: the address, Go to sign in / Go to dashboard, Go back; a used signing link shows the document; fits a 360px phone |
| `password-reset.mjs` | Password reset in the blue look: request, Check your email, set a new password, Password updated, expired link; fits a 360px phone; Sign in unchanged |
| `profile-dialog.mjs` | Profile dialog: opens from the account menu, a click outside keeps it open, Cancel and the ✕ close it |
| `mobile-tables.mjs` | Dashboard on phones (360px and 390px): upload illustration and button at phone size; tables fill the screen below the header, at least 5 rows in view, search and buttons on one row, Rows per page shown |
| `mobile.mjs` | Phone layouts at 390px: signing page fits the screen, Sign / Stamp / More bar and its menu, zoom slider hidden; admin tabs one row, selected tab in view |
| `add-text.mjs` | Add Text: placing preview, empty box ready to type, box grows with the text, Enter for a new line, wrapping at the page edge, style bar (size, bold), empty boxes removed, Quick insert, click again to edit, Delete key while typing |
| `personal-workflow.mjs` | Send dialog: pick a personal workflow, change its signers, Update workflow, Delete workflow |

Chrome is expected at its default Windows location. To use another, set `CHROME_PATH`:

```bash
CHROME_PATH="/usr/bin/google-chrome" npm run smoke
```

Screenshots are saved to `tests/smoke/shots/`, which git ignores. Run the smoke tests and `npm run build` before every pull request.

---

## Project structure

```
src/
  api/           Calls to the backend, one module per area (accounts, documentFiles, licensing, otp, reports)
  config/        env.js (backend addresses), links.js (public links), pdfWorker.js, muiTheme.js
  context/       AuthContext: sign-in, tokens, token refresh, the current user
  components/
    auth/        Sign-in building blocks, PrivateRoute, password check before signing
    common/      Shared building blocks: dialogKit (dialogs), buttons, filters, alerts, dates
    dialogs/     Dialogs (signature, signers, document details, confirmations, OTP, ...)
    viewer/      PDF viewers: signing, signing areas, preview, shared toolbar and hooks
    dashboard/   Dashboard tabs (Inbox, Outbox, Completed, ...) and file upload
    admin/       Organisation admin and super admin panels
    assistant/   AI assistant and help bubble
    loaders/     Loading screens and spinners
    layout/      App shell and theme colours
  pages/         One file per route (dashboards, auth, signing pages, integration)
  hooks/  utils/  styles/  data/  images/
tests/smoke/     Browser smoke tests and their sample PDF
docs/            Features, architecture, user manual
.claude/skills/  Working guides for Claude Code (update-docs, efficient-changes)
```

---

## Conventions

- **Dialogs:** build them from [`dialogKit`](src/components/common/dialogKit.jsx) (`DialogHeader`, `DialogFooter`, `PrimaryButton`, `SecondaryButton`, `ConfirmDialog`, `SlideUpTransition`), so every dialog looks and behaves the same.
- **Icons:** use [react-icons](https://react-icons.github.io/react-icons/) sets other than Font Awesome, with Lucide (`react-icons/lu`) as the first choice. Older code still uses Font Awesome; replace it when you're working in that file.
- **Addresses:** never type a server address or external link into a component. Add it to `.env`, `.env.example` and `src/config/`.
- **PDF viewers:** import `src/config/pdfWorker.js`; never set the pdf.js worker anywhere else.
- **File names:** components in PascalCase (`.jsx`), hooks as `useSomething.js`, other code in camelCase (`.js`). No version suffixes (`2`, `Merged`): replace the old file instead.
- **Copy:** British English ("organisation", "customise", "licence").

---

## Deployment

`npm run build` writes a static site to `dist/`, which any static host can serve. Configure the host to send every unknown path to `index.html`, so routes like `/admin/dashboard` work when opened directly. `web.config` does this on IIS.
