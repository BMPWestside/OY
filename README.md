# OY! (Only You)

Private password vault. Everything is encrypted on the device (AES-256, key from your master password) before it is saved.

## Files
- `index.html`, `styles.css`, `app.js` – the app
- `crypto.js` – encryption (master password, recovery key, Face ID unlock)
- `store.js` – saving on the device and in each person's own Google Drive (plus daily safety copies)
- `sync.js` – merges two copies of a vault item by item, so edits on two devices are both kept
- `config.js` – paste your Google OAuth Client ID here to switch on Drive sync
- `sw.js`, `manifest.json`, `icon.svg` – home-screen install and offline use
- `vendor/qrcode/` – QR codes for sharing Wi‑Fi (qrcode-generator, MIT)
- `demo.html` – one-file demo with sample data (built from the files above)

## Put it online (GitHub Pages)
1. Upload all files to a GitHub repo.
2. Settings → Pages → deploy from the `main` branch.
3. Open the Pages link on your phone and choose "Add to Home Screen".

Without a Client ID the app runs in "this device only" mode. Face ID needs the https link from GitHub Pages.

## Keep the same Google Cloud project
Each person's vault lives in the hidden OY! folder of their own Google Drive, and that folder belongs to the Google Cloud project behind the Client ID in `config.js`. A Client ID from a different project cannot see those vaults, so keep using this project (a future iPhone app should get its Client ID from the same project).
