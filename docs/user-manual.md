# Alignsys DSS: user manual

How to sign documents, send them to others and track them with Alignsys Digital Signing Service.

- [Signing in](#signing-in)
- [The dashboard](#the-dashboard)
- [Uploading a document](#uploading-a-document)
- [Signing a document yourself](#signing-a-document-yourself)
- [Sending a document to others](#sending-a-document-to-others)
- [Signing a document you were sent](#signing-a-document-you-were-sent)
- [Tracking a document](#tracking-a-document)
- [Your profile and password](#your-profile-and-password)
- [For organisation admins](#for-organisation-admins)
- [For Alignsys super admins](#for-alignsys-super-admins)

---

## Signing in

1. Open DSS and enter your email and password, then select **Sign in**.
2. If your administrator asked you to change your password, you'll go straight to **Change password**. Choose a new one to continue.

**Forgot your password?** On the sign-in page, select **Forgot password?**, enter your email and follow the link in the email you receive. The link lets you set a new password.

**New to DSS?** On the sign-in page, register an **Organization** or an **Individual** account. Alignsys approves new accounts; you'll get an email when yours is ready.

You stay signed in while the browser tab is open. Closing the tab signs you out.

## The dashboard

The left menu has your document folders:

| Folder | What's in it |
|---|---|
| **Inbox** | Documents waiting for you to sign |
| **Outbox** | Documents you sent that are waiting for others |
| **Completed** | Documents everyone has signed |
| **Voided** | Documents that were voided or declined |
| **Saved for later** | Documents you uploaded and haven't sent or signed yet |
| **Trashed** | Documents you deleted |

Select a document to see its details, or use the search and date filters above the list. Admins also see **Administration** in the menu.

## Uploading a document

1. Select **Upload a document**, then drag files in or choose **Select files from device**.
2. Preview a file with the eye icon, remove one with the bin, or drag to change the order. Several files are merged into one PDF; give it a name.
3. Choose what to do next:
   - **I want to sign myself now**
   - **I want to send to others to sign**
   - **I want to save for later**
   - **I want to cancel & upload again**

## Signing a document yourself

1. The document opens in the signing viewer.
2. Choose where your signature goes:
   - **Sign with default signature** (if you've set a default) or **Sign** to choose one. While the page checks your saved signatures you'll briefly see "Checking your saved signatures…" in their place.
   - In the signature window, pick a saved signature or stamp, or create one by drawing or uploading an image. You can add your email and the date and time to it, make it your default, or delete ones you no longer need.
3. Click or tap the page where the signature should go. While you're placing it, the toolbar shows **Cancel** if you change your mind.
4. Move it by dragging and resize it from the corner. **Place again** puts a copy of the same signature on the page.
5. **Every page:** if you chose to sign all pages, a window asks you to confirm. **I understand, proceed** copies the signature to every page in the same position; **Abort** removes it.
6. To remove something you placed, select its bin icon (or press Delete). The confirmation shows what it is and where it is, for example "Page 3 of 10 · bottom right".
7. When you're done, select **Complete signing**.

From the toolbar you can also add text or void the document (**Void the document**, with a reason).

To add text:
1. Select **Add Text**, then click the page where the text should start (a faint box follows the pointer), and type. The box grows as you type and, at the edge of the page, carries on onto a new line. Press **Enter** for a new line and **Esc** to finish. A box you leave empty disappears.
2. To insert something ready-made, select the arrow next to **Add Text** and choose **Today's date**, **My name**, **My initials** or **Cross mark (for a box)**, then click the page.
3. Select a text box to show its bar: **S**, **M** or **L** for size, a colour, **B** for bold, and the bin to delete it. Click the text again (or tap it on a phone) to change the words. Drag it to move it.

## Sending a document to others

1. After uploading, choose **I want to send to others to sign**.
2. Add each signer: email, and optionally a phone number for an SMS code. Turn on **Must log in** if they need a DSS account to sign.
3. Set the signing order with the up and down arrows, and add a message if you like. To change a signer's SMS code or phone number, select the pencil on their row, turn **SMS OTP verification** on or off, and select **Save**. To reuse this list later, select **Save this signing order as a workflow**; next time choose **Use a saved workflow**. After choosing one of your own workflows you can add, remove, reorder or edit its signers and select **Update workflow** to save the changes, or **Delete workflow**.
4. Select **Place signature boxes** and draw each signer's boxes on the document. Each signer has their own colour.
5. Select **Send for signing**. Signers get an email with a link.

You can also start this from M-Files or Alignsys EDMS with **Send for signing**, which opens DSS with the document ready.

## Signing a document you were sent

1. Open the link in the email.
2. If the sender asked for it, confirm your password or enter the SMS code sent to your phone.
3. Your signature boxes are highlighted. Place your signature in each one, then complete signing.
4. To refuse, select **Decline** and give a reason.

Signed documents carry a QR code. Scanning it opens the document's verification page in DSS, so anyone can check it.

## Tracking a document

Select a document in any folder to open **Document details**:

- signers and whether each has signed, with the time
- the activity log and comments
- **Preview** and **Download**

If you sent the document and it's still in progress, you can:

- **Substitute** a signer who hasn't signed yet with someone else
- turn the SMS code on or off for a signer

## Your profile and password

Open the account menu (your name, top right) for **Edit my profile** and **Change password**.

---

## For organisation admins

Open **Administration** from the menu.

| Section | What you can do |
|---|---|
| **Users** | Add a user, import users from a CSV file, edit details, roles and licences |
| **Documents** | See all of the organisation's documents and their logs; manage signers like the sender can |
| **Workflows** | Organisation signing orders that everyone can use. **Saved workflows** lists them: pick one to rename it (pencil next to the title), add or remove signers, change the signing order with the up and down arrows, or select a signer's pencil to turn **SMS OTP verification** on or off and change their phone number, then **Update Workflow**, or **Delete workflow**. **Create new workflow** takes a title and the signers in order, then **Save Workflow**. |
| **Reports**, **Account logs**, **OTP activity** | Usage and activity |
| **Settings** | Time zone, organisation logo, your own SMS provider, and **Mailer SMTP settings**: the current server on the left; on the right fill in only what changes, then **Update configuration** and confirm (**Clear** empties the form) |

## For Alignsys super admins

Open **Super Admin Dashboard** from the menu.

| Section | What you can do |
|---|---|
| **Organisations** | Licences, edit, suspend |
| **Pending Approval** | Approve or reject new organisations and individuals |
| **Users**, **Individual Accounts** | Every account |
| **Reports**, **Document Stats**, **OTP Activity** | Usage across all organisations |
