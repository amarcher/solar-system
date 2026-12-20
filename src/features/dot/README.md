# A Pale Blue Dot

[Open the journey](https://spaceexplorer.tech/planets/earth?pale=1) or select Earth and ask for A Pale Blue Dot. The default cut takes 61 seconds. Pause for nine self-paced stops. The speaker uses an installed English voice if available, with no mic or voice service. Each stop offers a short observation under Info, even without audio. The longer readings include observing exercises. With narration on, stepping replaces the current reading. Each completed reading releases the clock to the next mark, with a cut for reduced motion. The last stop and the ruler stay still. Pausing, scrubbing, opening notes, talking to Stella or leaving the session ends narration. Tap the speaker to begin again at the current stop. Copy a link to restore the stop, pose and clock on another screen or in the recipient’s own room.

## The observation

[NASA/JPL-Caltech PIA23645](https://science.nasa.gov/photojournal/pale-blue-dot-revisited/) is Kevin M. Gill’s 2020 processing of Voyager 1 narrow-angle exposures made on 14 February 1990 at 04:48 UT. The green, blue and violet channels map to red, green and blue. Earth subtended less than one original pixel. The visible streak is light scattered inside the camera.

The 5230 × 5175 JPEG is NASA’s enlargement of a 666 × 659 composite. The app preserves the full frame, downsamples to about 2K for GPU memory, then pans and magnifies. The animated locator is separate. Its center in pixels from the top left is (3110.58, 2689.56). To reproduce it, score each blue-channel pixel against the mean of its four neighbors 40 pixels away along the axes. Find the peak, then use the weighted centroid in a 64-pixel box around it, with weights equal to positive excess above a contrast of 40. The test locks the calibration to the distributed JPEG hash. Magnification reveals no extra surface detail.

## Flight and sightline

Run `python3 scripts/build-blue-dot.py` from the repository root to regenerate the assets. The app makes no ephemeris requests. The [Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) supplies ICRF vectors in the ecliptic J2000 frame, km, at UT epochs. The renderer maps (X, Y, Z) to (X, Z, −Y).

- The amber trajectory samples Voyager 1 (−31) every five days from 6 September 1977, the day after launch, to early February 1990, plus the photo epoch. The sample spacing is for a system overview. Do not use the interpolated path to estimate spacecraft clearance.
- The planet markers show encounter sites using separate spacecraft positions at 5 March 1979 12:05 UT and 12 November 1980 23:46 UT from [NASA’s Voyager 1 history](https://science.nasa.gov/mission/voyager/voyager-1/). The Saturn encounter sent the spacecraft north of the ecliptic. The orbit guides sample Jupiter and Saturn system barycenters around the encounter dates. Planets are enlarged and the two encounters are shown together.
- The pointing calculation uses light-time and stellar-aberration corrected Earth and Sun vectors from Voyager 1 at image time. Range is 6.0553 billion km, apparent elongation 1.390°, one-way delay 20,198 seconds. The blue marker traces the connection in reverse, from the spacecraft back to Earth. The model changes scale and time nonlinearly.
- At emission, 13 February 1990 23:11:21 UT, Horizons puts the Moon 400,569 km from Earth's center. With mean radii of 6,371 and 1,737.4 km, the surface gap spans 30.80 terrestrial diameters. At the pair stop the three circles switch to one scale. Each fifth diameter is gold. The comparison turns the pair sideways for counting.
- The globe approximates Earth's rotation with sidereal time and fixed J2000 obliquity. The Moon faces Earth without physical libration. The close view reconstructs the geometry with modern maps and illustrative atmosphere, clouds and lighting. The sky backdrop provides context. It is not registered to individual pixels in the historical image.

## Credits and checks

The maps are adapted for shading from [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Night lights are from [NASA Earth Observatory’s 2016 Black Marble](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Sky by NASA/Goddard Space Flight Center Scientific Visualization Studio, Gaia DR2 from ESA/Gaia/DPAC, visualization by Ernie Wright, with the Yale Bright Star Catalogue. See [sky attribution](../../../docs/assets/nasa-celestial-sky.md).

Run `npx vitest run src/features/dot` and `BASE_URL=http://localhost:4326 SHOTS=1 node scripts/check-blue-dot.mjs` against a production preview. Use `PALE_DOT=1` for the scripted Stella and XR journey checks. Verify both virtual and passthrough entry. Record wearer comfort and audio separately.
