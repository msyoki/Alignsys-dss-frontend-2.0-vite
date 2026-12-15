# Architecture

How the Alignsys DSS frontend is built. For what it does, see [features](features.md); for how people use it, see the [user manual](user-manual.docx).

Keep this file current: update it in the same change that adds a route, a backend, a module or a pattern described here.

---

## Overview

A single-page app: **React 18**, **Vite**, **MUI v5**, React Router v6, axios, react-pdf (pdf.js). The production build is static files in `dist/`. Everything the app knows about servers comes from `.env` at build time.

```
Browser
  └─ main.jsx ─ App.jsx (Router + AuthProvider + routes)
        ├─ pages/            one per route
        │    └─ components/  dashboard tabs, dialogs, viewers, admin panels
        ├─ context/AuthContext.jsx   tokens, current user, refresh, 401 handling
        ├─ api/              backend calls by area (newer code)
        └─ config/           env.js, links.js, pdfWorker.js, muiTheme.js
                │
                ▼
   DSS backend (Django)     VITE_AUTH_URL      sign-in, users, documents, signers, signatures
   Document file service    VITE_CORP_URL      document files
   Viewer service           VITE_VIEWER_SERVICE
   Annotations service      VITE_ANNOTATIONS_URL
   AI assistant             VITE_BOT_URL
```

## Routes

| Path | Page | Access |
|---|---|---|
| `/login`, `/password-reset`, `/reset/:uid/:token` | `pages/auth/` | Public |
| `/change-password` | `pages/auth/ChangePassword.jsx` | Signed in (forced after sign-in when required) |
| `/company/register`, `/individual/register` | `pages/auth/NewCompany.jsx`, `NewIndividual.jsx` | Public |
| `/` | `pages/dashboards/Dashboard.jsx` | Signed in |
| `/admin/dashboard` | `pages/dashboards/AdminDashboard.jsx` | Signed in, organisation admin |
| `/super/admin/dashboard` | `pages/dashboards/SuperAdminDashboard.jsx` | Signed in, Alignsys super admin |
| `/sign`, `/selfsign/otheractions` | `pages/SigningSelfPage.jsx`, `SelfSignOtherAction.jsx` | Signed in |
| `/mail/sign/:fileurl/:signerguid` | `pages/SigningRedirectPage.jsx` | Link from the signing email |
| `/complete`, `/declined`, `/blocked` | `pages/SigningComplete.jsx`, `SigningDeclined.jsx`, `SigningBlocked.jsx` | Public (outcome of signing) |
| `/qr/preview/:guid` | `pages/QRPreview.jsx` | Public (QR code on signed documents) |
| `/integration/sendforothers/:guid` | `pages/integration/sendforothers/` (lazy-loaded) | Link from M-Files / EDMS |
| `/404`, anything else | `pages/NotFound.jsx` | Public |

`PrivateRoute` (`components/auth/PrivateRoute.jsx`) sends anyone without a signed-in user to `/login`. Admin pages check the user's role themselves.

## Sign-in and tokens

`context/AuthContext.jsx` (the `Authcontext` React context) owns sign-in:

- **Sign in:** posts to the token endpoint, stores `{ access, refresh }` in `sessionStorage` (`authTokens`), decodes the access token into `user`. Accounts that must change their password go to `/change-password`.
- **Refresh:** a timer refreshes the access token before it expires, and again when the tab becomes visible. Only one refresh runs at a time.
- **Errors:** an axios response interceptor reads the 403 `code`: `password_change_required` goes to `/change-password`; `no_licence`, `organisation_unlicensed`, `organisation_suspended` and `pending_approval` sign the user out and show the server's reason on the sign-in page. A failed token refresh (401/400) also signs out.
- **Time zone:** the user's time zone, with a per-session override, used by `utils/datetime.js` for every date shown.

Tokens are per browser tab (`sessionStorage`), so closing the tab signs out.

## Talking to the backend

