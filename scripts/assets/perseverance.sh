#!/bin/sh
# NASA/JPL-Caltech/ASU/MSSS/L. Mehall, enhanced-color PIA26835.
# Preserve the full mosaic in native-resolution tiles, same grid on screen and in XR.
set -eu
out=public/scenes/perseverance
mkdir -p "$out"
src=$(mktemp)
trap 'rm -f "$src"' EXIT
curl -fsSL https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia26/pia26835/PIA26835.png -o "$src"
echo "99082c75c466e26d3910530a3bcb8f687552f7306f944ebc9e042bdb3b23102b  $src" | shasum -a 256 -c -
cwebp -quiet -q 88 -resize 3072 0 "$src" -o "$out/preview.webp"
cwebp -quiet -q 88 -crop 1590 520 4032 2520 -resize 720 450 "$src" -o public/scenes/perseverance.webp
for y in 0 1200 2400 3600; do
  h=1200
  if [ "$y" = 3600 ]; then h=1169; fi
  x=0
  while [ "$x" -lt 22895 ]; do
    w=1536
    if [ "$x" = 21504 ]; then w=1391; fi
    cwebp -quiet -q 90 -crop "$x" "$y" "$w" "$h" "$src" -o "$out/$x-$y.webp"
    x=$((x+1536))
  done
done
