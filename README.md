# HonesTech Repair Orders — Web App with Login
Firebase Auth + Firestore single‑page app for tracking repair orders with secure, per‑account data.

## Features
- Email/password login & registration (Firebase Auth).
- Each account (shop) has its own **orders** subcollection.
- RO form: customer + vehicle + complaint/diagnosis + labor + parts.
- Auto‑calculate tax, fees, discounts, totals.
- Search & filter by status.
- Export CSV for bookkeeping.
- Secure Firestore rules: only the signed‑in shop owner can access their data.

## Quick Start
1) **Create Firebase Project**
   - https://console.firebase.google.com → *Add project*
   - Enable **Authentication** → **Sign‑in method** → turn on *Email/Password*.
   - Enable **Firestore Database** → start in *Production mode*.

2) **Add a Web App**
   - Project settings → *General* → *Your apps* → *Web app* → *Register app*.
   - Copy your config (apiKey, authDomain, projectId, etc.).

3) **Configure the App**
   - Open `app.js` and paste your Firebase config into `firebaseConfig`.

4) **Secure the Database**
   - In Firebase console → Firestore → *Rules* → replace with `firestore.rules` contents from this repo → *Publish*.

5) **Run Locally**
   - Just open `index.html` in a modern browser.
   - Or use `firebase-tools` for local hosting:
     ```bash
     npm i -g firebase-tools
     firebase login
     firebase init hosting
     # select this folder, set as single-page app (y), skip GitHub deploy
     firebase deploy
     ```

## Roles & Team Members (Optional)
- This starter locks data to the owner's `uid`.
- For multiple techs under one shop, create documents in `/shops/{shopUid}/members` with `uid` and grant access in rules:
  ```
  allow read, write: if request.auth != null && (request.auth.uid == shopUid || exists(/databases/$(database)/documents/shops/$(shopUid)/members/$(request.auth.uid)));
  ```

## Common Tweaks
- **PDF/Print invoices:** add a print stylesheet and a “Print” button (easy).
- **Deposits & payments:** expand `payment` with amounts and timestamps.
- **Images:** add file uploads via Firebase Storage (enable in console).
- **Field validation:** enforce required fields before saving.
- **Phone-friendly:** this UI is responsive, but you can enlarge tap targets further.

## Support
Paste your Firebase config here and you’re live. If you want me to wire in your logo, invoice printout, or multi‑user roles, say the word.
