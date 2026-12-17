# Roman galactic-centre image on the sky

`public/textures/roman/galactic_center_2k.jpg` is NASA's 1809 × 2000 rendition of the Nancy Grace Roman Space Telescope's first-light Milky Way core mosaic (released 7 December 2026). It is re-encoded at JPEG quality 86 and is otherwise unchanged: no crop, colour change or reprojection. Source URL, hashes and fit results are in [roman-galactic-center.json](roman-galactic-center.json). The prepare script is `scripts/assets/prepare_roman_galactic_center.py`.

## Source and credit

- Asset page: <https://science.nasa.gov/asset/roman/galactic-center/>. The full mosaic is 97,501 × 107,819 pixels, made from 28 WFI fields in five filters (F062, F106, F158, F184, F213), proposal 1054.
- Credit, as the caption gives it: **NASA, STScI, Caltech/IPAC**. Image processing: Alyssa Pagan, Joseph DePasquale (STScI), Robert Hurt (Caltech/IPAC), Dario Fadda (STScI), Maxime Rizzo (NASA-GSFC).
- [NASA images and media guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/) say NASA content is "generally not subject to copyright in the United States". Don't imply endorsement, and don't use NASA logos. Educational permission sits under NASA's non-commercial heading, so **confirm app use with the NASA brand team before release**.

## Placement

NASA's asset page gives the object position (Sgr A*: RA 17:45:40.04, Dec −29:00:28.1) and "3.42 x 3.35 degrees", but no projection, orientation or pixel scale. The placement was fitted instead:

1. Detect the 300 brightest compact sources in the 1809 × 2000 image. Ignore the black mosaic borders.
2. Query 2MASS (IRSA TAP) for stars with K < 4.5 within 3° of Sgr A*. That gives 258 stars, a better match for Roman's infrared bands than the app's optical catalogue, which has only 4 stars in this field.
3. Search scale, rotation and flips by offset voting. Then refine an affine map from galactic (l, b) offsets to pixels by iterative nearest-neighbour least squares.

Result: **90 matched stars, 0.38 px rms** (about 2.3″). The scale is 607.6 px per degree on both axes, so the field is 2.98° × 3.29°. That agrees with 97,501 × 107,819 Roman pixels at 0.11″. The image is aligned to galactic coordinates and rotated 0.6°. Galactic longitude increases to the right and latitude increases downward: a 180° turn from the usual galactic-north-up layout, with no mirroring. As an independent check, Sgr A* lands at pixel (714.5, 1247.3), next to the warmest blurred region of the image at (718, 1254).

`src/data/romanGalacticCenter.ts` holds the affine and maps image pixels → (l, b) → J2000 RA/Dec. A flat affine in (l, b) is fine within 2° of the plane; the error is under 0.1 px.

## Atlas integration

Open `/?atlas=galactic-center` and tap the ring, or go directly to `/?atlas=galactic-center&image=roman`. A matching NASA report links to the same chart. Sky and Orrery retain their normal backgrounds.

The atlas projects a 32 × 32 grid through the pixel fit. The camera turns to the published orientation as it approaches. It excludes a 7% margin at each edge to avoid the irregular mosaic boundary. The center control marks the direction of Sagittarius A* for a few seconds. The infrared image shows the surrounding region at much lower resolution than the black hole itself.

## Size and quality

The local 1809 × 2000 JPEG is 1.43 MB and uses about 18 MiB decoded with mipmaps. It loads only on an explicit image request. Further zoom magnifies these pixels. Finer detail would require higher-resolution tiles.

The original image, fit and preparation script came from project commit `ae11c37`. The release review noted above remains open.
