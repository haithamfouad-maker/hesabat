#!/bin/bash
# Builds the site: src/part1.html + every src/part*.js (in order — later parts extend earlier ones) -> index.html
set -e
cd "$(dirname "$0")"
PARTS=$(seq 2 23 | sed 's#.*#src/part&.js#')
{ cat src/part1.html; echo '<script>'; cat $PARTS; echo '</script>'; echo '</body></html>'; } > /tmp/hesabat-build.html
# published site: manifest, theme colour and icons
sed 's#<title>نظام المحاسبة</title>#<title>نظام الحسابات</title><link rel="manifest" href="manifest.json"><meta name="theme-color" content="\#14161B"><link rel="icon" href="icon-192.png"><link rel="apple-touch-icon" href="icon-192.png">#' /tmp/hesabat-build.html > index.html
rm /tmp/hesabat-build.html
node -e "const s=require('fs').readFileSync('index.html','utf8');new Function(s.split('<script>')[1].split('</script>')[0]);console.log('syntax ok')"
grep -q 'rel="manifest"' index.html && echo 'manifest ok'
