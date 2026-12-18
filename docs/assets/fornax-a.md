# Roman’s view of Fornax A and NGC 1317

[7 December 2026 release](https://science.nasa.gov/missions/roman-space-telescope/in-single-new-image-nasas-roman-captures-galaxy-in-flux/) · [Image and credits](https://science.nasa.gov/asset/roman/fornax-a/)

NASA, STScI, Caltech/IPAC. Processing by Alyssa Pagan, Joseph DePasquale, Robert Hurt, Dario Fadda and Maxime Rizzo. The colors represent telescope filters. The camera moves over a flat image. The view illustrates a direction and angular size on the sky.

The [uncropped NASA JPEG](https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M90ZZTSTZEH4SZN6SVCJZVN4.jpg) measures 7559 × 4994. The local WebP copies use cwebp with widths 4096 and 780 at qualities 94 and 90, respectively. The screen and headset frame the central 64% of each axis to omit the unobserved steps at the edges. The 4096-pixel version provides a continuous background while the two close-ups load.

## Registration

The embedded AVM header describes the original 30237 × 19976 tangent plane. In ICRS the reference is (50.6476631048°, −37.1624376742°) at FITS pixel (13275, 12243). The image scale is 0.11 arcseconds per pixel. The first column of the CD matrix is (−1.663926593774e−5, −2.562765702053e−5) degrees per pixel. With east to the left the horizontal axis therefore rolls −57.00555°. The chart accounts for the off-center reference pixel in both the mesh and the camera shift.

For navigation, bright centers were measured on the JPEG in zero-based pixels from top left. The larger galaxy peaks at (3538, 2279) and the spiral at (2784, 1873). The direction of the first peak gives the chart marker at approximately (50.67383°, −37.20802°). These are visual landmarks. The tests project both points into portrait and landscape views.

## Detail at the two galaxy centers

The [full NASA rendition](https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M90ZZTSTZEH4SZN6SVCJZVN4.jpg/jcr:content/renditions/100.jpg) measures 30237 × 19976. Both close-ups use this same color treatment. The separately published detail pictures have a different brightness curve that produced visible boundaries in the overview.

Run these commands from the project root with the full rendition saved as `fornax100.jpg` and temporary files outside the public assets.

```sh
djpeg -crop 2560x2304+12864+7968 -outfile /tmp/fcore.ppm fornax100.jpg
djpeg -crop 2560x2304+9856+6336 -outfile /tmp/fspiral.ppm fornax100.jpg
cwebp -q 94 /tmp/fcore.ppm -o public/scenes/fornax-core.webp
cwebp -q 94 /tmp/fspiral.ppm -o public/scenes/fornax-spiral.webp
```

Each tile uses the original pixel scale. The atlas and stereo viewer fade its outer 9% into the background. If either request fails, the background still covers that region.
