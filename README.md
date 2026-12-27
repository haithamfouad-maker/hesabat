# hesabat — نظام الحسابات

A multi-company, double-entry accounting web app in Arabic (RTL), served by GitHub Pages from `index.html`.
Data lives on each device (IndexedDB) and in Firebase Firestore — never in this repository.

**Start with [`PRP.md`](PRP.md)** (Arabic): features, locked accounting decisions, security setup, data model,
code map, deployment, version history and open requests. [`CLAUDE.md`](CLAUDE.md) holds the working rules for
Claude; [`docs/AUDIT_PROMPT.md`](docs/AUDIT_PROMPT.md) the owner's code-audit standards.

## Layout
- `src/part1.html`, `src/part2.js` … `src/part28.js`: the source. Order matters: later parts extend earlier
  functions with `hook()` (see `src/part2.js`). PRP.md section 7 says what each part holds.
- `build.sh`: joins the parts into `index.html` and checks the syntax. Never edit `index.html` by hand.
- `firestore.rules`: Firestore security rules (pasted by hand in Firebase Console → Firestore → Rules).
- `sw.js`, `manifest.json`, `icon-*.png`: offline shell and installable app.
- `tests/`: browser tests on the built page with a demo company and a simulated Firestore (no client data).

## Change, then publish
1. Edit a file in `src/`, bump `APP_VERSION` in `src/part2.js`.
2. `bash build.sh`
3. `bash tests/run.sh` (needs node and Playwright with Chromium; it must end with `ALL OK`).
4. Update `PRP.md` (version history, decisions, features).
5. Commit `src/` and `index.html` together on a branch, open a pull request, merge it. Pages updates in about
   two minutes.

The repository must stay public: GitHub Pages on a free account does not serve private repositories.
