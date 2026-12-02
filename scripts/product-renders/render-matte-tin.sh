#!/bin/sh
# Regenerate the storefront WebP files from the packed, approved finish proof.
set -eu
here=$(cd "$(dirname "$0")" && pwd)
proof=${1:?usage: render-matte-tin.sh path/to/packed-proof.blend output-dir}
destination=${2:?usage: render-matte-tin.sh path/to/packed-proof.blend output-dir}
passes=$(mktemp -d)
trap 'rm -rf "$passes"' EXIT
mkdir -p "$destination/tin-parts"

blender -b "$proof" -P "$here/matte-tin.py" -- "$passes"
magick "$passes/body.png" "$passes/opening.png" -compose DstOut -composite "$passes/front.png"
# Separate the foreground so the shadow can fade to clear without touching the product.
shadow() {
  magick "$1" "$2" -compose DstOut -composite "$passes/shadow-raw.png"
  magick "$passes/shadow-raw.png" -alpha extract -strip -level 6%,100% \
    -fx "0.66*u*min(1,min(i,w-1-i)/$3)*min(1,min(j,h-1-j)/$4)" "$passes/shadow-alpha.png"
  magick "$passes/shadow-raw.png" "$passes/shadow-alpha.png" -compose CopyOpacity -composite "$5"
}
shadow "$passes/shadow-composite.png" "$passes/body.png" 115 70 "$passes/shadow.png"

webp() {
  magick "$1" -filter Lanczos -resize "$2" -depth 8 -quality 89 \
    -define webp:alpha-quality=100 -define webp:method=6 "$3"
}

for part in shadow body refill lid front cap; do
  webp "$passes/$part.png" '800x1888!' "$destination/tin-parts/$part.webp"
done

for name in solo-tin duo solo-refill; do
  shadow "$passes/$name.png" "$passes/$name-object.png" 225 120 "$passes/$name-shadow.png"
  magick "$passes/$name-shadow.png" "$passes/$name-object.png" \
    -compose Over -composite "$passes/$name-clean.png"
done
magick "$passes/duo-clean.png" -gravity south -background none -splice 0x26 \
  -gravity north -splice 0x158 "$passes/duo-padded.png"
webp "$passes/solo-tin-clean.png" 1100x "$destination/guirui-tin-cutout.webp"
webp "$passes/duo-padded.png" '1800x1590!' "$destination/guirui-tin-and-refill-cutout.webp"
webp "$passes/solo-refill-clean.png" 1100x "$destination/guirui-refill-cutout.webp"
