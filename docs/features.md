# Features

What Alignsys DSS (Digital Signing Service) does, by area. For how to use each feature, see the [user manual](user-manual.docx); for how it is built, see [architecture](architecture.md).

Keep this file current: add, change or remove an entry in the same change that adds, changes or removes the feature.

---

## Accounts and sign-in

| Feature | Notes | Where |
|---|---|---|
| Sign in with email and password | Tokens kept for the browser tab; refreshed before they expire | `pages/auth/Login.jsx`, `context/AuthContext.jsx` |
| Forced password change | Accounts flagged by an admin go to Change password after sign-in | `pages/auth/ChangePassword.jsx` |
| Forgot password | Email link, timed resend, then set a new password. Shown in the blue look of Signed Successfully and Page not found (`AuthLayout tone="blue"`), with "DSS" under each title so people know which system the password is for; Sign in keeps its own look | `pages/auth/PasswordResetRequest.jsx`, `PasswordResetConfirm.jsx` |
| Register an organisation | Waits for Alignsys approval | `pages/auth/NewCompany.jsx` |
| Register an individual account | Waits for Alignsys approval | `pages/auth/NewIndividual.jsx` |
| Edit my profile, reset password | From the account menu on every dashboard. The profile dialog closes only with its ✕, Cancel, Save changes or Escape, not a click outside | `hooks/useProfileEditor.jsx`, `dialogs/ProfileDialog.jsx` |
| Page not found | Any unknown address, and `/404`. Same look as Signed Successfully (blue page, frosted card): the address, a tip, **Go to dashboard** (signed in) or **Go to sign in**, and **Go back**. A used signing link lands here with the document's name and "Signing already complete." | `pages/NotFound.jsx` |

## Uploading a document

