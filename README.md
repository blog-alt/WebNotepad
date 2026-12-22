# WebNotepad

A lightweight online text editor made with plain HTML, CSS, and JavaScript. No registration, database, or build tools are required.

## Files
- `index.html` — page structure and SEO metadata
- `style.css` — responsive light/dark interface
- `script.js` — documents, local autosave, file opening/downloading, tabs, search, and keyboard shortcuts
- `favicon.svg` — browser icon

## Run locally
Open `index.html` in a modern browser. For best results, serve the folder with any static web server.

## Publish with GitHub Pages
1. Upload all files to the root of your GitHub repository.
2. In GitHub, open **Settings → Pages**.
3. Choose **Deploy from a branch**, select `main` and `/ (root)`, then save.
4. Wait for GitHub Pages to publish the site.

## Notes and privacy
- No account or server database is used.
- Documents are saved in the visitor's browser using local storage. They are not synced between devices and may be cleared if browser site data is deleted.
- Opening a file reads it locally in the browser. Download creates a `.txt` file with the filename the visitor chooses.
- Do not use this browser-only editor as the sole storage location for important documents; download a backup.

## Advertisements
An advertisement placeholder is included below the editor. Replace the placeholder content in `index.html` with the ad code supplied by your approved advertising provider, following that provider's policies. Do not paste ad code until your account and site are approved.

## Customization
Edit the title, description, colors, and ad placeholder in `index.html` and `style.css`. No dependencies or database configuration are needed.
