# SN 2023ono in ESO 480-G11

The atlas uses the [NASA Hubble release of December 16, 2026](https://science.nasa.gov/missions/hubble/nasas-hubble-catches-an-exploding-star/). The [original JPEG](https://assets.science.nasa.gov/content/dam/science/missions/hubble/stars/supernovae/Hubble_SN2023ONO_v2_final.jpg) is stored unchanged as `public/scenes/sn2023ono.jpg`, 512 × 452 pixels, SHA-256 `0ddc7eb9804447f2967bc67962c5a23ca54175294757cc673c2cbe37f8614030`. Zooming magnifies those pixels. The atlas crops to the viewport and adds a temporary position marker.

Credit NASA, ESA, STScI, R. Foley (UCSC). Image processing by A. Pagan (STScI). See [NASA media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). This is an educational use with attribution. Review third-party credits before any commercial reuse. The Orion mosaic’s license applies only to that separate asset.

## Approximate registration

The JPEG provides no sky calibration. We measured two stars in it, using pixel centers at half integers from the upper left. We queried [ESA’s Gaia archive](https://gea.esac.esa.int/archive/) for the following DR3 sources. The last two columns are the proper motions in milliarcseconds per year.

| Gaia DR3 | x, y in pixels | RA, Dec in degrees at 2016.0 | μα* | μδ |
| --- | --- | --- | --- | --- |
| 5079043679312509312 | 285.61, 275.35 | 43.60770483, −22.50103579 | 13.304 | 8.102 |
| 5079043709376020224 | 431.95, 49.19 | 43.61677826, −22.50567870 | 9.744 | −10.325 |

For an illustrative epoch of 2024.0, advance the positions eight years using the tabulated proper motions, dividing μα* by cos δ for the RA component. This epoch approximates the observations and does not date the composite. Fit a translation, rotation and uniform scale in a west-positive, north-positive tangent plane. The center at (256, 226) is approximately (43.60761732°, −22.50306492°), with 7.79812 pixels per arcsecond and camera roll +2.65507 radians. This two-star fit cannot constrain distortion.

As an independent check, the [Purdue Bright Supernova listing](https://physics.purdue.edu/brightsupernovae/sn2023/snmag.html) gives 02h 54m 25.843s, −22° 30′ 09.43″ for [SN 2023ono](https://www.wis-tns.org/object/2023ono). This projects to (263.27, 236.30), within one pixel of the measured blue point at (264.04, 236.20). The object was discovered in August 2023. The article date describes the release of this image.
