# Orion in Roman and Hubble

The [NASA release](https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-image-of-orion-nebula-showcases-widespread-star-birth/) and [image page](https://science.nasa.gov/asset/roman/orion-nebula/) date the release to 7 December 2026. Roman's Wide Field Instrument combined eight fields. Colors represent infrared filter measurements.

Credit goes to NASA, STScI and Caltech/IPAC. Joseph DePasquale, Robert Hurt, Alyssa Pagan, Dario Fadda and Maxime Rizzo processed the image. The earlier [Hubble Orion mosaic](https://esahubble.org/images/heic0601a/) opens separately and includes ground-based data. The two views have different filters, coverage, resolution and orientation.

## Local assets

Both files are unmodified NASA JPEGs under public/scenes.

- [roman-orion.jpg](https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/STScI-01M912197P56F57W76FA1F75HH.jpg/jcr:content/renditions/1913x2000.jpg) is 1913 × 2000. SHA-256 is 5006ac71f3e40fea3e7b33bceb4a764b5ebbf82b250a0d64f74c0595fa0268c5.
- [roman-orion-preview.jpg](https://assets.science.nasa.gov/dynamicimage/assets/science/missions/rst/releases/2026/12/STScI-01M912197P56F57W76FA1F75HH.jpg?w=640&h=640&fit=clip) is 612 × 640. SHA-256 is 1d807a1d87cbcf6066632f89f0df1e44477e55f55c06e866e98dfce136ee46bf.

## Sky placement

The full JPEG's embedded AVM metadata specifies an ICRS tangent projection. On the original 55320 × 57844 raster the reference pixel is (42026, 7729) from the bottom left, counting from one. Its sky position is (83.1479857731°, −5.75880723219°). The CD matrix in degrees per pixel is

    -2.647326714233e-05    1.525805040363e-05
     1.525805040363e-05    2.647326714233e-05

Apply the matrix to the offset from that pixel to (27660.5, 28922.5), then invert the tangent projection. This gives the central direction (83.854767°, −5.416530°). A one-pixel step to the right gives a counterclockwise roll of 29.891° from west. The atlas approximates the original plane with this centered tangent plane at 0.11 arcseconds per original pixel. The chart points to M42 at (83.82°, −5.3875°), around (1007, 991) on the displayed raster from the top left.

Nine catalog stars within 0.7° on each coordinate of the mosaic center landed on bright pixels in the JPEG. One other catalog star landed outside the observed area. The browser excludes the outer ten percent on each edge. The headset presents the full published mosaic on a flat panel, including unobserved edges.

## Matching the Hubble footprint

[Compare the two mosaics](https://spaceexplorer.tech/?atlas=orion-pair&image=both). The left side uses the [ESA/Hubble mosaic with ground-based data](https://esahubble.org/images/heic0601a/). The right samples the existing Roman JPEG directly. The original images remain available independently. Differences in filters, color assignments, observing dates and resolution limit interpretation. This is a visual comparison of dust and stars, unsuitable for measuring changes over time.

For the 4000 × 4000 Hubble raster, take pixel positions from the upper left and set x = X/4000 − 0.5 and y = Y/4000 − 0.5. The corresponding pixel in the 1913 × 2000 Roman raster is

    U = 1020.75212 + 490.57407 x − 282.12369 y
    V = 1033.71902 + 282.12369 x + 490.57407 y

Both shaders use the same transform with the vertical axis flipped for texture coordinates. The Hubble field spans about 566 Roman pixels. Zooming in makes the difference in sampling particularly apparent.

The published framing gave the initial scale, rotation and center. I refined these with brightness-weighted centroids of local peaks, keeping the nearest unique matches and reducing the maximum residual from 6 to 1.2 Roman pixels in successive least-squares fits. The fit used 85 matches outside the lower-right quadrant. In that reserved quadrant 48 peaks matched within two Roman pixels with a median separation of 0.154 pixels. This statistic describes accepted matches only. The atlas tests retain three reference pairs and check coverage at the corners. Repeat the alignment if either raster changes.
