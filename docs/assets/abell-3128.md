# Roman’s Abell 3128 field

[Release, 7 December 2026](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-cosmic-confetti-sprinkled-in-distant-galaxy-cluster/) · [NASA image page](https://science.nasa.gov/asset/roman/abell-3128/)

NASA, Caltech/IPAC, STScI. Image processing by Robert Hurt, Alyssa Pagan, Joseph DePasquale, Dario Fadda, Vihang Mehta and Maxime Rizzo. Infrared filters have assigned colors. This is a zoom through a two-dimensional release image. The blue arc and the galaxy bending its light are both behind Abell 3128.

## Files in public/scenes/abell

- [Wide field](https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M8YEM6DKGDVYNZAXYC0F3DBX.jpg/jcr:content/renditions/25.jpg) at 7159 × 3322, converted to cluster.webp with cwebp quality 93 at 4096 × 1901. The reader preview uses the Cropped.jpg rendition at 590 × 274, quality 88.
- [lens.jpg](https://assets.science.nasa.gov/content/dam/science/missions/rst/science/first-images/abell-3128/A3128_Lensing.jpg) and [jellyfish.jpg](https://assets.science.nasa.gov/content/dam/science/missions/rst/science/first-images/abell-3128/A3128_Jellyfish.jpg) are the published 1200 × 675 JPEGs. The shader samples these at their measured rotation and scale, feathering the outer 9% into the wide image.

## Approximate registration

The cropped image carries position-only metadata. To check orientation, project the 100 brightest Gaia DR3 sources within 0.55° of (52.65°, −52.59°) onto the full release's tangent plane at (52.649679°, −52.591605°). Fit a similarity to bright connected-component centroids on the 25% image. The fit with 26 stellar inliers gives an approximate crop center of (52.671116°, −52.575943°), width 0.865022° and display roll −75.46°. This placement is for visual navigation only.

OpenCV SIFT matches with a 0.8 nearest-neighbor ratio and a robust similarity fit linked the details to the 50-Res.jpg rendition (68 lens and 52 jellyfish inliers). The second fit from there to the 25% raster gave scale 0.51669 and translation (−142.54, −1035.97) pixels. See abell.ts for coefficients in top-left raster coordinates. The browser and headset use the same inverse transform. Outside those two footprints magnification reveals only the wide image's resolution.
