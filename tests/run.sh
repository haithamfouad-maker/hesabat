#!/bin/bash
# Runs every check against the built index.html (no real client data needed: the demo company is used).
# Needs node + playwright with Chromium.
cd "$(dirname "$0")" || exit 1
fail=0
run() { echo "--- $1"; if ! timeout 400 node "$@" ../index.html; then fail=1; fi; }
node merge_unit.js ../src/part12.js || fail=1
run smoke.js; run hist.js; run sync2.js; run viewer.js; run review.js; run tap.js; run sort.js; run pay.js; run cells.js; run books.js; run typing.js; run xss.js
[ $fail = 0 ] && echo "ALL OK" || echo "SOMETHING FAILED"
exit $fail
