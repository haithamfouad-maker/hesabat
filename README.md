# hesabat — نظام الحسابات

The site is served by GitHub Pages from `index.html` in this repository. Data lives in Firebase (Firestore), not here.

## Layout
- `src/part1.html`, `src/part2.js` … `src/part23.js`: the source. Order matters: later parts extend earlier functions with `hook()` (see `src/part2.js`).
- `build.sh`: joins the parts into `index.html` and checks the syntax. Never edit `index.html` by hand.
- `firestore.rules`: the Firestore security rules. Paste them in Firebase Console → Firestore → Rules after a change.
- `tests/`: browser tests on the demo company (no client data needed). Run `bash tests/run.sh` after `bash build.sh`; it needs node and Playwright with Chromium.

## Change, then publish
1. Edit a file in `src/`.
2. `bash build.sh`
3. `bash tests/run.sh` (it must end with `ALL OK`).
4. Commit `src/` and `index.html` together.
