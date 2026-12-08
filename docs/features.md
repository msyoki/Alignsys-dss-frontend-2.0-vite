# Features

What Alignsys DSS (Digital Signing Service) does, by area. For how to use each feature, see the [user manual](user-manual.docx); for how it is built, see [architecture](architecture.md).

Keep this file current: add, change or remove an entry in the same change that adds, changes or removes the feature.

---

## Accounts and sign-in

| Feature | Notes | Where |
|---|---|---|
| Sign in with email and password | Tokens kept for the browser tab; refreshed before they expire | `pages/auth/Login.jsx`, `context/AuthContext.jsx` |
| Forced password change | Accounts flagged by an admin go to Change password after sign-in | `pages/auth/ChangePassword.jsx` |
| Forgot password | Email link, timed resend, then set a new password | `pages/auth/PasswordResetRequest.jsx`, `PasswordResetConfirm.jsx` |
| Register an organisation | Waits for Alignsys approval | `pages/auth/NewCompany.jsx` |
| Register an individual account | Waits for Alignsys approval | `pages/auth/NewIndividual.jsx` |
| Edit my profile, reset password | From the account menu on every dashboard | `hooks/useProfileEditor.jsx`, `dialogs/ProfileDialog.jsx` |
| Page not found | Any unknown address | `pages/NotFound.jsx` |

## Uploading a document

| Feature | Notes | Where |
|---|---|---|
| Upload one or more files | Drag and drop or choose from the device; reorder; files are merged into one PDF with a name you choose | `components/dashboard/FileUpload.jsx` |
| Preview before upload | PDF, images, CSV, text; Office files through Office Online when `VITE_PUBLIC_FILE_URL` is set | `dialogs/UploadPreviewDialog.jsx` |
| Choose what happens next | Sign myself now, send to others to sign, save for later, or cancel | `components/dashboard/FileUpload.jsx` |

## Signing your own documents

| Feature | Notes | Where |
|---|---|---|
| Place a signature or stamp | On the current page or on every page; move and resize; Place again copies the last one | `components/viewer/PDFViewerSigningLoader.jsx`, `PDFViewerSigning.jsx` |
| Saved signatures and stamps | Choose, create (draw or upload), make default, delete; opens on Create when none are saved | `dialogs/SignatureDialog.jsx` |
| Sign with default signature | One click when a default is set. The Sign buttons wait (up to 8 s) until saved signatures are checked, so the label doesn't change | `components/viewer/PDFViewerSigningLoader.jsx` |
| Email and date on the signature | Optional, set per signature | `dialogs/SignatureDialog.jsx` |
| Every page | Confirm to copy to every page, or Abort to remove it | `dialogs/MultipageInfoDialog.jsx` |
| Text annotations | **Add Text** split button (arrow: Quick insert); a preview follows the pointer and the text starts where you click; type straight away (an empty box is removed); the box grows to the right as you type, wraps at the page's right edge, and Enter starts a new line; a bar on the selected text sets size (S/M/L), colour, bold, delete; Quick insert adds today's date, name, initials or an X; a second click or tap edits. Size and bold are sent to the annotation service | `components/viewer/PDFViewerSigning.jsx`, `viewer/TextTools.jsx` |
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
| Inbox, Outbox, Completed, Voided, Saved for later, Trashed | Search, date filters, actions per document | `components/dashboard/` |
| Document details | Signers and status, activity, comments, preview, download | `dialogs/DocumentDetailsDialog.jsx` |
| Signed document preview | Signed document and summary report | `dialogs/SignedDocumentPreviewDialog.jsx` |
| Expiry | Days left before a document expires | `common/DocExpiryDate.jsx` |
| QR verification | Anyone can open a signed document's QR page | `pages/QRPreview.jsx` |
| AI assistant and help | Questions about the open document; help bubble with how-tos | `components/assistant/` |

## Organisation admin

| Feature | Notes | Where |
|---|---|---|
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
