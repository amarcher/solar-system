#!/bin/sh
# Resample the existing Solar System Scope maps (CC BY 4.0).
# Run from the project root with libwebp's cwebp installed.
set -eu
for id in mercury venus earth mars jupiter saturn uranus neptune; do
  case "$id" in
    jupiter) width=512; quality=72 ;;
    earth) width=384; quality=65 ;;
    *) width=256; quality=65 ;;
  esac
  cwebp -quiet -resize "$width" "$((width / 2))" -q "$quality" \
    "public/textures/2k/${id}_diffuse.jpg" -o "src/components/scene/planetPreviews/$id.webp"
done
