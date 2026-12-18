#!/bin/sh
# PIA26807, NASA/JPL-Caltech/MSSS. Preserve the published color and geometry.
# Native-resolution tiles keep a phone from decoding a 48 megapixel bitmap.
set -eu
out=public/scenes/curiosity
mkdir -p "$out"
src=$(mktemp)
trap 'rm -f "$src"' EXIT
curl -fsSL https://www.nasa.gov/wp-content/uploads/2026/12/1-pia26807-curiositys-panorama-of-mishe-mokwa-butte.jpg -o "$src"
echo "87da45cd51ae59730d9293848a49c45c233b8906532d9f62ca8f1e88e046a346  $src" | shasum -a 256 -c -
cwebp -quiet -q 86 -resize 3006 0 "$src" -o "$out/preview.webp"
cwebp -quiet -q 88 -crop 4952 166 3024 1890 -resize 720 450 "$src" -o public/scenes/curiosity.webp
for y in 0 1080 2160; do
  h=1080
  if [ "$y" = 2160 ]; then h=1035; fi
  x=0
  while [ "$x" -lt 15033 ]; do
    w=1280
    if [ "$x" = 14080 ]; then w=953; fi
    cwebp -quiet -q 91 -crop "$x" "$y" "$w" "$h" "$src" -o "$out/$x-$y.webp"
    x=$((x+1280))
  done
done
