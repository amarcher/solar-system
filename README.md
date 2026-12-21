# Solar System Explorer

Interactive 3D solar system explorer for kids, built with React + Three.js + ElevenLabs voice AI.

Click any planet to explore its details, moons, and fun facts. An AI voice guide narrates the experience and responds to questions. Click the Sun for a special interactive experience where you can peel back its layers from the corona to the core.

Part of a series of educational interactive apps — see also: [Periodic Table](https://github.com/amarcher/periodic-table) and [Animal Penpals](https://animalpenpals.tech/).

---

## Roadmap

### Completed

- [x] **Phase 0: Fork + Scaffold** — New repo from periodic table, gutted element-specific code, all config carried over
- [x] **Phase 1: 3D Scene** — Solar system with GLSL Sun shader, 10 orbiting planets, starfield, asteroid belt, bloom post-processing, orbit controls
- [x] **Phase 2: Navigation + Planet Detail** — 4-level state machine (system → sun/planet → moon), `PlanetDetail` overlay with property cards + moon list + fun facts, View Transitions API animations
- [x] **Phase 2b: Sun + Moon Detail** — `SunDetail` with interactive peelable layers (corona → core), `MoonDetail` with back navigation
- [x] **Phase 2c: Voice Agent** — `useSolarConversation` hook with 4 client tools (`navigate_to_planet`, `navigate_to_moon`, `navigate_to_sun`, `go_back`), contextual update builders for planets/moons/Sun

- [x] **Astronomical Clock** — Three view modes (Explore / Orrery / Sky) powered by `astronomy-engine` VSOP87 ephemeris. Orrery shows real planetary positions for any date with radial log-compressed AU scaling so accelerated orbits keep their true shape. Sky mode renders the actual night sky from any location on Earth with 8400 real stars, sidereal-time rotation, and compass-oriented horizon.
- [x] **Time Controls** — Speed up/slow down orbits with preset playback rates, date picker to jump to any date, "Now" button to return to real time. Voice agent can also set time and speed.
- [x] **Device Orientation (Sky Mode)** — Point phone at the sky, camera follows gyroscope/compass heading. Uses `DeviceOrientationEvent` with iOS permission flow.
- [x] **Artemis Mission Replay** — In orrery mode, visualize the Artemis II mission trajectory near Earth with interpolated ephemeris data, Moon-direction alignment, and a scaled flight path.

### Up Next

- [ ] **Phase 3: Textures + Visual Polish** — Download Solar System Scope textures (CC-BY, 8K), progressive loading (512px bundled → 4K from CDN), PBR materials (diffuse + normal + bump maps), atmosphere Fresnel shader, ring textures for Saturn/Uranus, Sun noise shader improvements, NASA cubemap skybox
- [ ] **Phase 4: Planet Detail Content** — `PlanetMiniScene` (mini R3F canvas showing planet + orbiting moons inside detail overlay, same pattern as `AtomVisualizer` in periodic table), `ComparisonViz` ("X Earths fit inside Jupiter"), `BodyVideo` / `BodyPhoto` media components
- [ ] **Phase 5: Full Navigation Polish** — Keyboard accessibility for 3D scene (hidden `role="listbox"` overlay with one `role="option"` per planet, arrow keys navigate, Enter activates), `prefers-reduced-motion` pass (disable orbits, camera fly-ins, bloom), screen reader testing
- [ ] **Phase 5b: Sun Detail Experience** — Solar flare/prominence animation in mini 3D scene, `StarComparison.tsx` (Sun vs Betelgeuse, Sirius, VY Canis Majoris with scaled circles), optional NASA DONKI API for live solar cycle data
- [ ] **Phase 6: ElevenLabs Agent Config** — Create agent in ElevenLabs dashboard, write space-themed system prompt, configure tool schemas, push config with `@elevenlabs/cli`
- [ ] **Phase 7: Video + Polish** — Generate planet/moon videos (Veo 3.1), R2 bucket + CDN setup, `BodyVideo` / `BodyPhoto` wiring, loading screen for texture bootstrap, accessibility pass, performance pass (texture compression, lazy loading)
- [ ] **Phase 8: Deploy** — Vercel project setup, environment variables, cross-device testing, mobile touch controls for 3D scene

### Future Ideas

- Constellation lines overlay
- Planet comparison mode — drag two planets side by side
- AR mode — overlay planet info on camera feed (device orientation done, camera feed overlay remaining)
- Generalize the platform — human body explorer, world map explorer, etc.

---

## Getting Started

```bash
npm install
npm run dev
```

### Regression checks

Use Node 24 and installed Google Chrome. Run `npm ci` in a clean checkout, then `npm test` and `npm run test:explorer`. Pull requests run these checks on Linux with read-only repository access.

The explorer check type-checks the app and builds both browser and headset pages into a temporary directory. It starts a private loopback preview on a free port and verifies both HTML responses against that build. It leaves the normal preview running. The browser checks exercise mouse, keyboard, simulated touch, the Earth pin and Sky round trip, and installed headset launch and recovery using IWER. No ElevenLabs key or physical microphone is needed.

For release review, also check on a physical phone and Quest with real input and live Stella. The automated run cannot assess headset comfort, microphone behavior or frame rate on those devices.

### Voice Agent Setup

For local voice testing, set `VITE_ELEVENLABS_AGENT_ID` in `.env.local` to the intended ElevenLabs agent. Keep private credentials out of all `VITE_` variables.

This repository contains tool definitions for multiple apps. Avoid bulk uploads. Follow the [scoped Stella release steps](docs/voice/stella-scene-tools.md#scoped-deployment) to verify the web and Quest handlers and rehearse the update in memory before changing the hosted guide.

The Kamoʻoalewa teaching replay has a stable tool/browser entry point at `/companions/kamo-oalewa`; it opens in the close **Follow companion** framing by default.

### Video Setup

Videos are optional. Without them, the app works fine — video slots are simply empty.

To add videos:
1. Generate with Veo 3.1 (or any source)
2. Upload to Cloudflare R2
3. Add entries to `src/data/videoManifest.ts`
4. Set `VITE_VIDEO_CDN_URL` in production environment

---

## Tech Stack

| Concern | Technology |
|---------|-----------|
| UI framework | React 19 + TypeScript |
| 3D rendering | React Three Fiber + Drei + Three.js |
| Post-processing | @react-three/postprocessing (Bloom) |
| Build tool | Vite 8 |
| Voice AI | ElevenLabs React SDK |
| Video hosting | Cloudflare R2 CDN |
| Deployment | Vercel |

---

## Data

- **10 planets**: Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune, Pluto, Ceres
- **~34 curated moons**: The notable ones (Titan, Europa, Io, Ganymede, Enceladus, Triton, Charon, our Moon, etc.), plus four of Jupiter's captured outer moons on tilted, stretched orbits
- **The Sun**: Special entity with 6 interactive layers (Corona → Chromosphere → Photosphere → Convective Zone → Radiative Zone → Core)

All scientific data should be verified against NASA/JPL sources.

## Orrery Scaling

Orrery mode uses true `astronomy-engine` heliocentric ephemeris vectors, then maps those AU positions into scene units with radial log compression. Compress the vector distance from the Sun, not each coordinate independently; per-axis log compression visibly warps circular and elliptical paths into squarish orbits at high time acceleration.

---

## Credits

[Jupiter’s auroral footprints](https://spaceexplorer.tech/planets/jupiter?inside=1&footprint=io) illustrate [Hubble’s ultraviolet observations of Io, Europa and Ganymede](https://science.nasa.gov/photojournal/pj-satellite-footprints-seen-in-jupiter-aurora/) and [the interaction of Io with Jupiter’s field](https://science.nasa.gov/jupiter/jupiter-moons/io/facts/). The glowing paths, colors and pulses are artistic. Cloud and moon imagery credits are available under the information icon.

**Illustrated scale.** Explore, the Orrery and the headset model compress distances and enlarge small bodies for visibility. In close-ups, the distant Sun and unrelated planets shrink to keep the local moons and rings clear. Pulling back restores the wider model. Use the diameter comparison to compare sizes.

**[Dragonfly on Titan](/?scene=titan)** places a stationary rotorcraft on an imagined interdune plain. The [mission map](/?observation=dragonfly) shows the [planned landing region](https://science.nasa.gov/blogs/dragonfly/2026/09/02/nasas-dragonfly-gets-wired-up-while-titan-landing-area-is-named/) using imagery credited to NASA / Jason Barnes. The local terrain, spacecraft placement, colors, materials and light are illustrative. The foreground stones draw inspiration from Huygens at another site.

[Dragonfly LV](https://science.nasa.gov/3d-resources/dragonfly/) by Gary Allen Backus / Backus Creative Imaging, provided by NASA. We assembled twelve exterior parts of the 1:23.5 print kit into an approximately life-size model, simplified them and added surface colors, occlusion and a soft projected shadow. The attachment positions are visual fits. To reproduce the model, download the [STL archive](https://assets.science.nasa.gov/content/dam/science/cds/3d/resources/printable/dragonfly/Dragonfly%20%28STL%29.zip), install the dependencies in [the build script](scripts/assets/dragonfly.py), and run `python scripts/assets/dragonfly.py "Dragonfly (STL).zip"` from the repository root.

**[Voyager 1 · One light-day](/?observation=voyager)** illustrates the [November 18, 2026 distance milestone](https://www.nasa.gov/news-release/nasas-voyager-1-makes-history-reaching-one-light-day-from-earth/). A visible pulse represents a radio command and a hypothetical immediate reply at a fixed distance. Each eight seconds represents one day. The size, separation, light and orientation of the two objects are illustrative. Drag across the scene (up on a phone) to scrub, use the magnifier to inspect the dish, or ask Stella to “send a signal to Voyager”, “show me the arrival” or “send a reply”. The archived scene remains available after the dated NASA report leaves the recent feed.

In AR or VR, focus Earth and select the radio dish, or ask Stella to send a signal to Voyager. Select Earth again to send a new signal. Hold and drag horizontally to scrub. Select Voyager to inspect it. Move one held controller to rotate the model or spread two to change size. Select the spacecraft again to return to the same moment. The back arrow restores the prior model.

The [spacecraft model](https://science.nasa.gov/resource/voyager-3d-model/) is by NASA Visualization Technology Applications and Development (VTAD). The [original GLB](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/v/Voyager.glb) is stored unchanged. Its metal surfaces are brightened in the renderer. Earth and cloud textures are by [Solar System Scope](https://www.solarsystemscope.com/textures/) under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

**Flying among the giant planets’ clouds** — An artist’s impression inspired by NASA’s descriptions of [Jupiter](https://science.nasa.gov/jupiter/facts/), [Saturn](https://science.nasa.gov/saturn/facts/), [Uranus](https://science.nasa.gov/uranus/facts/) and [Neptune](https://science.nasa.gov/neptune/facts/). These atmospheric flights use simulated winds and cloud forms, enhanced color and compressed distances. They do not depict measured weather, spacecraft footage or a solid surface.

**Jupiter’s cloud belts** — [2019 Hubble OPAL map](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/), NASA, ESA, A. Simon (Goddard Space Flight Center), and M.H. Wong (University of California, Berkeley). [ESA/Hubble heic1914b](https://esahubble.org/images/heic1914b/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The app blends this historical mosaic into the Solar System Scope illustration toward the poles, adjusts color, contrast and limb shading, and aligns the storm with the illustrated rotation. At high magnification, procedural filaments follow the brightness of the photographed belts. These fine wisps are artistic detail. The map does not predict the weather or storm longitude for the selected date. The original [NASA PNG](https://assets.science.nasa.gov/content/dam/science/missions/hubble/releases/2019/08/STScI-01EVSV9A3VN7VYXN5H6Z1GDG93.tif/jcr:content/renditions/Full%20Res.png) is stored unchanged.

**Solar system overview** — Explore is an artist’s representation with circular paths and accelerated motion. Its worlds grow as you pull back so they remain visible on small screens. The Orrery uses dated positions with compressed distances. Both views exaggerate body sizes and brighten shadowed surfaces for visibility. When you select a planet, small moons grow to make them easier to spot. Their centers stay on the displayed paths. Ask Stella to show two worlds side by side, or open [Earth and Jupiter](https://spaceexplorer.tech/?diameters=earth,jupiter). These portraits use a common scale for catalog diameters, including approximations for irregular moons. The spheres, lighting, spin, background and gap are an artist’s representation. [Saturn and Uranus](https://spaceexplorer.tech/?diameters=saturn,uranus) include their main rings at matching radial scale. Drag vertically to change the viewing angle. Band opacity, brightness, shadows and opening angles are illustrative, and the narrow rings of Uranus are widened. See the [Saturn](https://pds-rings.seti.org/saturn/saturn_rings_table.html) and [Uranus](https://pds-rings.seti.org/uranus/uranus_tables.html) ring tables. The following map credits also apply to the portraits.

**Planet and moon distance** — Use the double arrow to pull back to the catalog orbital distance. [Earth and the Moon](https://spaceexplorer.tech/?diameters=earth,moon&spacing=orbit) use [NASA’s average distance](https://science.nasa.gov/moon/facts/) of 384,400 km between centers. Orbital distances vary with time. See [JPL’s satellite elements](https://ssd.jpl.nasa.gov/sats/elem/). Each visible tick interval spans one planet diameter. The enlarged pulse uses the [speed of light in vacuum](https://www.nist.gov/pml/special-publication-330/sp-330-section-2) between centers with a short viewing pause at each end. The pullback, light trail and return are illustrations.

**Headset controllers** — The headset view serves [WebXR Input Profiles](https://github.com/immersive-web/webxr-input-profiles/tree/main/packages/assets) layouts and controller models from the app origin. The build includes the MIT license at `/xr-input/LICENSE.md` (© 2019 Amazon). Individual headsets load their matching assets on demand.

**Earth’s Moon** — [NASA Scientific Visualization Studio, Ernie Wright (USRA), LRO LROC and LOLA teams](https://science.nasa.gov/svs/cgi-moon-kit/). The 2K camera mosaic includes softer laser reflectance imagery beyond 70° latitude. Close globe views and comparisons use laser elevation data with 2.5× slope exaggeration for shading. The globe’s silhouette and the separate Tycho landing terrain are unchanged. [Source files and processing](docs/assets/public-domain-maps.md#lunar-globe).

**Planet and Sun textures** — [Solar System Scope](https://www.solarsystemscope.com/textures/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) (Mercury, Venus, Earth, Mars, Jupiter, Saturn, Uranus, Neptune, Sun; unmodified).

**Pluto, Ceres, and most moon textures** — Public-domain NASA, USGS Astrogeology, and NASA Planetary Data System mosaics: NASA/JHUAPL/SwRI (Pluto, Charon); NASA/JPL-Caltech/UCLA/MPS/DLR/IDA (Ceres); NASA/JPL/USGS (Io, Europa, Ganymede, Callisto); NASA/JPL-Caltech/Univ. Arizona (Titan); NASA/JPL-Caltech/SSI/LPI, Paul Schenk (Enceladus, Mimas, Rhea, Dione, Tethys, Iapetus, Triton); Stooke, P., *Stooke Small Bodies Maps V2.0*, NASA PDS (Phobos, Deimos). Resized; some colors toned down, grayscale mosaics tinted, and unimaged areas shown in plain gray. [Sources, terms, and processing](docs/assets/public-domain-maps.md).

**Hyperion texture** — ItzImcool, via [CelestiaContent](https://github.com/CelestiaProject/CelestiaContent) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Unmodified.

**Miranda, Ariel, Titania, Oberon, and Umbriel textures** — Voyager imagery: **USGS/Tammy Becker & JPL/Caltech**, via [NASA 3D Resources](https://science.nasa.gov/3d-resources/), used under [NASA's media usage guidelines](https://www.nasa.gov/nasa-brand-center/images-and-media/). Resized for display; areas without imagery shown in plain gray. These are partial southern-hemisphere mosaics, not complete global observations. [Sources, coverage, transformations, and hashes](docs/assets/uranian-moons.md).

**Amalthea texture** — Shaded-relief map drawn from Voyager images by Phil Stooke: *Stooke, P., Stooke Small Bodies Maps V2.0, MULTI-SA-MULTI-6-STOOKEMAPS-V2.0, NASA Planetary Data System, 2012* (public domain). Resized for display.

**Nix and Hydra textures** — [Askaniy](https://www.deviantart.com/askaniy), from NASA/JHUAPL/SwRI New Horizons images · [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Gray-calibrated variants, resized and re-encoded. Partial, low-resolution coverage. [Sources and hashes](docs/assets/small-moons.md).

**Proteus, Nereid, Styx, Kerberos, Himalia, Valetudo, Carme, and Pasiphae textures** — Procedurally generated artist's illustrations; no observed surface maps exist. Labeled as imagined in the app. [How they are made](docs/assets/illustrated-moons.md).


**Milky Way starfield backdrop** — Solar System Scope · CC BY 4.0. The bundled 8K source was verified byte-for-byte against the publisher. Automatic/Smoother use 2K; More detail uses a 4K derivative. See `docs/assets/sky-quality.md` for the conversion and source hash.

**Earth's local sky** — The horizon is an artist’s representation. Regional land and water directions use [Natural Earth land](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-land/) and [lake polygons](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-lakes/) at 1:10 million. The terrain’s roughness comes from NOAA National Centers for Environmental Information (2022), [ETOPO 2022 Global Relief Model](https://doi.org/10.25921/fd45-gt74), 60 arc-second ice surface grid, accessed December 17, 2026. The [conversion script](scripts/build-sky-coast.py) reduces elevation to regional height ranges. The scene invents individual ridges, colors and ripples. It omits buildings, vegetation, weather and local obstructions. Small islands and coastal edges may be misplaced. The observer’s coordinates are evaluated on the device against one shared map, loaded on demand in Sky. A generic inland horizon is used while loading or offline.

**Sky telescope** — An artist’s visualization using Solar System Scope maps (credited above) and the app’s Saturn ring bands. Astronomy Engine supplies topocentric planet directions, pole orientations and Galilean moon positions evaluated at Jupiter’s emission time. The local horizon transform applies the same atmospheric bending to each small system. At high magnification Jupiter uses its calculated angular radius and an oblate silhouette. Saturn and its rings are enlarged 3×. Jupiter’s cloud shader models the four moons blocking sunlight, with a softened penumbra. The Io shadow replay searches up to 30 days ahead for a central pass with Jupiter above 10° and the Sun below −6° at the start, middle and end of a 100-minute window. The moon centers use their calculated offsets, with enlarged dots for legibility. The cloud maps, brightness, limb shading and rotation phase are illustrative. The view does not model eclipses of Jupiter’s moons or predict contact times.

**Orrery and Sky Milky Way background** — NASA/Goddard Space Flight Center Scientific Visualization Studio. Gaia DR2: ESA/Gaia/DPAC. Derived from the [NASA SVS celestial Milky Way-only map](https://svs.gsfc.nasa.gov/4851/) under its [public-domain reuse policy](https://svs.gsfc.nasa.gov/help/). Exposure and display tone curve adjusted; [source hashes and conversion](docs/assets/nasa-celestial-sky.md). Bright stars are rendered separately. Constellation lines are optional Western sky figures, independently controlled from labels.

**Orion spacecraft 3D model** (Artemis II mission tracker) — "Orion Spacecraft" by [wisemanmods](https://sketchfab.com/3d-models/none-fb89e865dcd446b89eaf78deaf213974) on Sketchfab · licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

**Scientific data & mission profiles** — Public-domain resources from [NASA](https://www.nasa.gov/) and [JPL](https://www.jpl.nasa.gov/), including Artemis II mission parameters, JPL Horizons ephemeris tooling, and planetary body facts.

**Meteor showers** — The [International Meteor Organization’s 2026 calendar](https://www.imo.net/files/meteor-shower/cal2026.pdf) supplies peak times and approximate radiants for the Perseids and Geminids. The individual streaks are an artist’s representation with an enhanced rate to make the shared direction easier to see.

**Star catalog** — [Yale Bright Star Catalog](http://tdc-www.harvard.edu/catalogs/bsc5.html) (BSC5), 8404 naked-eye stars. JSON conversion via [brettonw/YaleBrightStarCatalog](https://github.com/brettonw/YaleBrightStarCatalog).

**Planetary ephemeris** — [astronomy-engine](https://github.com/cosinekitty/astronomy) by Don Cross · MIT License. VSOP87-based calculations accurate to ±1 arcminute.

**Constellation line figures** — [d3-celestial](https://github.com/ofrohn/d3-celestial) by Olaf Frohn · BSD-3-Clause, derived from Stellarium's Western sky culture.

**Asteroid textures** — Procedurally generated and/or public-domain sources.

**Voice agent** — Powered by [ElevenLabs Conversational AI](https://elevenlabs.io).
