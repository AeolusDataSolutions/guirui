#!/usr/bin/env bash
# Renders index.html to recipe-card.pdf (A6, two pages) with headless Chrome.
set -euo pipefail
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Print-size copies of the step art (about 50 mm wide at 300 dpi) keep the PDF small.
SRC="$DIR/../../../apps/storefront/public/images/brew"
mkdir -p "$DIR/img"
for n in step-1-sift step-2-pour step-3-whisk; do
  magick "$SRC/$n.webp" -resize 600x600 -quality 85 "$DIR/img/$n.jpg"
done
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
"$CHROME" --headless=new --disable-gpu --no-pdf-header-footer \
  --print-to-pdf="$DIR/recipe-card.pdf" "file://$DIR/index.html"
echo "wrote $DIR/recipe-card.pdf"
