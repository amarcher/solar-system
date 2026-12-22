# Shackleton and the lunar south pole

Run `node scripts/build-shackleton.mjs` or pass a local copy of [LDEM_85S_40M.IMG](https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/LDEM_85S_40M.IMG) from the LRO Lunar Orbiter Laser Altimeter team, NASA GSFC / MIT. The script verifies the source hash. The [PDS label](https://imbrium.mit.edu/DATA/LOLA_GDR/POLAR/IMG/LDEM_85S_40M.LBL) specifies the 40 m polar stereographic grid, half-metre height increments and 1737.4 km radius. Heights are interpolated into a 64 km square at 200 m spacing, relative to the tangent plane at the pole. The display clips to a disk and keeps the vertical scale at 1×.

`shackleton.bin` uses the same gzip layout as Prokofiev below. Slice zero points toward decreasing image rows. The next slice moves 3.75° toward increasing columns. For each direction the model samples a curved terrain horizon out to 114 km and estimates exposure linearly between 1.23° and 1.77°. The fixed 1.5° Sun elevation and 30 second revolution isolate the effect of the rim. The sweep does not follow a dated ephemeris. The blue layer requires zero modeled exposure across every sampled direction. Unresolved terrain and directions between samples limit this estimate. Grain, ambient fill and the enlarged solar marker are illustrative. The [NASA visualization](https://science.nasa.gov/svs/visualizing-shackleton-crater/) provides context for the measurements.

# Mercury polar relief

Run `node scripts/build-prokofiev.mjs` or pass a local copy of [HDEM_75N_250M.IMG](https://pds-geosciences.wustl.edu/messenger/mess-e_v_h-mla-3_4-cdr_rdr-data-v2/messmla_2101/gdr/img/) from the MESSENGER Mercury Laser Altimeter team, NASA Goddard Space Flight Center. The script checks the source hash. This is a 250 m polar stereographic grid of interpolated altimetry. The [product label](https://pds-geosciences.wustl.edu/messenger/mess-e_v_h-mla-3_4-cdr_rdr-data-v2/messmla_2101/gdr/img/hdem_75n_250m.lbl) gives the projection radius, registration, height datum and half-meter increments. [NASA places Prokofiev](https://www.nasa.gov/image-article/hot-cold/) at 85.77° N, 62.92° E with a diameter of 112 km.

`prokofiev.bin` is gzip-compressed. It contains 321 × 321 signed little-endian 16-bit heights in metres relative to the local tangent plane, an unsigned byte per point for the cold-trap mask and 96 unsigned byte grids of modeled sunlight. The view spans 160 km at 500 m spacing with east right and north up before scene rotation. The surface includes planetary curvature. It is exaggerated vertically four times only for display.

The light model sweeps solar hour angle in 3.75° steps around the full circle at zero obliquity. Noon is the first slice. For each sample it compares the Sun with the terrain horizon out to 160 km. The transition across the solar disk is linear with an approximate maximum angular radius of 0.87°. Rendering blends adjacent slices. The playback shows the daylight half at uniform angular speed, independent of the calendar. The Sun marker is enlarged and its path is drawn around the model. Shading, grain and shadow fill are artistic.

The blue layer requires zero modeled direct illumination in every slice. Sampling, terrain interpolation, finite horizon range and neglected tilt limit its accuracy. It does not predict ice coverage or temperature. See [MESSENGER’s evidence](https://science.nasa.gov/photojournal/in-prokofievs-shadow/) and [NASA’s map of polar temperatures](https://www.nasa.gov/image-article/hot-cold/).

# Tycho elevation

The pilot Moon uses a crop of SLDEM2015 v2.0, a joint Lunar Reconnaissance Orbiter LOLA and SELENE (Kaguya) Terrain Camera product. Credit the NASA/GSFC LOLA and JAXA/SELENE TC teams and [Barker et al. (2016)](https://doi.org/10.1016/j.icarus.2015.07.039). See [NASA's product overview](https://pgda.gsfc.nasa.gov/products/54), [source label](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_512_60S_30S_315_360_FLOAT.LBL) and [IAU Tycho coordinates](https://planetarynames.wr.usgs.gov/Feature/6163).

Run `node scripts/tycho.mjs` from the project root to regenerate the asset. It requests bytes 509607936–745537535 of the [source image](https://imbrium.mit.edu/DATA/SLDEM2015/TILES/FLOAT_IMG/SLDEM2015_512_60S_30S_315_360_FLOAT.IMG) or accepts that byte range as a local file argument. Input is 512 pixels per degree, little-endian float32 kilometres above a 1737.4 km sphere. Pixel centers are offset half a cell from the north and west edges.

`tycho.bin` is a 1024 × 1024 little-endian signed int16 grid in metres. The tangent plane is centered at 43.30° S, 11.22° W, sampled at 128 m spacing with columns east and rows south. The script bilinearly resamples heights and rounds to the nearest metre. SHA-256 is `5087bfa71cd44c4db311ce40964ef81b4836d6971ed41c7233447e4b48bad1ea`.

The inner 103 km square includes the crater. The outer margin blends to procedural terrain. Runtime mesh spacing varies with distance. A constant radial offset keeps the mesh above the underlying globe while preserving relative relief. Surface color, dust, sky, lighting and apparent celestial sizes are illustrative. The orbit view uses the app's existing lunar texture.

## Central peak

The Tycho flight additionally loads a 6.144 × 13.312 km strip of the
[LROC NAC Tycho Central Peak DTM](https://data.lroc.im-ldi.com/lroc/view_rdr/NAC_DTM_TYCHOPK)
from the LRO LROC team, NASA/GSFC/Arizona State University.
[Product label](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/DATA/SDP/NAC_DTM/TYCHOPK/NAC_DTM_TYCHOPK.LBL)
v1.9, 2023-03-07. The stereo model has 2 m pixel spacing. This describes
the sampling grid, not the accuracy of each measured height.

Run `python3 scripts/tycho-peak.py` with NumPy and Rasterio. The script reads
the relevant uncompressed TIFF rows and retains pixel centers in columns
4864–7936, rows 13176–19832 (zero-based, inclusive). The native lunar
equirectangular projection uses −43.3° standard parallel, 348.6° E central
meridian, and 1737400 m radius. Of 20,456,961 samples, 46,312 (~0.23%) were
NoData and filled by local interpolation. Elevation is quantized to quarter
metres and stored as gzip-compressed little-endian int16 differences in both
axes. The outer 520 m transitions to the regional map. Distant geometry is
subsampled while the closest terrain uses individual NAC grid samples.

## Photographic surface of the central peak

Credit NASA/GSFC/Arizona State University, LROC NAC Tycho Central Peak
[orthorectified mosaic at 0.80 m/pixel](https://data.lroc.im-ldi.com/lroc/view_rdr_product/NAC_DTM_TYCHOPK_MOSAIC_80CM).
The photo replaces most of the illustrative surface shading on the peak patch.
The grayscale mosaic contains the original lighting, shadows and joins between
observations. Its brightness follows the simulation's day/night cycle, but the
photographic shadows do not track the simulated Sun.

Run `node scripts/tycho-photo.mjs` with cwebp (tested with 1.6.0) installed.
The optional first argument supplies bytes 1007325785–1518941064 inclusive
of the [GeoTIFF](https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/EXTRAS/BROWSE/NAC_DTM/TYCHOPK/NAC_DTM_TYCHOPK_MOSAIC_80CM.TIF) as a local file.
These are uncompressed TIFF strips for rows 32900–49619. The generator checks
the byte range hash before extracting the crop starting at (12160,32940).
In the common projected frame the photo's upper-left crop edge is
(−2113.6, −1311056.8) m and the first DTM pixel center is (−2113, −1311057) m.

The 7680 × 16640 pixel crop is encoded as a 4 m/pixel overview and 78 WebP
tiles at 0.8 m/pixel, with 16 pixels of padding on each side for filtering.
Only nearby tiles are loaded. Missing detail falls back to the overview.
The closest terrain still uses the 2 m elevation grid, so the smallest visible
features in the photographs have no corresponding 3D relief.

## Tycho sunrise

The pilot shot `/planets/earth?pilot=1&moon=moon&shot=tycho-sunrise` models
an accelerated eastward view from 6 m above the floor. The Sun rises along
a fixed azimuth relative to Tycho's local frame, from 3.5° to 21.5° in
42 seconds of playback. This is an illustrative lighting study independent
of the dated Orrery. Explore's exaggerated background planets are hidden.

Run `npx tsx scripts/tycho-sunrise.ts` after changing either elevation grid.
It scans curved terrain from east to west and records the maximum blocking
angle at each location. The gzip asset contains two consecutive byte maps
in tenths of a degree, 1024 × 1024 at 128 m and 2048 × 3584 at 4 m. The
local scan includes the distant crater rim. A soft transition across the
solar diameter simulates partial illumination. Relief outside the mapped
region and details below the grid spacing are unresolved.

Sunrise lighting uses the measured mesh normals, horizon masks, limited
local contrast from the original orthophotos and procedural fine dust.
It cannot recover reflectance in photographed shadows. Photo view retains
the original illumination and is available from the More menu.

## Dated sky from Tycho

Use `/planets/earth?pilot=1&moon=moon&shot=tycho-sky&utc=2026-12-18T04:00:00Z`
or press T from the Tycho floor. The UTC picker and playback rates use the
Orrery's AstronomyProvider. Editing the date or minute pauses the clock.
The observer remains 6 m above the original landing site. Selecting a body
aims once, leaving subsequent motion visible against the terrain.

Astronomy Engine supplies the J2000 Sun and Moon vectors, the IAU lunar
orientation and Earth's sidereal rotation. Directions are topocentric at
43.646171° S, 11.365833° W. Azimuth runs clockwise from local north,
altitude is measured from the local horizontal and the terrain can block
positive altitudes. Tests compare airless apparent bearings against NASA/JPL
Horizons at four dates. The illustrated sky excludes stars and other planets.
The Earth texture is static, with simulated rotation and illumination.

Regenerate `tycho-light.bin` with `npx tsx scripts/tycho-light.ts`. Two
quarter-metre height grids (128 m and 8 m spacing) include curvature and
support approximate ray tracing along the changing solar bearing. Sparse
sampling can miss narrow obstructions. The illustrative exposure, eclipse
dimming and photographic surface treatment are unsuitable for precise
event timing or radiometry. R retains the separate fixed-east sunrise replay.

## Eclipse from Tycho

Open `/planets/earth?pilot=1&moon=moon&shot=tycho-eclipse` for 14 March
2025, 03:50–09:50 UTC at 600×. Append `&utc=2025-03-14T06:50:00Z` to
pause near maximum. Choose a preset with `&lens=wide`, `&lens=natural`,
`&lens=telephoto`, or `&lens=telescope`. Old `&framing=crater` links open Wide.
Wide and Natural hold a fixed bearing from the floor. Telescope tracks
the Sun from there. Telephoto moves to the central peak slope at NAC grid
sample (1228, 4654), 6 m above the terrain, and holds a fixed bearing.
It uses a 12° vertical field on typical screens and lifts the backlit
terrain shadows. The sky is recalculated for that site. Switching shots
keeps the same clock. Tap the selected lens to restore its framing.
The replay holds the current graphics tier to avoid a resolution change
during a shot. T returns to the regular clock.

Local contacts use the apparent disk overlap of spherical bodies. The
direct light model assumes uniform solar brightness. The atmospheric arc
and copper fill are artistic approximations. No weather or refraction
data are used. For comparison, query JPL Horizons OBSERVER at coord@301,
site -11.365833,-43.646171,-3.37 km, targets 10 and 399, quantities 4 and
13 every minute. Comparing angular separation to the difference of the
radii gives full coverage from about 05:29 to 08:12 UTC at this site.
This interval differs from totality across the entire Moon.

### Checking eclipse playback

With Chrome installed and the preview running, use
`npm run test:tycho -- http://localhost:4318` (replace the URL if needed).
This separate browser check takes about 40 seconds. It plays the full
eclipse and compares six regions on the ridge and floor to their starting
positions using normalized red-channel brightness. Red retains detail
during totality. The check also requires a stable render width, sky motion,
and a drop and recovery in foreground brightness.

The test samples more frequently during ingress and egress. It flags
a patch if correlation falls to 0.80 or below, or if a shift within three
pixels improves correlation by more than 0.01. These thresholds detect
visible drift and texture changes without requiring identical lighting.

# Rocky planet flights

Run `uv run scripts/build-rocky-terrain.py` to rebuild the three gzip files from the original elevation products. The script checks SHA-256 before conversion. Pass a directory of the original downloads to reuse them.

| Asset | Regional relief | Metres from byte b |
| --- | --- | --- |
| mercury.bin | [MESSENGER, USGS global DEM](https://astrogeology.usgs.gov/search/map/mercury_messenger_global_dem_665m) | 40b − 5500 |
| venus.bin | [Magellan, USGS global topography](https://astrogeology.usgs.gov/search/map/venus_magellan_global_topography_4641m) | 60b − 3100 |
| mars.bin | [Mars Global Surveyor, MOLA MEGDR](https://pds-geosciences.wustl.edu/missions/mgs/megdr.html) | 120b − 8400 |

The 2880 × 1440 grids average each eighth of a degree, north first from 0° east, with samples at cell centres. Magellan gaps are interpolated along parallels and empty polar rows use the nearest populated latitude. The viewer interpolates heights, closes the poles and adds a constant lift above the base sphere. Close relief, rocks, colour, sky, light and flight speed are artistic. The spin phase and orbital imagery are illustrative. A synthetic landscape stands in if an elevation file cannot load.

### Valles Marineris

Run `python3 scripts/build-melas.py` to reproduce `melas.bin` from
[MGS MOLA MEGDR MEGT00N270HB](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt00n270hb.xml).
This gzip stream preserves the signed big-endian metre samples between
283–289° E and 9–13° S, north first, 128 pixels per degree. The source
grid contains interpolated bins where laser tracks are sparse. A cell
is about 463 m north to south. Mesh spacing and source spacing differ.

The outer third of a degree blends into the global grid before takeoff.
A failed local download retains the global grid. The scene starts near
10.61° S, 284.98° E and faces south along the wall of Melas Chasma.
The sky, spin rate, fine rock layers and sand are illustrated.

### Olympus Mons

Run `python3 scripts/build-olympus.py` to reproduce `olympus.bin` from
[MGS MOLA MEGDR MEGT44N180HB](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt44n180hb.xml).
The 768 × 512 crop spans 224.75–230.75° E and 16.125–20.125° N.
It preserves signed big-endian metres and interpolated bins. The route
map uses 256 × 192 sample centres starting 128 cells from the top left.
The standard parallel for the local model is 18.375° N. Subtracting
19,000 m centres the tabletop mesh without changing the elevation readings.
The globe resamples the grid on its streaming mesh. The map fades into
the global terrain over the outer third of a degree. Fine textures, sky,
illumination and flight speed are artistic. [NASA’s summit imagery](https://science.nasa.gov/photojournal/olympus-mons-summit/)
provides context for the location.
