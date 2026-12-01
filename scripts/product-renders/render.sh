#!/bin/sh
# Renders the refillable tin and stick pack packshots from the real wordmark file.
# Needs Blender 5.3, ImageMagick and librsvg. Usage: render.sh <out-dir> [samples]
set -eu
here=$(cd "$(dirname "$0")" && pwd)
repo=$(cd "$here/../.." && pwd)
out=${1:?usage: render.sh <out-dir> [samples]}
samples=${2:-384}
mkdir -p "$out"
out=$(cd "$out" && pwd)
export RENDER_DIR="$out"

# Engraving textures at 8192 px: 1.10 x the wordmark's width and 1.40 x its height.
sed 's/fill="#353B29"/fill="#ffffff"/' "$repo/apps/storefront/public/images/brand/guirui-wordmark.svg" > "$out/wordmark.svg"
rsvg-convert -w 7447 "$out/wordmark.svg" -o "$out/wordmark.png"
magick -size 8192x2681 xc:black "$out/wordmark.png" -gravity center -composite -colorspace gray -depth 16 "$out/logo-mask.png"
magick "$out/logo-mask.png" -blur 0x9 -level 8%,92% -depth 16 "$out/logo-wall.png"

render() { blender -b -P "$here/${4:-tin.py}" -- "$1" "$out/$1.png" "$2" "$3" "$samples"; }
for pass in duo-tin duo-refill duo-shadow; do render "$pass" 4000 3533; done
render solo-tin 2600 4000

# The rolls put every base on the same line: y = 1000 of the 1060 canvas.
magick "$out/duo-shadow.png" -channel A -level 22%,100% +channel "$out/duo-tin.png" -composite "$out/duo-refill.png" -composite -background none -roll +0+250 "$out/duo.png"
magick "$out/duo.png" -filter Lanczos -resize 2400x2120! -depth 8 -quality 88 -define webp:alpha-quality=100 -define webp:method=6 "$out/guirui-tin-and-refill-cutout.webp"
magick "$out/solo-tin.png" -trim +repage -filter Lanczos -resize 1400x -depth 8 -quality 88 -define webp:alpha-quality=100 -define webp:method=6 "$out/guirui-tin-cutout.webp"

for pass in sticks-pack sticks-shadow; do render "$pass" 4000 3533 sticks.py; done
magick "$out/sticks-shadow.png" -channel A -level 22%,100% +channel "$out/sticks-pack.png" -composite -background none -roll +0+40 "$out/sticks.png"
magick "$out/sticks.png" -filter Lanczos -resize 2400x2120! -depth 8 -quality 90 -define webp:alpha-quality=100 -define webp:method=6 "$out/guirui-sticks-cutout.webp"

# The scroll-apart tin: one canvas per layer. "front" is the body with its mouth cut out.
for layer in body opening refill lid cap shadow; do
  blender -b -P "$here/tin_layers.py" -- "$layer" "$out/layer-$layer.png" "$samples"
done
magick "$out/layer-body.png" \( "$out/layer-opening.png" -alpha extract -negate \) \( -clone 0 -alpha extract \) \
  \( -clone 1,2 -compose multiply -composite \) -delete 1,2 -alpha off -compose CopyOpacity -composite "$out/layer-front.png"
magick "$out/layer-shadow.png" -channel A -level 22%,100% +channel "$out/layer-shadow.png"
mkdir -p "$out/tin-parts"
for layer in body refill lid front cap shadow; do
  magick "$out/layer-$layer.png" -filter Lanczos -resize 800x1888! -depth 8 -quality 88 -define webp:alpha-quality=100 -define webp:method=6 "$out/tin-parts/$layer.webp"
done