| Feature | Notes | Where |
|---|---|---|
| Upload one or more files | Drop files anywhere on the dashboard or **Select File/s from Device**; a collapsible **Uploaded files** list (one line when closed; open, its rows are numbered in merge order: drag to reorder, preview, remove), **Add files**; several files are merged into one PDF with a name you choose; a greeting ("Good morning/afternoon/evening, <first name>", by the hour in the user's display time zone) and "What are we signing today?" above the drop area; on phones the illustration and button are shown smaller; unsupported or over-20 MB files are listed with the reason and never uploaded; real upload progress, then the conversion and merge step | `components/dashboard/FileUpload.jsx` |
| Upload failed | No browser alert: the panel says **Upload failed** and a compact red card (three lines) shows a short title by cause and action ("Too large to send", "Upload didn't go through", "Your session has ended", "File not accepted", "Something went wrong", "Upload timed out", "You're offline"), the file (or the document and how many files) with its size, its name cut short with the full name on hover, and one line on what to do, taken from the API response (a 413 without CORS headers reaches the app as "didn't go through" and mentions size). **Try again** repeats the same action; ✕ dismisses it; changing the files or the name clears it; the files stay. Save for later used to fail silently | `components/dashboard/FileUpload.jsx`, `pages/dashboards/Dashboard.jsx`, `utils/uploadError.js` |
| Preview before upload | PDF, images, CSV, text; Office files through Office Online when `VITE_PUBLIC_FILE_URL` is set | `dialogs/UploadPreviewDialog.jsx` |
| Choose what happens next | Under the heading **What would you like to do next?**, four buttons of one width (up to 300px, centred, with room above and 12px between them): **I want to sign myself now**, **I want to send to others to sign**, **I want to save for later**, **I want to cancel & upload again**. The panel never runs past the bottom of the screen: the open file list scrolls so the buttons stay in view | `components/dashboard/FileUpload.jsx` |

## Signing your own documents

| Feature | Notes | Where |
|---|---|---|
| Place a signature or stamp | On the current page or on every page; move and resize; Place again copies the last one. Sign and Stamp ask "current page or all pages" first (the dialog ends with the two options, no line under them). **Customize signature** and **Replace Signature** open the signature dialog first (no "Placing on" yet) and ask "current page or all pages" once one is chosen; the signature only follows the pointer after an option is picked and that dialog has closed; closing it cancels placing | `components/viewer/PDFViewerSigningLoader.jsx`, `PDFViewerSigning.jsx` |
| Saved signatures and stamps | One card per saved signature or stamp (name, preview, action, bin): the default first, outlined with a soft shadow and a solid "★ Default" tag, with **Use default**; under "or use another signature · N saved" each other one has **Set as default**, and tapping its name or preview places it; then **Create new signature** (draw or upload), whose name field suggests the next unused name ("Signature 2"), never one just saved; the saved list reloads after every save. Previews are 200 × 76px (full width × 96px on phones), the others on a faint grey so white signatures show. The others scroll in their own box, about 4 cards tall (2½ on phones, and shorter on short laptop screens), so the default and Create new signature stay in view; a fade at the bottom, and at the top once scrolled, shows there are more, the hint adds "Scroll for more", and the scrollbar sits in the side margin so the previews line up with the default (10 saved tested; 5 fit a 1366 × 768 laptop). Opens on Create when none are saved | `dialogs/SignatureDialog.jsx` |
| Sign with default signature | One click when a default is set. The Sign buttons wait (up to 8 s) until saved signatures are checked, so the label doesn't change | `components/viewer/PDFViewerSigningLoader.jsx` |
| Email and date on the signature | Optional, set per signature | `dialogs/SignatureDialog.jsx` |
| Every page | Confirm to copy to every page, or Abort to remove it | `dialogs/MultipageInfoDialog.jsx` |
| Text annotations | **Add Text** split button (arrow: Quick insert); a preview follows the pointer and the text starts where you click; type straight away (an empty box is removed); the box grows to the right as you type, wraps at the page's right edge, and Enter starts a new line; a bar on the selected text sets size (S/M/L), colour, bold, delete; Quick insert adds today's date, name, initials or an X; a second click or tap edits. Size and bold are sent to the annotation service | `components/viewer/PDFViewerSigning.jsx`, `viewer/TextTools.jsx` |
| On a phone | Every signing action stays visible (Sign, Customize signature, Place again, Stamp, Decline, Back Home), as narrower buttons that wrap onto a few rows; the page tools drop the zoom slider. Desktop is unchanged | `viewer/PDFViewerSigningLoader.jsx`, `styles/SigningLayout.css` |
| Delete a placed item | Bin icon or Delete key; confirmation shows what and where (page and position) | `dialogs/DeleteAnnotationDialog.jsx` |
| Void a document | With a reason | `dialogs/ConfirmVoidDialog.jsx` |

## Sending documents to others

| Feature | Notes | Where |
|---|---|---|
| Add signers | Email, optional phone, signing order, message, "must log in"; edit a signer's SMS code and phone after adding | `dialogs/AddSignersDialog.jsx`, `common/SignerEditor.jsx` |
| Workflows | Save a signing order and reuse it (personal and organisation workflows); edit (Update workflow) or delete your own. Signing order and SMS phones are kept | `dialogs/AddSignersDialog.jsx`, admin Workflows |
| Signature boxes | Draw each signer's boxes on the document | `components/viewer/PDFViewerSigningAreas.jsx`, `dialogs/SignersBoxDialog.jsx` |
| Signing by email link | Signers open the link, optionally confirm a password or SMS code (OTP), and sign in their boxes | `pages/SigningRedirectPage.jsx`, `auth/AuthenticateGuest.jsx`, `dialogs/OtpDialog.jsx` |
| Decline | Signer declines from the signing toolbar | `components/viewer/PDFViewerSigningLoader.jsx` |
| Outcome pages | Completed, declined, blocked | `pages/SigningComplete.jsx`, `SigningDeclined.jsx`, `SigningBlocked.jsx` |
| Substitute a signer, SMS code on or off | Originator (or admin) while the document is in progress | `dialogs/DocumentDetailsDialog.jsx` |
| Send from M-Files / EDMS | `/integration/sendforothers/:guid` | `pages/integration/sendforothers/` |

## Dashboard

| Feature | Notes | Where |
|---|---|---|
| Inbox, Outbox, Completed, Voided, Saved for later, Trashed | Search, date filters, actions per document; 100 rows per page by default (every table in the app, admin ones included) | `components/dashboard/` |
| System logo in the header | While the sidebar is closed (collapsed on desktop; phones start closed), the Alignsys logo sits beside the menu button; the page's name is kept only for screen readers. The organisation's logo on the right shows only if it uploaded one, a little smaller than the system logo | `components/layout/SystemLogo.jsx`, `components/layout/AppShell.jsx` |
| Sidebar, as in EDMS | The dashboard's sidebar starts closed and the choice is remembered for the browser tab (`ss_sidebarOpen`). The edge tab (the bump) on the sidebar's edge opens and closes it on every screen size. Below 992px the sidebar slides over the page; the bump stays above the backdrop, and a tap outside also closes it. The header is 58px high (54px on phones), the same as EDMS | `components/layout/AppShell.jsx`, `pages/dashboards/Dashboard.jsx` |
| Tables on a phone | The tables fill the screen below the header (scroll past the upload box to reach them); search, **Filters** and **Export** on one row; **Rows per page** stays in the footer | `pages/dashboards/Dashboard.jsx`, `styles/DataTable.css` |
| Document details | Signers and status, activity, comments, preview, download | `dialogs/DocumentDetailsDialog.jsx` |
| Signed document preview | Signed document and summary report | `dialogs/SignedDocumentPreviewDialog.jsx` |
| Expiry | Days left before a document expires | `common/DocExpiryDate.jsx` |
| QR verification | Anyone can open a signed document's QR page | `pages/QRPreview.jsx` |
| AI assistant and help | Questions about the open document; help bubble with how-tos | `components/assistant/` |

## Organisation admin

| Feature | Notes | Where |
|---|---|---|
| Back to DSS | The first item in the admin and super admin sidebars returns to the dashboard, with the same left arrow as Back to EDMS in EDMS | `pages/dashboards/AdminDashboard.jsx`, `pages/dashboards/SuperAdminDashboard.jsx` |
| On a phone | Admin and super admin tabs are one row you swipe sideways (the selected tab scrolls into view); tables scroll sideways inside their card and hide the column ⋮ menus | `hooks/useSelectedTabInView.js`, `styles/AdminDashboard.css`, `styles/DataTable.css` |
| Users | Add, import (CSV), edit, roles, licences | `admin/Users.jsx`, `admin/ImportUsersDialog.jsx`, `dialogs/NewUserDialog.jsx` |
| Organisation documents and their logs | Admin can manage signers | `admin/DocumentLogs.jsx`, `dialogs/AdminDocDetailsDialog.jsx` |
| Workflows | Organisation signing orders: list, rename, add, remove and reorder signers, edit a signer's SMS OTP and phone, create, delete | `pages/dashboards/AdminDashboard.jsx` (`AddSignerForm`, `SignersList`), `common/SignerEditor.jsx`, styles in `styles/AdminDashboard.css` |
| Reports, account logs, OTP activity | | `admin/ReportsOverview.jsx`, `admin/ActivityLogs.jsx`, `admin/OtpLogs.jsx` |
| Settings | Time zone, organisation logo, SMTP (mailer) settings, the organisation's own SMS provider | `admin/TimeZoneSettings.jsx`, `admin/CompanyEdits.jsx`, `admin/SmsProviderSettings.jsx` |

## Super admin (Alignsys)

| Feature | Notes | Where |
|---|---|---|
| Organisations | Licences, suspend, edit | `admin/Companies.jsx`, `admin/CompanyLicenseDialog.jsx` |
| Pending approval | Approve or reject new organisations and individuals | `admin/NewCompanies.jsx`, `dialogs/ApproveCompanyDialog.jsx` |
| Users and individual accounts | | `admin/SuperAdminUsers.jsx`, `admin/IndividualAccounts.jsx` |
| Reports, document stats, OTP activity | | `admin/ReportsOverview.jsx`, `admin/DocumentStats.jsx`, `admin/OtpLogs.jsx` |
