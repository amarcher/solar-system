# Roman and the Large Magellanic Cloud

[NASA’s December 22 feature](https://www.nasa.gov/image-article/space-out-in-the-large-magellanic-cloud/) revisits a [December 7 Roman mosaic](https://science.nasa.gov/asset/roman/large-magellanic-cloud/) observed on November 9–10, 2026. The app uses the original mosaic of the bar. The article uses a different framing. The colors map the telescope filters.

NASA, STScI, Caltech/IPAC. Processing by Joseph DePasquale, Alyssa Pagan, Robert Hurt, Dario Fadda and Maxime Rizzo.

The [25% JPEG](https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M912A0QA0JKBN3A99GAVHWZQ.jpg/jcr:content/renditions/25-Res.jpg) is 13051 × 7793, SHA-256 `c29d6be278b6ae0dedd92597c224c105e5b8cc5fe4011155ad09567001614155`. The AVM header on NASA’s 2000 × 1194 rendition gives the ICRS tangent reference (80.1214985384°, −69.4588501401°) at FITS pixel (27988, 13338) in a 52205 × 31171 plane, scale 0.11 arcsec per pixel and rotation −82.345232°. Apply the offset to both the geometry and camera. The map marks the reference inside the bar. The image viewer crops the irregular edges.

Reproduce the web textures from those two NASA renditions with libwebp. Crop coordinates are zero-based from the top left. The detail rings are visual guides to NGC 1916 and LHA 120-N 119. Both tiles preserve the pixel scale of the 25% JPEG.

```sh
cwebp -q 87 -resize 3200 0 25.jpg -o lmc.webp
cwebp -q 89 -crop 6818 5128 1536 1200 25.jpg -o lmc-cluster.webp
cwebp -q 89 -crop 8132 4920 1536 1200 25.jpg -o lmc-nebula.webp
cwebp -q 83 -resize 480 0 2000x1194.jpg -o lmc-preview.webp
```