- **`src/api/`** holds calls grouped by area: `accounts`, `documentFiles`, `licensing`, `otp`, `reports`. Each turns server errors into readable messages. New backend calls go here.
- **Upload errors** on the dashboard go through `utils/uploadError.js` (`describeUploadError`), which turns the axios error (status, the backend's `error`/`detail`/`message`) into the reason shown in the upload panel. A 413 from the web server without CORS headers reaches the app as a network error, so that case names the total size too.
- **Older components** still call axios directly with `config/env.js` addresses (about 16 files). Move a call into `src/api/` when you work on that component.
- **Addresses** come only from `config/env.js` (backends) and `config/links.js` (public links, with defaults), both reading `.env`.

## Signing

```
FileUpload ── "I want to sign myself now" ──► /sign (SigningSelfPage)
                                   └─ PDFViewerSigningLoader   loads the PDF, toolbar, place / sign / void / decline
                                        └─ PDFViewerSigning    renders pages, places and moves annotations
                                             ├─ SignatureDialog       choose or create a signature / stamp
                                             ├─ MultipageInfoDialog   every page: proceed or abort
                                             └─ DeleteAnnotationDialog
FileUpload ── "I want to send to others to sign" ──► AddSignersDialog ──► PDFViewerSigningAreas (draw boxes per signer) ──► send
Email link ──► /mail/sign/... (SigningRedirectPage) ──► AuthenticateGuest / OtpDialog ──► sign in assigned boxes
```

- **PDF rendering:** react-pdf. The worker is set once in `config/pdfWorker.js`; every viewer imports it.
- **Shared viewer parts** (`components/viewer/`): `SmoothPage`, `ViewerToolbar`, `useFitWidthZoom`, `usePanelWidth`, `ThumbnailOverlay`, `SignBoxVisual`, `signerColors`, `TextTools` (Add Text split button with Quick insert, and the style bar on a selected text box).
- **Text boxes** carry `content`, `fontSize` (8 / 10 / 12), `bold` and `color`; `PDFViewerSigningLoader` sends them to the annotation service as `fontSize`, `isBold` and `fontColor`.
- **Text box size** comes from `fitTextBox` / `fitTextAnnotation` in `TextTools` (text measured on a canvas): the box grows right and wraps at the page's right edge; `printText` holds the lines as shown and is what the annotation service and the PDF download get. While typing, `TextBoxEditor` keeps the text to itself and hands it back once when editing ends, so keystrokes don't re-render the pages. The frame is an inset outline so it takes no room from the text.
- **Workflows** are saved signer lists. Personal: `api/workflows/` (list), `new/workflow/`, `workflow/<id>/update/`, `workflow/<id>/delete/`, used by `AddSignersDialog`. Organisation: `api/organization/workflows/` (list), `.../create/`, `.../<id>/update/`, `organization/workflow/<id>/delete/`, managed on the admin dashboard. A signer is `{ email, phone? }`; a phone means an SMS code, and the order sent is the signing order. Saves with phones are refused when the organisation can't send SMS codes.
- **Annotations** are positions on a page (page number, x, y, width, height, page size) plus an image (signature, stamp) or text. They are sent to the backend when signing completes.
- **Send for others from M-Files** (`pages/integration/sendforothers/`) is a self-contained flow with its own `api.js`, `auth.js` and viewer (`SfoSigningAreasViewer`), lazy-loaded so it doesn't add to the main bundle.

## UI building blocks

- **Signer editor:** `components/common/SignerEditor.jsx` turns SMS OTP on or off and edits the phone for one signer; used by the send dialog and the admin Workflows panel.
- **Dialogs:** `components/common/dialogKit.jsx` (`DialogHeader`, `DialogFooter`, `PrimaryButton`, `SecondaryButton`, `ConfirmDialog`, `SlideUpTransition`). Every new dialog uses these.
- **Theme:** `config/muiTheme.js`, `components/layout/shellTheme.js`; the dashboards share `components/layout/AppShell.jsx`. The header height is `HEADER_HEIGHT` (58px) / `HEADER_HEIGHT_PHONE` (54px) in `shellTheme.js`, mirrored by the CSS variable `--header-height` in `styles/index.css` for layouts that size against the header.
- **Tables:** MUI DataGrid with `components/admin/AdminTableKit.jsx` and `components/common/` helpers (`autoSizeColumns`, `mergeActionColumns`, `TableIconButton`).
- **Icons:** react-icons, Lucide first; no Font Awesome in new code.
- **Upload panel:** `components/dashboard/FileUpload.jsx` with `styles/FileUpload.css`. While it is shown it listens for file drags on the whole window (overlay `.fu-overlay`). Files that fail the type or 20 MB check stay in its own `rejected` list and never reach `files`, so they are never uploaded. The dashboard's three upload requests report `onUploadProgress` as `uploadProgress`; conversion and merging happen on the server, so after 100% the panel shows that step without a percentage. With files attached the panel (`.fu.is-files`) has a max height of the screen below the header on wider screens; the file card shrinks and `.fu-rows` scrolls, so the name field and the four buttons never leave the screen. A rejected file keeps the list open.
- **Phones:** phone layouts are CSS media queries (max-width 767.98px) or a `windowWidth < 768` check, so desktop is untouched: narrower signing action buttons (`PDFViewerSigningLoader`), the page tools (`.sa-zoom-slider`, `.sa-page-label`, `.sa-divider` hidden in `SigningLayout.css`), swipeable admin tabs (`AdminDashboard.css` + `hooks/useSelectedTabInView.js`), and table header menus hidden on touch (`DataTable.css`). On phones the dashboard tables fill the screen below the header (`#col2` is `calc(100dvh - 64px)` at every size) and `DataTable.css` keeps the search row on one line and brings back **Rows per page**, which MUI X hides below 600px. `tests/smoke/mobile.mjs` checks the signing and admin layouts at 390px; `tests/smoke/mobile-tables.mjs` checks the dashboard tables at 360px and 390px.
- **Tables** default to 100 rows per page: `ADMIN_GRID_PROPS` in `components/admin/AdminTableKit.jsx` for admin tables, and each dashboard tab, `OtpLogs` and `ReportsOverview` set it themselves.

## Folder layout

```
src/
  api/         backend calls by area
  config/      env.js, links.js, pdfWorker.js, muiTheme.js
  context/     AuthContext
  components/
    auth/  common/  dialogs/  viewer/  dashboard/  admin/  assistant/  loaders/  layout/
  pages/       auth/, dashboards/, integration/, signing pages, NotFound
  hooks/  utils/  styles/  data/  images/
tests/smoke/   browser smoke tests (npm run smoke)
docs/          features, architecture, user manual
```

## Testing and build

- `npm run smoke`: starts Vite on port 3010 and runs `tests/smoke/*.mjs` in headless Chrome with the backend mocked. Covers every route for each kind of user, the signature dialog, placing, every-page signing, deleting, the shared dialogs, the admin Workflows and SMTP panels, and editing a personal workflow. `npm run smoke -- <name>` runs only matching tests.
- `npm run build`: production build to `dist/`. The host must send unknown paths to `index.html` (`web.config` does this on IIS).
- Refactors are checked by building before and after with `--minify false` and comparing the output statement by statement.
