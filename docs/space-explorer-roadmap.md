# Space Explorer product roadmap

**Go anywhere. Ask anything. See for yourself.**

### Follow a world Stella identified

[Start on Europa during an Io transit](https://spaceexplorer.tech/?scene=io-transit). Face a disk and ask “What am I looking at?” Then say “Take me there” to focus that world in orbit even if it has moved. “Focus on that moon” uses the current center instead. Landing stays separate. The last match is scoped to one site and one conversation, valid for the next request within 30 seconds. Terrain markers keep priority. The feature covers the four Galilean surfaces in Explore and immersive VR. Room windows stay in place.

Run `node scripts/check-europa-sky.mjs http://localhost:4500` for desktop and touch including Back. On the scripted voice server, use `EUROPA_SKY=1 SKY_FOLLOW=1 node scripts/check-guide.mjs http://localhost:4396` and set `SKY_FOLLOW=1` for the immersive Outer Worlds Europa chapter check. Recheck spoken follow-ups on a physical headset.

### Steadier stars over Europa

[Look up from the ice](https://spaceexplorer.tech/planets/jupiter/moons/europa?scene=orbit&viewpoint=1,0.3,0.2,1,1,1,0.6,0,0,0.8,0.016,0.002,1). The shared flight star field draws a continuous light profile around each catalog direction. Width, contrast and color are tuned for display. The catalog and orbital overview exposure are unchanged.

Run `BASE_URL=http://localhost:4499 node scripts/check-flight-stars.mjs`. The check moves the camera diagonally by one source pixel in 16 increments, then switches to telephoto. The median faint star kept 95% of its peak integrated green-channel signal in both orientations in Chrome at device ratio one. The previous medians were 81% in portrait and 82% in landscape. This measures rendering stability at a specific site. It is independent of the unresolved intermittent full-screen flashes.

### Open a headset scene on a phone or laptop

Try [Kraken Mare](https://spaceexplorer.tech/ar?scene=kraken) or [Rise from Europa](https://spaceexplorer.tech/ar?scene=resonance&rise=europa). A screen-only browser shows a representative view captured in the app. Choose Explore here to enter the live web scene. Saved views restore their own position in the live scene. The headset icon explains how to use the same link in VR. A headset browser still offers the supported immersive modes. The installed app keeps its early launch path.

Use `BASE_URL=http://localhost:4498 node scripts/check-browser-arrival.mjs` on a production preview, then repeat with `WEBKIT=1`. Check the paused rainy flight, a saved Europa sky, keyboard, touch and Back. Run `node scripts/check-room-entry.mjs http://localhost:4498` to check both immersive choices, no unsolicited session and the installed startup in stereo.

### Keep headset flight in step with the display

Immersive travel, Titan’s surface flight, sea and Dragonfly use the XR frame’s predicted display time when available. The first frame after a gap of at least five seconds holds position. Shorter steps are capped at 50 ms to match the terrain integrator. Performance logs still measure actual callback intervals. This smooths simulated motion when callbacks arrive unevenly. It cannot supply a missing frame or identify a black frame.

On the scripted Vite server run `XR_GUIDE=http://localhost:4396 ROOM_GUIDE=1 XR_SPACE=1 XR_JOURNEY=1 RAIN_LINK=1 XR_CLOCK=1 node scripts/check-headset.mjs http://localhost:4396`. This prescribes 72 Hz display times and a 17.452 s discontinuity, and checks the rendered eye midpoint and shader time. Replace XR_CLOCK with XR_PACE to check ordinary emulated timing and sample both eye buffers. Verify flight, headset sleep and resume, and casting separately on a worn Quest.

### Choose where to resume over Kraken Mare

[Start the coastal flight](https://spaceexplorer.tech/?observation=survey), then use Back or Escape to see the route on Cassini radar. Drag the gold marker or pick a spot on the line. Tap the marker to fly from there. With radar focused, Page Up and Page Down step by two seconds. Space resumes. Free panning and zooming leave the route. In VR or room view, follow the coast on the relief map, then use the same gold marker on the relief or radar. Ask Stella “Jump to the middle”, “Go to 12 seconds” or “Resume”.

Use the chain icon to share a paused point. Try the midpoint on [radar](https://spaceexplorer.tech/?observation=coast&routeMs=16000) or [illustrated relief](https://spaceexplorer.tech/?observation=aerial&routeMs=16000). On a compatible headset, the headset icon takes that point into VR or room view. The link saves only the layer and route time.

Run `BASE_URL=http://localhost:4483 node scripts/check-survey-link.mjs` and `XR_BOOT=1 SURVEY_LINK=coast node scripts/check-headset.mjs http://localhost:4483`. Repeat with `SURVEY_LINK=aerial` for relief or add `SURVEY_ROOM=1` for the headset browser handoff.

The route is a 32-second illustration on the [PIA17655 mosaic](https://science.nasa.gov/resource/titans-north-unannotated/). The path is separate from the imagined low flight. The initial chart is an observation. The heights, lighting and route are illustrative.

Run `BASE_URL=http://localhost:4481 node scripts/check-coast.mjs` and `BASE_URL=http://localhost:4481 node scripts/check-survey.mjs` on a build. For scripted Stella use `RADAR=1 node scripts/check-guide.mjs http://localhost:4396` and `CASSINI=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs http://localhost:4481`. Repeat with `ROOM_GUIDE=1` for simulated passthrough.

### Find the star shaping the wings of S106

[Open the story](https://spaceexplorer.tech/?story=s106) or [go straight to the photograph](https://spaceexplorer.tech/?atlas=s106&image=hubble). Choose the picture or ask Stella “Show me the image.” Choose ◎ to visit the waist, the right wing and the wide view. Try “Find the young star” and “Show me the right wing.” In the headset, ask for “the Hubble image of S106” or browse Telescope photos between the Large Magellanic Cloud and Roman’s Orion. Use the detail button for each stop and select the enlarged photo to pull back.

The [2011 Hubble view](assets/s106.md) is a separate observation of the region featured by NASA in December 2026. The guide points out regions in the image, with no simulated depth.

Run `node scripts/check-photo-browser.mjs http://localhost:4478` and `ARCHIVE=1 node scripts/check-headset.mjs http://localhost:4478` against a built preview. While the December 25 item is in the feed, run `S106=1 node scripts/check-guide.mjs http://localhost:4396` against the scripted Stella server. For stereo use `S106=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs http://localhost:4478` and repeat with `ROOM_GUIDE=1`.

### Fly through Saturn’s ring shadows

[Start above the ring shadows](https://spaceexplorer.tech/planets/saturn?scene=orbit&clouds=1&shot=ring-shadow). Press F or tap Fly. Without steering, the bright stripe passes beneath you in the first few seconds. Press F again to hover. Under More, return to the start or copy the flight link. The link always starts in a hover. From Saturn in Explore, ask Stella “Show me the ring shadows” or choose the arc over two lines under More. Back returns to the previous visit.

This staged visit holds the direction of sunlight relative to Saturn while the clouds drift. It shares the northern winter lighting and course with VR. Cloud features, nearby moons and speed can differ. The illustrated position in Saturn’s year applies only to this shot.

Run `BASE_URL=http://localhost:4415 node scripts/check-ring-shadow-flight.mjs` against a production build. Set FRAMES to an output directory to save the 20 Hz desktop flight. Test scripted conversation with `RING_SHADOW_FLIGHT=1 node scripts/check-guide.mjs http://localhost:4396` on the scripted guide server.

[Enter the clouds](https://spaceexplorer.tech/planets/saturn?scene=orbit&clouds=1). Watch the changing light beneath the rings as the planet turns. In this ordinary web flight, visibility depends on the time in the accelerated Explore simulation, latitude and direction. In VR, ask Stella “Fly through Saturn’s clouds”, then “Show me the ring shadows”. Look slightly down, ask “What is that bright stripe?”, then face the arrival heading and say “Start flying”. This optional jump starts in a hover at 28.9° north. The Sun stays fixed in the headset model.

[Cassini saw a bright stripe through the Cassini Division](https://science.nasa.gov/photojournal/natures-canvas/). In the model the direct ray from a cloud bank intersects the same equatorial band map as the visible rings. The band opacity, diffuse light, cloud heights and speed are artistic. Thin vapour uses interpolated illumination. This is an illustration, not a reconstruction of the spacecraft photograph.

Run `BASE_URL=http://localhost:4414 WORLD=Saturn node scripts/check-cloud-flight.mjs`, repeat with `TOUCH=1`, then use the stereo check under Beneath Saturn’s rings in VR. The browser check compares the same bank with the shadow sampler in and out of reach, on both sides of the ring plane. The stereo check uses scripted speech to visit the northern hemisphere, ask about the stripe and fly onward.

### Fly through the haze on Titan

[Land beside Dragonfly](https://spaceexplorer.tech/?scene=titan). Press F to fly over the dunes and L to land again. Look across the low ground toward the Sun. Patches of light stay on the same slopes as you move. Pale streaks in the sand give a sense of speed close to the ground.

The site, cloud gaps and shallow haze are an artist’s interpretation. Web and headset views share the lighting model. The headset uses simpler sand detail. Kraken Mare keeps its own atmosphere.

Run `BASE_URL=http://localhost:4412 node scripts/check-dune-flight.mjs` against a production preview. It checks both landings, dark frames, terrain clearance, haze at shallow angles and alignment of the light in the air and on the ground.

### Compare Io’s original and changing paths

[Start at Io](https://spaceexplorer.tech/?scene=io-flex). Ask Stella “What if Europa and Ganymede stopped tugging on Io?” to hear the explanation in place. Say “Show me what happens without the tugs” to open the cutaway. If paused, resume. Follow the solid amber orbit against the dashed blue original as the gold pulses weaken. Say “Restore the tugs” to reverse the experiment. On screen and in XR the same switch is in the cutaway controls.

This isolates one effect of resonance in the existing exaggerated model. The three moons keep the staged 4:2:1 rhythm. The change is accelerated, the gold traces flexing and closing the cutaway resets the comparison. The dated Orrery is unchanged.

Run `BASE_URL=http://localhost:4411 node scripts/check-io-section.mjs` against a build. The test reads the WebGL program after resizing and exercises paused, shared and restored views. Run the scripted Stella and headset checks under Inside Io below.

### Return to a Juno measurement after seeing Io flex

[Open Io’s infrared map](https://spaceexplorer.tech/?scene=io-heat). Ask Stella “Show me Loki Patera”, “Why is Io so hot?”, “Yes”, then “Back to the reading”. On screen, Back restores the marker too. In AR and VR, switch from the flex view to the infrared map to turn the model back to the site. The moons keep moving. The historical reading stays separate from the exaggerated deformation. A landing still takes an explicit request.

Run `BASE_URL=http://localhost:4409 node scripts/check-io-descent.mjs` against a production preview. For scripted Stella, use `JIRAM=1 node scripts/check-guide.mjs http://localhost:4396` and `JIRAM=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs` with the local test agent. Add `ROOM_GUIDE=1` for simulated AR.

### Step from Cassini radar into Kraken Mare

[Open the northern seas](https://spaceexplorer.tech/?observation=cassini). Zoom to Kraken Mare and choose the flight arrow. Browser Back restores the crop. With Stella, say “Show me Cassini radar”, “Find Kraken Mare”, “Take me there”, then “Back to the map”. The full polar view defaults to Kraken Mare. A marker on Ligeia or Punga does not stand in for Kraken Mare. The coast is an imagined scene with no exact location on the mosaic.

In room mode, the window icon or “Take me there” opens a view through to the moving sea. Close it to restore the marker. Selecting the star enters the scene. In VR the visit starts in a stationary hover. From Kraken Mare ask “Another one?” to hear about Io without changing scenes. From Io’s volcanic plains the same request offers Titan.

Use `STRANGE=1 node scripts/check-guide.mjs http://localhost:4396` for the web conversation and return from orbit. Use `RADAR_VISIT=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs` and repeat with `ROOM_GUIDE=1` to check the marker, window, entry and return. These tests simulate voice and headset poses. Physical passthrough and live speech still need testing.

### Ask Stella for the strangest place in the solar system

Ask “What’s the strangest place in the solar system?” from the opening view. Try “How do we know?” and “Yes” for Cassini radar, or “Take me there” for the illustrated Kraken Mare. At [Kraken Mare](https://spaceexplorer.tech/?scene=kraken), try the same question to hear about Io. “Show me the evidence” opens Juno’s hot spot map. “Why is Io so hot?” offers the exaggerated tide model. In a surface scene you can press V and type instead. The suggestion expires after 45 seconds or a change of scene. Room mode offers the map instead of asking for a landing.

Ask “What heats Io?” and follow with “How do we know?” for [Juno’s gravity measurements](https://www.jpl.nasa.gov/news/nasas-juno-mission-uncovers-heart-of-jovian-moons-volcanic-rage/). “Show me how” opens the exaggerated flexing model. From there ask “How did Juno measure that?” and “Show me where” to visit the infrared detections. The gravity experiment probes Io’s tidal response. The infrared observations locate escaping heat.

The picks are subjective. NASA describes [Titan’s methane cycle](https://science.nasa.gov/saturn/moons/titan/facts/), [Cassini’s northern radar mosaic](https://science.nasa.gov/resource/titans-north-unannotated/), [tidal heating on Io](https://science.nasa.gov/jupiter/jupiter-moons/io/facts/) and [Juno’s measurements of lava lakes](https://www.jpl.nasa.gov/news/nasas-juno-gets-a-close-up-look-at-lava-lakes-on-jupiters-moon-io/). The hot spots show the distribution of historical detections. Individual lake rims are below the resolution of that overlay.

Use `STRANGE=1 node scripts/check-guide.mjs http://localhost:4396` on the scripted guide server. For simulated stereo use `STRANGE=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs` with and without `ROOM_GUIDE=1`. Real speech recognition and physical headset testing remain open.

### From Curiosity’s selfie to its view across Valle Grande

[Open the archived story](https://spaceexplorer.tech/?story=curiosity-selfie). Tap the rover, inspect the mast or front wheel, then use the panorama thumbnail to look across the valley toward Cordillera. Back restores the same detail. Ask Stella “Show me Curiosity’s selfie”, “Find the mast”, “Show me the panorama” and “Back to the selfie”. Live coverage offers the photo only for the [matching NASA report](https://www.nasa.gov/missions/mars-science-laboratory/curiosity-rover/nasas-curiosity-mars-rover-becomes-longest-operating-surface-mission/). The archive remains available when that report leaves the feed.

The [earlier panorama](https://www.jpl.nasa.gov/images/pia26807-curiositys-panorama-of-mishe-mokwa-butte/) dates to May 29, 2025. PIA26844 combines December 11 and 17, 2026 views. NASA published it on December 23. The camera positions differ. Both use colors adjusted for Earth lighting. The app loads NASA’s smaller preview with the story, then the 1638 × 2048 rendition on request. Credit NASA/JPL-Caltech/MSSS.

Run `node scripts/check-selfie-navigation.mjs http://localhost:4404` for mouse, touch, crop restoration and missing-image behavior. Use `SELFIE=1 node scripts/check-guide.mjs http://localhost:4396` and `SELFIE=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs` with the local scripted guide. Both use a fixture for the dated release. Physical controller and live speech checks remain open.

### Compare two moons’ tides from the ground

[Stand on Europa](https://spaceexplorer.tech/planets/jupiter/moons/europa?scene=orbit&phases=17zqaw0xto30t1vb010brpi1egsdkkgszevyff4n60w7tb0sj3f00000i000090000yms20jz0v07puuyo261j0shswa4ddw00000&viewpoint=1%2C0%2C0%2C1%2C0%2C1%2C8%2C0%2C0.5). Ask Stella “Compare tides with Io”. Or open the orbit map and tap Io. Try “Which way is stronger?”, “Show the weakest tide”, then “Show the strongest tide”. In VR, point at a dot and click the trigger. If the chart has keyboard focus, 1 selects Io, 2 Europa and 3 Ganymede. Repeat the selection to clear it.

The longer mint arc marks the moon that experiences the stronger tidal gradient from its partner. Both strokes thicken as the moons approach. The width exaggerates small values using a square root scale normalized to this pair. The ratio of the arc lengths stays fixed because both directions share one separation. Jupiter dominates the tides. The arcs model differential gravity, without predicting ground motion or heating. The comparison uses [JPL gravity parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) and [mean orbital radii](https://ssd.jpl.nasa.gov/sats/elem/) with the displayed angle. The selection stays local to the open chart.

The surface map checks below cover a tap, a quarter turn and rewind from each site. The scripted guide and stereo checks also visit the two extrema from Europa. Physical controller and optical clarity checks remain open.

### Turn the orbits from the ice

[Follow Europa](https://spaceexplorer.tech/?scene=resonance&follow=europa&pace=0.5&viewpoint=1,0,0,1,1,8,0,0,0). Ask Stella “Land on Europa” and “Show the orbit map”, or open More and choose the landing icon, then the concentric orbits. Drag Io a quarter turn and watch it move off Jupiter. Trace the same path back. Tap the centre to put the map away.

On Io, Europa and Ganymede in the resonance model, the sky and the diagram share one clock. Letting go restores the previous playback state. In immersive VR, point at a dot and hold the trigger while moving it. The map uses illustrative spacing and an idealised 4:2:1 rhythm. It stays closed on arrival and is separate from the local tide diagram.

Run `CYCLE=1 SURFACE_MAP=1 node scripts/check-shared-sky.mjs` with BASE_URL set to the preview origin and repeat with TOUCH=1. Use `SURFACE_MAP=1 node scripts/check-guide.mjs http://localhost:4396` and `XR_GUIDE=http://localhost:4396 CYCLE_SITE=europa node scripts/check-headset.mjs` with the scripted guide.

### Drag Dragonfly through a scouting flight

[Stand beside Dragonfly](https://spaceexplorer.tech/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1). Ask Stella “Fly Dragonfly” and “Show the flight path”, or use the flight arrow and the arc above the ruler. Drag along the gold line or pale dashes to move the aircraft through time. In immersive VR, hold the trigger and trace the arc. Release to pause there. Ask “How high is Dragonfly?” or “Resume flight”.

With the path visible, Follow frames the whole loop on desktop and phone. Hide it for a closer chase, or zoom in manually. The camera holds steady during a drag, then returns to the chosen framing. Drag away from the path to orbit. In VR the observer stays on the dunes. Where departure and return overlap, start on a distinct stretch and drag toward the pad. The tabletop model remains parked. The path and rotor wash illustrate a possible flight, without spacecraft telemetry.

Run `SCOUT=1 SCOUT_PATH=1 node scripts/check-titan-sound.mjs http://localhost:4398` against a production preview, then repeat with TOUCH=1 and STILL=1 separately. Use `XR_GUIDE=http://localhost:4396 DRAGONFLY=1 SCOUT=1 node scripts/check-headset.mjs` with the local scripted guide to exercise trigger movement, release, voice and stereo viewpoints.

### Present a live flight on a second screen

Open [Jupiter’s moons](https://spaceexplorer.tech/?scene=resonance) or [Kraken Mare](https://spaceexplorer.tech/?scene=kraken) in desktop Chrome. Press M, open More and choose the projector icon. Move the audience window to a second display and double-click for fullscreen. Keep the presenter visible so the browser continues rendering. Hold Shift and move over the scene to point. Close the audience window or use the same icon to stop.

The audience sees everything drawn on the flight canvas, including in-scene labels. Menus, microphone audio and Stella’s voice stay on the presenter device. Use that device’s speakers for narration. This is local video at up to 30 fps. It requires canvas capture, a fine pointer, a window wider than 640 pixels and pop-ups enabled. Remote classroom sessions and Quest casting are separate.

Run `BASE_URL=http://localhost:4397 node scripts/check-projector.mjs` against a production preview. Set `SHOTS` to a local folder to retain recordings. The check isolates the external ad script and exercises live motion, pointing across aspect ratios, fullscreen, resize, blocked pop-ups and video track cleanup.

### Explore the Large Magellanic Cloud with Roman

Open [the December 22 story](https://spaceexplorer.tech/?story=lmc), [the sky map](https://spaceexplorer.tech/?atlas=lmc) or [the mosaic](https://spaceexplorer.tech/?atlas=lmc&image=roman). Tap ◎ for NGC 1916, the S-shaped nebula and the wide field. In Telescope photos in the room or VR, advance from Fornax A. Ask Stella “Show me the Roman image of the Large Magellanic Cloud”, then “Find the star cluster” or “Show me the S-shaped nebula”.

See [NASA imagery and registration](assets/roman-lmc.md). Run `BASE_URL=http://localhost:4395 LMC=1 node scripts/check-galaxy-tiles.mjs` and `ARCHIVE=1 node scripts/check-headset.mjs http://localhost:4395` on a built preview. The scripted guide check `LMC=1 node scripts/check-guide.mjs http://localhost:4396` requires the story in the live feed. The dated archive remains accessible after the feed rotates.

### Keep the shore in view through a head turn

At Kraken Mare, slowly look from the water to the sky, down at the shore, and back during flight. The stereo renderer now tests each bank and water tile against both eye views. It keeps the full wave envelope, the snapped shoreline and a margin for head movement. The regular browser camera is unchanged.

Run `STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_TURNS=1 TITAN_ONLY=1 SHOTS=1 node scripts/check-headset.mjs http://localhost:4392` on a built preview. In simulated VR all 11 shore poses matched the full meshes in both eyes. The 360-frame turn averaged 48,377 triangles per eye, down from 64,436. Check sustained pacing and casting with a wearer. Geometry counts alone cannot establish frame rate.

### Ask Stella for a shot over Europa

On the web, ask “Create a 30-second video rising from Europa” from home or the ice. Try “Make it vertical with music” or [open the draft](https://spaceexplorer.tech/?scene=resonance&compose=rise-vertical-30-music). The opening frame holds over the ice. Change the ratio, duration or speaker, then press play to render locally. Use the info panel for the current draft link. Back closes the setup. Music needs AAC encoding. This is a single illustrated flight preset. Stella cannot publish or start recording, and headset capture remains separate.

Check with `DRAFT=1 node scripts/check-guide.mjs http://localhost:4393` on a scripted Stella dev server. On a built preview run `BASE_URL=http://localhost:4391 DRAFT=1 SCENE=resonance TIDE_MUSIC=1 CLIP_SECONDS=30 node scripts/check-clip.mjs`. Use `SCENE=europa` for vertical touch and replace `TIDE_MUSIC=1` with `NO_AAC=1` to exercise the silent fallback.

### Find Earthset at the Moon

Open [the Moon](https://spaceexplorer.tech/planets/earth/moons/moon), open its scenes and choose Earthset. Hover for a silent preview or ask Stella “Preview Earthset” and “Open Earthset” with the gallery open. In AR and VR, focus on the Moon and open Nearby scenes. The three pictures lead to Apollo 11, Shackleton and Earthset. The flight is simulated. Back reveals the crew’s photograph, then returns to the lunar model. “Back to the Moon” skips the photograph. [Share the replay with that return path](https://spaceexplorer.tech/planets/earth/moons/moon?observation=orion-flyby). The original news link still returns to the story.

Use `BASE_URL=http://localhost:4388 node scripts/check-apollo.mjs` on a built preview and `APOLLO=1 node scripts/check-guide.mjs http://localhost:4393` on the Stella development server. For simulated headset input run `XR_GUIDE=http://localhost:4393 LUNAR_GALLERY=1 node scripts/check-headset.mjs http://localhost:4388` in VR and repeat with `ROOM_GUIDE=1`. Check app launch with `XR_BOOT=1 LUNAR_LINK=1 node scripts/check-headset.mjs http://localhost:4388`. These checks inject speech transcripts and controller input. They do not measure headset performance or test a live microphone.

### Watch Earth set and rise from Orion

[Start the tracking view](https://spaceexplorer.tech/?observation=orion-flyby), [open a stationary headset window](https://spaceexplorer.tech/ar?observation=orion-flyby), or press play on the Earthset photograph. Ask Stella “Replay Earthset”, “Show Earthrise”, “Pause”, “Where is Earth?” or “Back to the photo”. The down and up arrows pause near the two crossings. The web slider covers 22:30 UTC on April 6 through midnight. Playback slows at the lunar horizon.

Rebuild with `node scripts/orion-trajectory.mjs`. One-minute [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) ICRF geometric vectors for Artemis II (−1024), the Sun and Earth relative to the Moon are interpolated using position and velocity. The simulation uses spherical bodies, approximate orientation, enhanced [NASA lunar slopes](https://science.nasa.gov/svs/cgi-moon-kit/), fixed clouds and a tracking lens. It omits light travel time and terrain at the limb. Neither the camera nor the shortcuts reproduce exact shutter times. Compare [NASA’s Earthset and Earthrise photographs](https://www.nasa.gov/news-release/nasas-artemis-ii-crew-beams-official-moon-flyby-photos-to-earth/).

Run `node scripts/check-orion-flyby.mjs http://localhost:4386` against a production preview. Set SHOTS to a directory for a complete playback recording and stills. Use the Earthset checks below to exercise voice and controller handoffs.

### Look back from Orion

Open [Earthset](https://spaceexplorer.tech/?observation=earthset), [the story](https://spaceexplorer.tech/?story=earthset) or [the headset view](https://spaceexplorer.tech/ar?observation=earthset). Ask Stella “Show me Earthset”, then “Zoom in on Earth”, “Find the horizon”, “Show the craters”, “Full photo” or “Back to the story”. Select a point or pinch to explore the photograph. The headset pinpoint action cycles through all three details.

The [NASA photograph](https://www.nasa.gov/image-article/earthset/) is the full frame from the Artemis II crew on April 6, 2026, resized for display. Orion’s motion carried Earth behind the Moon. The [December 21 Moon Joy release](https://www.nasa.gov/news-release/nasa-moon-joy-exhibit-shares-artemis-ii-with-orlando-travelers/) describes the crew’s selections for Orlando. The photograph is related mission material. Its inclusion in the exhibit is unconfirmed.

Run `node scripts/check-earthset-view.mjs http://localhost:4385` against a production preview. Use EARTHSET=1 with check-guide and XR_GUIDE check-headset for scripted Stella, or XR_BOOT check-headset for simulated installed controller entry.

### Take a pressure balloon down through Venus’s clouds

Open the [pressure experiment](https://spaceexplorer.tech/planets/venus?descent=1&balloon=1) or open the gauge during the descent and select the balloon. From above the reference layer this pauses at 50.4 km. Press play, scrub or land. The dotted outline marks the original volume. The thermometer changes the blue constant-temperature gas to coral gas at the local air temperature. [Open the temperature comparison](https://spaceexplorer.tech/planets/venus?descent=1&balloon=thermal). The links start at the reference altitude. In the descent, ask Stella to “show me the pressure balloon”, “match air temperature” or “hold gas temperature constant”.

This compares two [ideal gas](https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/equation-of-state-ideal-gas-2/) limits using the existing simplified atmospheric profile. Each radius scales as the cube root of relative volume. Above the reference level both shapes scale together to fit. It assumes a fixed amount of gas, matching inside and outside pressures, no skin tension and no material failure. The demonstration does not model a real balloon surviving Venus.

Run the Venus checks below for rendered volume, mode switching, Stella, simulated room and VR. Test visibility and reach on physical Quest separately.

### Follow the Sun over Mars

[Fly through Melas Chasma](https://spaceexplorer.tech/planets/mars?scene=orbit&terrain=1) or [cross Olympus Mons](https://spaceexplorer.tech/planets/mars?scene=orbit&terrain=1&olympus=34904-30768). Ask Stella to “look at the Sun” or select the sunburst under More. This turns your gaze once while the selected route continues. On the summit route the default lens widens to Natural. Drag to take over. In VR, look around freely at either site.

The sky, weather, Sun size and lighting are artistic. [NASA’s images of Martian skies](https://science.nasa.gov/solar-system/planets/mars/what-does-a-sunrise-sunset-look-like-on-mars/) inform the warmer horizon and cooler glow. The browser samples a planet-fixed layer. VR uses local coordinates over the relief model and leaves head orientation untouched.

Run the Melas and Olympus route checks below with `MARS_SKY=1` to verify framing and arrival on desktop and touch. `NAMED_FLIGHT=1` checks scripted Stella, and the simulated VR crossings exercise both eyes. Check frame pacing and comfort on the physical Quest separately.

### Compare Jupiter’s auroral footprints

Open [the polar view](https://spaceexplorer.tech/planets/jupiter?inside=1&footprint=all) or ask Stella to “compare all three footprints”. Select a moon to isolate its magnetic connection. Select it again to compare all three. Drag to turn Jupiter and zoom to inspect the luminous curtains. Pause holds the moons and the light still while you change views.

The [Hubble ultraviolet observation](https://science.nasa.gov/photojournal/pj-satellite-footprints-seen-in-jupiter-aurora/) distinguishes Io, Europa and Ganymede’s spots from the main oval. The tilted dipole is an illustration with compressed distances, enlarged moons and exaggerated light. The opening longitudes are chosen for clarity. This scene does not predict a particular night’s aurora.

Run `node scripts/check-inside-jupiter.mjs http://localhost:4331` for the desktop and touch checks. The INTERIOR checks in check-guide and check-headset exercise Stella and simulated XR.

### From a NASA archive story to Enceladus

[Open the archived report](https://spaceexplorer.tech/?story=cassini-plumes) or say “Open the Enceladus story”. Choose Cassini for the photograph or Ice jets for the 3D illustration. Ask Stella “When was this taken?” or “Where was the Sun?” from the story or crescent. Try “Show me the photo”, “Next photo”, “Back to the model”, “Compare the grains” and “Back to the story”. In XR the report is spoken. The room keeps the tabletop model and VR adds the flyover.

[NASA’s PIA14599 release](https://science.nasa.gov/photojournal/dark-moon-dramatic-plume/) distinguishes the February 20, 2012 exposure from the March 12, 2012 publication. The app offers the archive separately when a current search finds nothing. A shared story or journal entry opens the archived report. Copying the image link from the viewer opens the standalone photograph.

Run `node scripts/check-enceladus.mjs http://localhost:4331` against a build. Use `PLUME_STORY=1 node scripts/check-guide.mjs http://localhost:4393` with scripted Stella for an unavailable feed and a voluntary archive visit. Use `PLUME_STORY=1 XR_GUIDE=http://localhost:4393 node scripts/check-headset.mjs http://localhost:4393` for simulated VR and add `ROOM_GUIDE=1` for mixed reality.

### Reduce stereo work along Kraken Mare

The XR shoreline checks the full range of elevations beneath each possible stone position before drawing either eye. Cells entirely outside the shader’s height band can skip both draws. The local cache lasts until the cell grid moves or the coast map changes. Eyes, poses, shore textures, wave motion and visible stone detail stay unchanged.

Run `STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_TURNS=1 TITAN_ONLY=1 SHOTS=1 node scripts/check-headset.mjs http://localhost:4331` against a production build. Across a 360-frame simulated flight and turn, the mean submitted triangles per eye fell from 82,541 to 64,433. Stone triangles fell from 30,703 to 12,594. The eight shore poses matched the uncropped geometry in both eyes. Pixel readbacks affect timing. Measure sustained frame pacing separately on a worn Quest with and without casting.

### Compare the plume flight with Cassini

[Open the crescent](https://spaceexplorer.tech/planets/saturn/moons/enceladus?plumes=1&cassini=PIA14599) or [inspect the jets](https://spaceexplorer.tech/planets/saturn/moons/enceladus?plumes=1&cassini=PIA11688). During the Enceladus plume visit, choose the camera or ask Stella “Show me what Cassini saw”. Tap for detail, switch observations with the camera and use Back to resume the same model. On the web, the link button shares the complete observation. In XR the picture stays in front of the model at a fixed distance.

These are separate NASA observations. The model illustrates the physics and makes the ice visible. The photographs retain their published pixels, including the faint plume under the crescent. Open Info for credits.

- [PIA14599](https://science.nasa.gov/photojournal/dark-moon-dramatic-plume/) · NASA/JPL-Caltech/Space Science Institute · SHA-256 `01b3f8bd39c993aa19c7f6e9482b4ae6a283e7cc4ea763153864f56efb240e6a`
- [PIA11688](https://science.nasa.gov/resource/bursting-at-the-seams-the-geyser-basin-of-enceladus/) · NASA/JPL/Space Science Institute · SHA-256 `38fdd8c470304c1d3871f478b408e11eec88c323345e6341eb4c667a7a236bd3`

Run the Enceladus checks below, adding `PLUME_PHOTO=1 PLUME_LINK=1 ROOM_GUIDE=1 XR_SPACE=1` for the simulated installed link. Desktop and touch checks compare the paused scene before and after, reopen the shared mosaic and block the crescent request to exercise recovery. Live microphone and worn headset checks remain open.

### Climb the Olympus Mons summit rim

[Fly from the caldera floor](https://spaceexplorer.tech/planets/mars?scene=orbit&terrain=1&olympus=34904-30768), choose Olympus Mons in Mars scenes or ask Stella “Fly over Olympus Mons”. The route gains 2.60 km between two MOLA samples. In More, open the map to choose two new points, switch to Melas Chasma or copy a flight link. Browser flight follows the globe. Steering releases the route. Reduced motion starts in a hover.

In the headset ask “Show me Olympus Mons”. Choose true scale or raised relief, select two pins, or in VR choose Enter caldera to hover on the suggested route. Say “start flying”, “hover”, or “back to the map”. The local flight uses a 1:200 model. AR stays at the table and offers the marked route in the browser after leaving XR. The MOLA data includes interpolation. Sky, surface detail and lighting are illustrative. See [terrain sources](../public/terrain/README.md#olympus-mons).

Run `OLYMPUS=1 node scripts/check-melas-map.mjs http://localhost:4331` for desktop and touch. With the scripted guide server, use `NAMED_FLIGHT=1 node scripts/check-guide.mjs http://localhost:4393` and `XR_GUIDE=http://localhost:4393 MELAS=1 OLYMPUS=1 node scripts/check-headset.mjs http://localhost:4331`. Add `ROOM_GUIDE=1 MELAS_TRIP=1` for AR and web handoff. Omit OLYMPUS for Melas. Physical headset comfort and live microphone verification remain open.

### Follow a moon across Jupiter’s system

[Open Europa’s tides](https://spaceexplorer.tech/?scene=europa-flex) and select another moon on the small orbit map. The camera lifts toward a view of Jupiter and the orbital paths, then follows the moving destination. Choose a different moon during the flight to redirect it. Pausing the moons leaves the camera free. Reduced motion goes straight to the new viewpoint. The shared browser camera handles mouse and touch. Headset tracking stays independent.

Run `node scripts/check-follow.mjs http://localhost:4331` against a production preview for paused and double-speed crossings, returning to a shared view, and changing destinations before arrival. The test projects the four centers through the browser camera and ignores the inset map. It checks framing, movement and clearance from Jupiter. A projected center by itself does not prove visibility through an occultation.

### Investigate an intermittent black frame

A production recording caught the black “Loading Titan…” dialog for one video frame when returning to Cassini radar from Kraken Mare. The map now reuses the last successfully loaded northern radar, sunglint or Dragonfly landing image before paint. Only one image is retained. A different image can replace it, and a first visit still needs a download. This explains one transition flash. Unexpected black frames during steady playback or on a cast remain unconfirmed.

Run `BASE_URL=http://localhost:4408 node scripts/check-radar-return.mjs` against a production preview, then repeat with `WEBKIT=1`. The check disables caching and withholds repeat requests. Both the mouse and touch runs must have the full image available when the restored dialog first appears.

A WebKit Kraken Mare stress run caught 9 near-black crops among 270 samples during resizing under load. With the drawing buffer resize moved to the start of the next render, the old image scales briefly to fill the available area. This addresses the resize gap. Flashes at a fixed viewport, in the headset or on a cast still need independent traces.

Run `BASE_URL=http://localhost:4331 node scripts/check-resize-frames.mjs` on a production preview after `node node_modules/playwright-core/cli.js install webkit`. Set `CHROME=1` for Chrome or `SHOTS=/tmp/resize` for captures. This deliberately delays the next animation callback through three viewport changes and checks the actual visible terrain before, during and after. The separate live monitor below samples ordinary playback.

The WebXR entry screen has its own canvas. Resizing it between draws erased the Sun and all the planets, leaving only the dark gradient and launch panel. It now retains the last drawn image like the main canvas. Stereo sizing remains immediate from the moment Three receives a session, including setup before the first headset frame.

Run `XR_PREVIEW=1 BASE_URL=http://localhost:4331 node scripts/check-resize-frames.mjs` to reproduce the held-frame test on the Kraken Mare entry screen. CI runs the Chrome variant. In WebKit the three held crops went from zero warm pixels to over 90 each at 300 × 150. This tests browser preview resizing only. A fixed-size flash or an interruption on a real cast still needs a trace.

With the local preview running, use `BASE_URL='http://localhost:4331/?scene=kraken' node scripts/watch-preview.mjs`. Navigate normally in the new Chrome window. Press F8 just after a flash, even if it has already disappeared. A sudden drop from a lit center to almost black also triggers a trace. In dim scenes like a zoomed lunar eclipse, the monitor waits up to half a second for light to return in the same regions. It marks the first missing sample. A long blackout or a change of view can defeat this comparison, so F8 still works independently. Close the preview window to finish.

Open the printed local `index.html` and step with the arrow keys. Each trace keeps up to 180 preceding and 24 following compositor samples, plus approximate input, visibility, resize and WebGL context events in `trace.json`. The displayed mean averages the brightest RGB channel of each pixel in the central crop. Lit counts how many of the 3,192 sampled pixels exceed 24 in any channel. The tool saves at most ten traces in a temporary folder. Screenshots include anything visible in the tab. Inspect before sharing. The tool uploads nothing.

If the independent image decoder crashes, the monitor restarts it and retries the interrupted batch once. A persistent error stops capture while leaving the preview open. The isolated check crashes only its own decoder during F8 capture and verifies continuity.

Use `node scripts/watch-preview.mjs --check` against the default Kraken Mare preview on port 4331 to test ascent, return, F8 and deliberate blackouts over Kraken Mare and the zoomed Tycho eclipse in an isolated browser. Chrome may omit frames, capture adds overhead, and request interception disables the browser cache. Dark space may trigger a false alarm. This tool samples browser output only. It cannot verify a headset display or TV cast.

### Skim the dunes on Titan

[Land beside Dragonfly](https://spaceexplorer.tech/?scene=titan). Press F to fly over the low crests, then L to settle in another lane. Look for bands of darker grains wrapping around lighter ground. [Cassini’s view of Titan](https://science.nasa.gov/resource/titan-features-and-interactions/) inspired the long dunes. The local relief, scale and colours are an artist’s interpretation.

Run `BASE_URL=http://localhost:4331 node scripts/check-dune-flight.mjs` against a preview build. It checks both landings for dark frames and movement, then compares the active WebGL height function with the flight planner along the route and on an 800 m square grid.

### Watch two moons disappear into Jupiter’s shadow

[Play the double eclipse](https://spaceexplorer.tech/planets/jupiter?shadowPair=io-europa) or [pause on the overlap](https://spaceexplorer.tech/planets/jupiter?shadowPair=io-europa&instant=1815601554689). Ask Stella “Show me a double eclipse” from the overview or Jupiter. Open the clock at Jupiter and choose the two hollow circles, or use the eclipse action in Jupiter’s headset controls. The two-circle button in the replay pauses with both moons in shadow. The chain icon copies the exact web instant for another browser or the installed Quest app. Reduced motion starts paused on the overlap.

Six hours from July 14, 2027 at 18:30 UTC play in 24 seconds. Each dot goes dark inside its blue interval. Europa enters first at about 19:10, Io follows at 21:31, Europa emerges around 21:59, then Io at 23:48. These are estimated geometric times at the moons, using the calculations below. Jupiter blocks sunlight for each separately. The amber and blue guides and enlarged moons are illustrative.

Run `node scripts/check-double-eclipse.mjs` against a production preview on 4331, or specify `BASE_URL`. Use `DOUBLE_ECLIPSE=1 node scripts/check-guide.mjs http://localhost:4393` with scripted Stella. For the stereo controller checks below, substitute `DOUBLE_ECLIPSE=1` for `JOVIAN_DATE=1` and run both installed and guided paths.

### Follow Io into Jupiter’s shadow

[Io in eclipse](https://spaceexplorer.tech/planets/jupiter?meeting=inner&alignment=1797640490965&instant=1797561082805) opens paused. Play to see Io emerge, or scrub back to watch the whole passage. The eclipse icon between the readings cycles through passages in the current interval. In Quest use More, then the eclipse icon. Try “Show me Io in Jupiter’s shadow” and “Which moon is in shadow?” Open [the Europa and Ganymede encounter](https://spaceexplorer.tech/planets/jupiter?meeting=outer&alignment=1797792811028&instant=1797787968340) and ask “Show me a double eclipse.”

Amber points toward the Sun. Blue marks the projected shadow direction in Jupiter’s equatorial plane. The guide narrows with the Orrery’s distance compression. Its edges are illustrative. The colored bars use each moon center’s 3D position relative to the estimated umbra. At high playback rates an entire passage can take less than a second. The rings and faint surface fill keep eclipsed moons visible. [NASA’s New Horizons image](https://science.nasa.gov/photojournal/io-in-eclipse/) shows how different Io actually looks in darkness.

The geometric clock excludes Earth light travel time. The estimate projects Jupiter’s oblate limb, includes the Sun’s finite angular size, and ignores atmospheric refraction, mutual eclipses and very short grazing events that fall between half-hour samples. Do not use it for contact predictions. See [JPL physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html) and the eclipse and shared-cursor checks in `src/astronomy/jovianLight.test.ts`.

### Scrub through the approach of two moons

Open [Jupiter in the Orrery](https://spaceexplorer.tech/planets/jupiter), open the clock and choose Io · Europa or Europa · Ganymede. Reopen the clock or ask Stella “Show me the tide graph.” Play covers the interval from the previous opposition to the selected alignment in 16 seconds. Scrub the graph to pause. Tap the date to change the time or pair. The clock with a return arrow restores the original time and speed. “Play the full approach”, “Pause the approach”, “Compare their pull and tides” and “Hide the graph” work during a dated comparison.

Both curves use the same linear scale. Each starts at 1× for the selected pair at opposition. [Mutual pull follows inverse square distance and the leading tidal gradient follows inverse cube distance](https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html). At the December 19, 2026 00:34 UTC Io–Europa alignment, the calculated ratios round to 17.8× and 75.0×. These compare two instants using uncompressed geometric positions. They exclude Jupiter’s own tide and any material response or heating. The XR resonance model keeps its staged clock.

Run `BASE_URL=http://localhost:4331 node scripts/check-jovian-meetings.mjs` and `JUPITER_MEET=1 node scripts/check-guide.mjs http://localhost:4393` with a scripted guide server. Check both endpoint readings, phone visibility, scrub, pause, resume and clock restoration. Repeat the browser check with `LAYOUT=1` to check short portrait, landscape, tablet and tall portrait framing and restoration.

Use the chain icon on the plot to copy a paused instant. [Open the December 18 midpoint](https://spaceexplorer.tech/planets/jupiter?meeting=inner&alignment=1797640490965&instant=1797564336006) in a browser or the installed Quest app. In VR or passthrough, expand Jupiter’s controls and select the clock, or ask Stella “Show me the next Io and Europa alignment.” Select a point on the graph to pause there, use the clock to hide it, or ask “Show the other pair.” The 4:2:1 control switches to the illustrative resonance model. Back returns to Jupiter. The dated model uses enlarged bodies with illustrative lighting and surface orientation. Its local clock leaves the rest of the room alone.

Run `JOVIAN_DATE=1 XR_BOOT=1 node scripts/check-headset.mjs http://localhost:4331` for installed link, stereo framing, resume and return. Use `JOVIAN_DATE=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4393 node scripts/check-headset.mjs http://localhost:4331` with the scripted guide server for the controller and voice sequence. Repeat with `ROOM_GUIDE=1` for simulated passthrough.

### Follow sunlight around Shackleton

[Open Shackleton crater](https://spaceexplorer.tech/planets/earth/moons/moon?site=shackleton) from the Moon’s scene picker or ask Stella “Show me the lunar south pole.” Rotate the relief, scrub the Sun direction, or say “Show persistent shadows.” Back returns to the Moon. On the web, NASA reports that explicitly mention the lunar south pole can also open this related model. Go back again to return to the report.

The [terrain notes](../public/terrain/README.md) explain the 96 simulated directions, resolution and limits of the shadow overlay. Keep these simulations separate from a mission site selection, a map of ice or the dated Tycho sky.

Run `node scripts/check-study-handoff.mjs` against the preview, then use `SHACKLETON=1` with the scripted web guide and the XR journey guide in both modes. The headset test checks the terrain, overlay, pause, return and session continuity. Worn Quest verification remains open.

### Move the Moon closer to Earth

[Open the mean distance](https://spaceexplorer.tech/planets/earth?seasons=1&moment=1,earth,tide100,0,0,0,1) or [try half](https://spaceexplorer.tech/planets/earth?seasons=1&moment=1,earth,tide50,0,0,0,1). Select the Moon icon in Earth's year or ask Stella “Move the Moon closer to Earth.” Drag the Moon, select a gold stop, or tap Earth to reset. In a headset select the Moon to cycle, or move the grip sideways. Ask “Why two bulges?” or “Restore the Moon.” Back returns to the year. The link captures a paused comparison.

[NASA's average center distance](https://science.nasa.gov/moon/by-the-numbers/) is 384,400 km. The [tidal gradient](https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html) scales as the inverse cube. Half the distance gives eight times the gradient. The long axis of the cyan shell shows that relative change with exaggerated relief. The Moon-facing frame compresses distance and animates spin for illustration. Local sea levels, the Sun and long-term orbital dynamics are outside this comparison. The dated Orrery is untouched.

Run `BASE_URL=http://localhost:4331 node scripts/check-lunar-tides.mjs` and `XR_BOOT=1 LUNAR_TIDE=1 node scripts/check-headset.mjs http://localhost:4331` against a build. Use `LUNAR_TIDE=1` with check-guide and check-headset on the scripted guide server. Add `ROOM_GUIDE=1` for room mode. Check grip travel and comfort with a wearer.

### Follow Huygens down to Titan

Open [the descent](https://spaceexplorer.tech/?observation=huygens-descent) or [the XR board](https://spaceexplorer.tech/ar?observation=huygens-descent), or ask Stella “Show me the Huygens descent.” Select the circle on the upper mosaic, then the X to see the ground photo and compare pebble sizes. Back retraces the observations. The up arrow on the web ground photo opens the descent.

These are still observations from 2005. The [17–8 km mosaic](https://science.nasa.gov/resource/titans-surface-4/) and [7 km–500 m mosaic](https://science.nasa.gov/resource/titans-surface-2/) trace the probe track with white dots. The [processed color surface photo](https://science.nasa.gov/resource/first-color-view-of-titans-surface-2/) shows the landing site. Credit ESA/NASA/JPL/University of Arizona. The zoom and gold targets are interface cues. Keep Dragonfly’s illustrated landing separate.

Run `BASE_URL=http://localhost:4331 node scripts/check-huygens-descent.mjs` against a production preview. Hold the lower image request through the transition and check the previous image stays visible. Use `DISR=1` with check-guide and check-headset for scripted navigation and `ROOM_GUIDE=1` for room mode. Physical Quest controller aim, offline shell refresh and live conversation still need device checks.

### Stop Io just inside Jupiter’s limb

[Watch from Europa](https://spaceexplorer.tech/?scene=io-transit) and ask Stella “Pause at full transit” or open More and select the disk with pause bars. This replays from the beginning, then holds when Io is nearer and its whole disk fits inside Jupiter’s as seen from the ice. The web replay shows the four Galilean moons. Pull back with ↑ and return with ↓. Space resumes. The [headset model](https://spaceexplorer.tech/ar?scene=io-transit) stages Io and Europa relative to the visitor’s heading. It opens a fresh replay. A gold cone shows Jupiter’s apparent disk from Europa and blue follows Io’s shadow. Both scenes use compressed distances and exaggerated disks.

Use `BASE_URL=http://localhost:4331 node scripts/check-io-pass.mjs` with and without REDUCED=1. SHADOW=1 isolates the change in Jupiter’s lighting. IO_CONTACT=1 with the guide and headset scripts checks voice, the shell link and the room control. Both simulated XR modes measured Io’s whole disk inside Jupiter’s from the cone tip. A worn-device check remains open.

### See why the stars loop

[Gaia star dance](https://spaceexplorer.tech/?observation=gaia) opens from the [NASA report](https://spaceexplorer.tech/?story=gaia), Stella or [XR](https://spaceexplorer.tech/ar?observation=gaia). Tap to isolate a nearby star. Drag through time or ask for parallax alone, then proper motion alone. See [field selection and scale](assets/gaia.md). Run `node scripts/check-gaia.mjs` against a production build to measure the highlighted star’s position over a year. Use GAIA=live with the guide and headset checks for the round trip.

The December 22 Chrome preview retest found no fully black frames among 9,480 compositor samples across home, Saturn, Titan, Kraken Mare and Gaia, or 2,681 samples of Titan transitions. The occasional flash remains unconfirmed. Identify the exact preview, scene and action before changing renderer behavior. Physical headset and cast output remain unverified.

### Read the moons’ orbital clocks

[Freeze a count above Jupiter](https://spaceexplorer.tech/?scene=resonance&lap=20&viewpoint=1,0,0,1,1,22.8,0,1,0) or [compare the tidal portraits](https://spaceexplorer.tech/?scene=tide-lineup&viewpoint=1,0,0,1,1,12,0,1,0,12). A solid dot counts one completed orbit. The bright part of a hollow rim measures the fraction of the next orbital period that has elapsed. On an oval orbit that fraction can differ from the fraction of the path traveled. Ask Stella “How far has Europa gone?” or “How many laps so far?” Tap a gold diamond to revisit a neighboring conjunction.

Run `BASE_URL=http://localhost:4331 node scripts/check-orbit-count.mjs` for desktop and touch playback, GPU progress, rendered marks, sharing and revisits. The `--smoke` option checks the paused example in CI. Use `HANDOFF=1` for the transfer between portraits and orbits.

### From Europa’s ice to Jupiter’s rhythm

Open the scene gallery at Jupiter or Europa and choose **Rise from Europa**. Stella can preview the flight in either gallery or launch it on request from the overview or either world. The six-second preview compresses a flight captured in the app. In XR, selecting the scene prepares the launch site and leaves the climb to the visitor.

[Start on the ice](https://spaceexplorer.tech/?scene=resonance&rise=europa) and watch the camera rise into the [4:2:1 demonstration](https://spaceexplorer.tech/planets/jupiter?scene=resonance&journey=outer-worlds). Opening the demonstration directly reveals the live orbit tracks over a rendered Jupiter. No moon positions are prepainted on the globe. The ascent uses a separate view of the ice for each orientation.

Open More and select the headset icon to start at the same site in VR. In room mode, the gold pin marks the launch site. Select Enter Europa to step onto the ice. The headset waits for the visitor to choose the orbit icon or ask Stella to “Rise from Europa”. Pause holds the climb while moving moons keep their time. The return action restores the launch site. Head tracking controls the view throughout.

Run `XR_EUROPA_RISE=1 XR_LESSON=vr node scripts/check-headset.mjs http://localhost:4331` for browser transfer and `XR_EUROPA_RISE=1 XR_LESSON=ar XR_HANDOFF=1 node scripts/check-headset.mjs http://localhost:4331` for the installed link. These use emulated tracking and controllers. Check physical comfort, passthrough and casting separately on Quest.

Run `BASE_URL=http://localhost:4331 node scripts/check-titan-first-frame.mjs` for delayed textures and gallery entry, and `node scripts/check-cold-arrivals.mjs` for 28 cold-start cases. Use `node scripts/check-resonance.mjs http://localhost:4331` to compare Io’s motion with circular and eccentric orbits. Measure the globe under the orbital plane, since its plume shares the same picking ID. Recapture with `node scripts/capture-jupiter-arrivals.mjs` followed by `node scripts/arrival-previews.mjs`.

An extended Chrome check of the Orrery and Kraken Mare found no blank central frames during automatic resolution reduction or viewport resizing. A black flash during sustained headset use remains unverified.

### First light in the Orrery

The [home page](https://spaceexplorer.tech/) starts with the Sun captured from the Orrery before any date-dependent geometry is available. The same crop carries through React startup and fades into the live render after its first draw. Reduced motion skips the fade. The astronomy loading status remains accessible and appears below the Sun on slow connections. Launch links to other scenes keep their own openings.

Run `node scripts/check-first-light.mjs` against a production preview on port 4331. It holds the app and astronomy module separately, checks the center of the actual browser output through both transfers, and tests the slow status in reduced motion. Regenerate the embedded crop with `node scripts/capture-first-light.mjs` after changing the Sun or overview camera.

### Saturn openings

[Approach the rings](https://spaceexplorer.tech/planets/saturn?rings=1) or [open Pan’s wakes](https://spaceexplorer.tech/planets/saturn?pan=1). Cold links now start with a reduced copy of the first WebGL composition, sharpen as the image arrives, then yield to the ring pass once it draws. Reduced motion opens beside the ice. In-app arrivals from Titan keep the moving crossing.

Reloading these two stops in Outer Worlds produced two empty scene frames per reload on desktop and phone in Chrome. The repeat capture showed none at either reload. Intermittent blanks during sustained playback remain unconfirmed.

Run `node scripts/check-journey.mjs http://localhost:4331` to check the compositor during both reloads and `node scripts/check-cold-arrivals.mjs` for 24 first-paint compositions. Regenerate Saturn frames with `BASE_URL=http://localhost:4331 FLIGHT_ENTRY=rings node scripts/capture-titan-arrivals.mjs` and `node scripts/arrival-previews.mjs`.

### Share a tide observation

[Stand on Europa at the near diamond](https://spaceexplorer.tech/planets/jupiter/moons/europa?localTide=1&scene=orbit&phases=1zuhn8uys4cvx3viw85vxngq8jr0p4is26gseqox70apnrxj8fjhegsyfa9u8u9j54zg28ub8f1g81l4kodwb41482hag3nhddxwx&viewpoint=1%2C0%2C0.15548%2C1%2C0%2C1%2C-0.571574%2C-0.009907%2C-0.416297%2C0.707037%2C0.00578%2C0.00068%2C0). Tap the other diamond to compare the direction of Jupiter’s pull. The sky starts paused so a class can begin at the same instant. Resume to watch the other moons move.

On Europa, Io, Ganymede and Callisto, copying or saving a surface view now includes the local tide diagram when it’s open. Hide it first for a clean view. A room link marks the site on the globe. Visiting the pin restores the diagram in space. Only the simulated site and sky travel with the link.

Run `LOCAL_TIDE=1 BASE_URL=http://localhost:4331 node scripts/check-shared-sky.mjs` for copies, journal and playback. Set `LOCAL_TIDE=1 XR_MOON_LINK=europa XR_LESSON=vr` with `node scripts/check-headset.mjs http://localhost:4331` for the simulated headset return, or use `XR_LESSON=ar XR_HANDOFF=1` with the same moon and tide flags to revisit the pin. On-device readability still needs a headset check.

### Find the sideways tide on a moon of Jupiter

On [Europa](https://spaceexplorer.tech/?scene=europa), Io, Ganymede or Callisto ask “Where does the tide pull sideways?” for an explanation in place. Say “Take me where the tide pulls sideways” to visit the near diamond, or add “on the far side”. The local tide diagram opens on request. Tap the upper arc or point with the headset controller. On screen, drag along it to preview a mint arrow while the white dot stays at your site. Release to visit. Say “Back to my spot” to return.

The two diamonds are example sites in an equatorial slice. In the [leading tidal field](https://www.pmf.unizg.hr/_download/repository/A_Student__039_s_Guide_to_Geophysical_Equations.pdf#page=137), the radial term vanishes at cos² θ = 1/3. The dashed line shows the local tangent. Arrows describe differences in gravity relative to the moon’s centre. They do not predict terrain displacement.

Run `node scripts/check-local-tide.mjs` against the production preview on port 4331. Use `JUPITER_SHADOW=1` with the scripted guide and the Europa Outer Worlds shared chapter with the headset check. Verify physical target size and comfort on a worn headset.

### Hear the shoreline around you

[Listen from the bank of Kraken Mare](https://spaceexplorer.tech/?scene=kraken&coast=2&viewpoint=1,0,-0.14,1,-26,246,3.4,3,0,0,0). With headphones on, open More, enable the speaker and turn away from the sea. The nearest breaker and up to two flanking patches follow the rendered bank. Their timing follows the three long illustrated swells. Head or camera orientation changes their binaural positions. Ripples directly below fade over dry ground. These sounds are an artistic interpretation.

Run `SHORE=1 node scripts/check-titan-sound.mjs http://localhost:4331` and repeat with `TOUCH=1`. The headset sound check below measures left and right audio from the closest patch while turning, looking back and looking down. Add `XR_RAIN=1` to exercise the rain mix. Check perceived direction, comfort and audio cost on a worn Quest separately.

### Keep the first view visible on a cold connection

Shared Titan, Jovian moon, tidal lineup and lunar eclipse links start with a small copy of their opening frame embedded in the initial stylesheet. The full cover sharpens the same composition while WebGL loads. After recapturing any images under `public/scenes/arrival`, run `node scripts/arrival-previews.mjs` to refresh the embedded copies.

Run `BASE_URL=http://localhost:4331 node scripts/check-cold-arrivals.mjs` on a production build to hold the main script, full image and pilot scene separately, then compare all 18 compositions across the handoffs. Use `check-titan-first-frame.mjs` for the transition to live rendering. This addresses the empty gradient before the first cover loads. Intermittent black frames during ongoing playback still need a reproduction.

### Fly a measured route through Melas Chasma

In full WebXR VR, ask Stella to “fly through Valles Marineris”. Choose Enter canyon for a suggested crossing or mark two points on the relief and choose Fly this route. Begin at rest facing the second pin. Start flying, hover, look around or ask “how high are we?” and return with Back to the map. Room AR retains the stationary relief and browser handoff.

The flight uses the map’s [Mars Global Surveyor MOLA grid](https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt00n270hb.xml) with interpolated elevations, roughly 463 m per row and longitude spacing at the central latitude. All axes use 1:200 in flight, even if the map has 5× relief. Travel time is compressed. Curvature is approximate and the sky, lighting, rock and dust detail are illustrative. The clearance reading refers to the route centre above the local mesh.

Run `scripts/check-headset.mjs` with `MELAS=1` and the local scripted XR guide. Add `MELAS_TRIP=1` for the browser transfer or `ROOM_GUIDE=1` for AR. Verify comfort, sustained frame pacing and live speech on Quest separately.

### Listen through Perseverance’s microphone

Open `/?observation=perseverance`, or ask Stella to show Singing Canyon. The speaker starts NASA’s filtered audio. Select the wind or speaker in the waveform to compare filtered and original sound at the same instant. Drag across the waveform to repeat a gust. In Quest, look down for the speaker, then use the adjacent button to compare. Try “hear the wind on Mars”, “play the original”, “filter out the rover”, “play the gust” and “stop the recording”. The first gust starts around six seconds. Audio ends on its own or when leaving the panorama.

[The two NASA/JPL-Caltech recordings](https://science.nasa.gov/resource/nasas-perseverance-rover-microphone-captures-sounds-from-mars/) come from the side microphone at Jezero on February 20, 2021. [The enhanced-color panorama](https://www.jpl.nasa.gov/images/pia26835-nasas-perseverance-views-layered-slopes-of-singing-canyon/) is from December 2025 outside the crater. Keep playback mono and at normal speed. The original and filtered WAV downloads (45705 and 45704) each contain 864,864 frames at 48 kHz with identical left and right channels. Both were encoded to 128 kbps mono MP3 without normalization for this educational comparison. The web loads them on demand. Installed Quest saves both for offline use, about 565 KiB together.

Run `node scripts/check-mars-audio.mjs` against a production preview on 4331 to measure the browser mix, retry a failed request, seek, switch tracks and check cleanup. Use `SINGING=1` with the scripted guide and `ROVER=1 SINGING=1` with the headset guide in both room and immersive modes. The offline robot check also plays both files. Confirm headset listening levels, speech overlap and real controller interactions on hardware.

### Two plume heights on Io

Open `/?scene=io-plains` and choose **More → Compare plume heights**, or ask Stella to compare the two plumes. On the web or in full VR, “Show me the plume on Io” during **A lake of lava** in The Dance of the Moons leaves Loki for an imagined vent on the plains. “Show me this step” compares the paths. Next continues to Europa. Ask for Galileo’s photo to inspect the two observations separately.

[Galileo image PIA00703](https://science.nasa.gov/photojournal/active-volcanic-plumes-on-io/) supplies approximate heights for two different eruptions. Gold reaches 75 km like Prometheus and blue reaches 140 km like Pillan. Both simulated grains start together at one vent with an assumed 100 m/s horizontal velocity. Constant local gravity, a flat tangent plane and 60× playback isolate the effect of time aloft. Neither the launch speeds nor the landing sites are spacecraft measurements. The existing blue particle cloud is a separate illustration.

Run `BASE_URL=http://localhost:4331 node scripts/check-plume-paths.mjs` for desktop and reduced-motion touch. Run `PLUME_TRIP=1 node scripts/check-guide.mjs http://localhost:4393` against the scripted Stella server for the optional chapter visit. The Io guide and full VR checks below also exercise the comparison.

### The Moon beside a planet

In [Earth’s sky](https://spaceexplorer.tech/planets/earth?sky=tonight), open Find in sky and select the crescent with a star. Or ask Stella “Show the Moon near a planet” and “How far apart are they?” Restore time in the finder or say “Restore my sky” to recover the previous view.

The browser follows the midpoint for an hour at 600×. A drag releases tracking. Reduced motion and the headset open paused at the middle of the hour. In Quest use More controls. The room window magnifies the field, while the full sky keeps the original compass. Enhanced planet markers and the headset’s enlarged Moon are visual guides. The angular measurement uses the actual modeled directions and apparent lunar diameter.

From the simulated clock the search samples up to 40 days at the selected site. It considers Venus, Jupiter, Saturn and Mars. The first suitable hour has the Moon at least 5% lit at midpoint, separation 2.5–5° then, both bodies at least 12° high and the Sun at least 8° down at the start, middle and end. These are framing choices. The result is a suggested viewing window, with no promise of exact conjunction or clear skies.

A [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) reference case in `moonPair.test.ts` checks apparent directions, angular separation and distance ratio from Greenwich. Run the Sky trip, guide and XR observatory scripts with `MOON_PAIR=1` for playback, return and voice checks.

### Follow two grains past Pan

[Ride alongside Pan](https://spaceexplorer.tech/planets/saturn?pan=1&icePaths=1) or ask Stella “Trace ice near Pan” at Saturn. In Pan’s wakes, choose the path icon. Pause and select Pan to compare both paths at the same instant with just Saturn’s gravity. Select Pan again to restore its pull. Back returns from a Cassini image to the paths, then to the wakes. The same experiment works on the tabletop and in space.

The blue grain turns back relative to Pan while the gold one passes closer and swings toward the inner edge. Both still orbit Saturn in the same direction. These are two illustrative, collisionless Hill integrations with the gap already open. Time is accelerated and the glowing grains enlarged. The comparison switches between two solutions from identical starting conditions. It does not predict a particular observed ringlet or simulate the opening of the gap. See [Cassini’s view](https://science.nasa.gov/resource/revealing-pans-influence/) and [Hedman et al. on the Encke Gap](https://arxiv.org/abs/1211.4762).

### Choosing a destination by conversation

Focus [Mercury](https://spaceexplorer.tech/planets/mercury) and ask Stella “What’s interesting here?” Try “Preview it”, “Something else”, “Preview it”, then “Yes”. The first offer is a double sunrise. The second is the ice study at Prokofiev. An offer leaves the view alone. Asking for a preview focuses a picture in the existing gallery. Accepting it uses the same action as selecting that picture. After a preview, moving to another picture or closing the gallery invalidates the old “yes”.

Each planet has local suggestions filtered by the pictures available in the current mode. Room mode excludes flights that require immersive VR. Run `LOCAL_OFFER=1 node scripts/check-guide.mjs http://localhost:4393` with the scripted Stella server for all eight web orbits. Use `WORLD_PEEK=1 LOCAL_OFFER=1 XR_GUIDE=http://localhost:4393 node scripts/check-headset.mjs http://localhost:4393` for Mercury in simulated VR and add `ROOM_GUIDE=1` for room mode. These tests exercise conversation callbacks, navigation and rendering. Live speech and physical headset checks remain separate.

### Browsing a world with Stella

Ask “Which one is Saturn?”, “What can I see there?”, “Show me the scenes there”, then “Open the second one”. On the web the same ordered list drives the answer and the pictures. In the headset Stella describes the choices available in the current mode. Try “Preview ice on Mercury” in Mercury’s gallery, then “What is that one?” and “Open that one”. Six new silent clips play on deliberate request, with still images for reduced motion or data saving.

The web renderer keeps drawing the orbit until the Mercury and Venus landscapes or Neptune encounter can draw. Run `node scripts/check-study-handoff.mjs http://localhost:4331` to delay their data and sample the center of the browser window without the controls. Run `STUDY_PEEK=1 node scripts/check-guide.mjs http://localhost:4393` against the scripted Stella server. For simulated stereo add `WORLD_PEEK=1 XR_GUIDE=http://localhost:4393` and use `scripts/check-headset.mjs`, optionally with `ROOM_GUIDE=1`. Physical Quest casting and sustained playback remain separate checks.

### Ice on Mercury

[Explore Prokofiev](https://spaceexplorer.tech/planets/mercury?dawn=1&site=prokofiev) from the Mercury gallery or ask Stella “Show me ice on Mercury”. From the double sunrise, the snowflake brings up a tabletop relief. Drag to turn it and pinch or scroll to zoom. Drag the slider to local noon and toggle the blue layer. In the room and in VR, try “show me noon”, “hide the cold traps” and “replay”. The sunrise button restores your equatorial view.

[MESSENGER found evidence of exposed ice](https://science.nasa.gov/photojournal/in-prokofievs-shadow/). Blue marks terrain that our simulation keeps shaded at every sampled angle. The [terrain notes](../public/terrain/README.md) describe the assumptions. The copied link opens the scene at its starting angle.

Test with `node scripts/check-mercury.mjs http://localhost:4331`, the scripted guide with `MERCURY_DAWN=1` and the headset script with `MERCURY_DAWN=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4393`. Repeat with `ROOM_GUIDE=1 HAND=1`. Verify the scale, control placement, and legibility of the shadows on a physical headset.

### Jupiter’s auroral footprints

Open [Io’s footprint](https://spaceexplorer.tech/planets/jupiter?inside=1&footprint=io) or choose Inside Jupiter, reveal the magnetic field and select the moon with the curved arrow. Turn by dragging or moving a held controller. Use the chevrons for Europa and Ganymede. Select Jupiter to reopen the cutaway. Try “Trace Europa’s footprint”, “next moon” and “show the magnetic field” with Stella.

The two arcs follow a centered tilted dipole from the moon to an oblate cloud surface. Only the displayed altitude is compressed. Equatorial circular orbits use catalog period ratios and a chosen starting longitude. Hubble observed the footprints in ultraviolet. Colors, moon sizes and pulse speeds illustrate the connection. This model omits plasma travel delays, fine field structure and detailed auroral morphology. The footprint is separate from the gravitational tide and resonance scenes.

Run `node scripts/check-inside-jupiter.mjs http://localhost:4331` and the scripted Stella and headset checks with `INTERIOR=1`. Check the field icon, switching moons, occlusion, returning to the cutaway and comfort while turning on a physical Quest.

### Find the next meteor shower from your site

Ask Stella “When is the next meteor shower?” for a suggested hour in UTC without moving the sky. Say “Show me the next meteor shower” to preview it. The [IMO 2027 calendar](https://www.imo.net/files/data/calendar/cal2027.pdf) supplies approximate peaks and radiants for five selected showers, the Quadrantids, Lyrids, Eta Aquariids, Perseids and Geminids. The search starts at the actual time even if you have moved the simulation clock. It checks darkness and radiant height at the start, middle and end of each candidate hour, favors times near the peak and accounts for moonlight midway through the hour. No weather or light pollution forecast is included.

If no future hour qualifies, asking for the next shower leaves the sky alone. The shooting star can still open a dated 2026 replay. Ask for a specific year with “Replay the 2026 Perseids” or “Show me the 2027 Perseids”.

#### Trace the Perseids and Geminids

Open [Earth’s sky](https://spaceexplorer.tech/planets/earth?sky=tonight), then choose the shooting star in Find in sky. In the Quest observatory use More controls. Ask Stella “Show me the Perseids” or “Show me the Geminids”, then “Why do they fan out?” and “Stop the meteors”. The return action restores the original sky and clock. In the web finder, save a streak and reopen it paused from the sky album until you reload the tab. The room window centers the radiant. In VR, keep your bearings and turn toward the direction Stella gives.

The [IMO 2026 calendar](https://www.imo.net/files/meteor-shower/cal2026.pdf) gives the Perseid maximum on August 13 at 02–04 UT and Geminid maximum on December 14 at 14 UT. Search half-hour slots within 14 hours of each reference time for a Sun at least 12° down and a radiant at least 12° up. Positions use the mean radiant near maximum. Trails, colors and enhanced frequency are illustrative. The one-hour replay uses a repeating sequence. Sky brightness, local obstructions and weather can affect actual visibility.

Run the guide, sky-trip and OBSERVATORY headset checks with METEORS=1, including ROOM_GUIDE=1 for the window. The sky-trip check compares the camera before and after a replay and exercises reduced motion on touch. Physical Quest voice and casting still need a worn-device check.

### How two moons reveal the inside of Haumea

Open the [cutaway](https://spaceexplorer.tech/?observation=haumea) or [headset view](https://spaceexplorer.tech/ar?observation=haumea). Ask Stella “Any news about Haumea?” while the report is in the live feed. “Show me inside Haumea” also opens the dated illustration independently. Find the core, show the icy mantle, zoom out or return to the story. On the web tap a gold point or pinch and drag.

[NASA’s December 21, 2026 report](https://science.nasa.gov/missions/hubble/nasas-hubble-data-helps-crack-egg-shaped-dwarf-planets-interior/) describes what Hubble measured through the motions of two moons. The [illustration by Ralf Crawford (STScI), NASA, ESA and CSA](https://science.nasa.gov/asset/hubble/haumea-interior-illustration-no-labels/) shows one possible arrangement. The exact composition remains uncertain.

Use HAUMEA=1 with the scripted check-guide and XR_GUIDE check-headset scripts. Repeat with ODYSSEY=1 to check the shared image viewer.

### Follow a blade tip in flight

Ask Stella “Show me the rotors” during Dragonfly’s scouting loop. Follow a blue tip above an amber one, then ask “Why do they spin in opposite directions?” [NASA’s rotor study](https://rotorcraft.arc.nasa.gov/Publications/files/marshall-et-al-2024.pdf#page=2) describes how the pairs balance torque on the lander. The colors, handedness and slow spin are illustrative.

The tracks stay with the vehicle as you pause, pick another point or resume. Say “Hide the rotor tracks” to clear just this guide. To see the motion without a microphone, select **Spin the rotors** beside the parked craft.

### Watch Dragonfly lift off

[Inspect the rotors on Titan](https://spaceexplorer.tech/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1). Choose **Fly Dragonfly** or ask Stella to launch a scouting flight. Watch for the paired rotors turning in opposite directions as sand lifts around the skids. The blade speed, direction and exposure are illustrative. Pause the flight or select a point along its path to inspect the aircraft.

Run `SCOUT=1 TOUCH=1 SCOUT_PATH=1 node scripts/check-titan-sound.mjs http://localhost:4331` to check that the rotor exposure holds during pause and scrubbing and moves again on resume.

### See the resonance from three angles in VR and room mode

Ask Stella “Show me the orbital resonance of Jupiter’s moons” or open [a counted conjunction](https://spaceexplorer.tech/ar?scene=resonance&pull=europa-ganymede&pace=0.5&lap=16&viewpoint=1,0,0,1,1,16,0,0,0). The initial model placement opens the tracks to 58° relative to the viewer, leaving space for Ganymede. This is a presentation angle. The illustrative orbits still share Jupiter’s equator.

“Show the orbits from above”, “show the orbits edge on” and “tilt the orbits” rotate the model at its anchor. The clock keeps its current state. Lean around the model to change perspective. Grabbing interrupts the turn. Reduced motion applies the final pose immediately.

Run `XR_GUIDE=http://localhost:4393 ORBIT_COUNT=1 ORBIT_ANGLE=1 node scripts/check-headset.mjs` on the scripted guide server and repeat with `ROOM_GUIDE=1`. Compare both eyes’ openings, projected track bounds, model position and orbital phase. Confirm physical comfort, controller reach and readability in a worn Quest.

### Return to the same alignment after comparing gravity

In the immersive resonance model, select a gold conjunction mark in a counted lap, then ask “Show them on opposite sides.” Say “Go back to that alignment” or use the curved arrow in the gravity controls. The three moons retrace their motion. The held phase, lap count and pace return together. Reduced motion jumps directly back. Choosing a different pair, manually scrubbing or resuming ends the detour.

Try [the first Io and Europa conjunction](https://spaceexplorer.tech/?scene=resonance&pull=io-europa&lap=8&viewpoint=1,0,0,1,1,8,0,1,0). The immersive model illustrates resonance with exaggerated orbits and estimates force from angles and mean orbital radii. The dated web Orrery uses ephemeris distances.

Run `BASE_URL=http://localhost:4331 node scripts/check-alignments.mjs` for mouse and touch. Against the scripted development guide run `ORBIT_COUNT=1 node scripts/check-guide.mjs http://localhost:4393` and `XR_GUIDE=http://localhost:4393 ORBIT_COUNT=1 node scripts/check-headset.mjs`. Repeat the headset check with `ROOM_GUIDE=1` for simulated mixed reality.

### Compare a pair’s pull at two real dates

In Jupiter’s web Orrery clock, select an alignment and reopen the clock. The diagrams at the ends of the graph jump between the preceding opposition and that same alignment. The dashed curve compares the mutual gravitational force of the selected pair to the force at opposition. The baseline is 1× at opposition. Both positions use the moons’ calculated longitudes around Jupiter and the force ratio uses their full three-dimensional separation squared, with the larger distance in the numerator. Neither position guarantees a distance extremum.

Ask Stella “Why does this alignment matter?”, “Show them on opposite sides” and “Go back to that alignment”. The force ratio quantifies the tug. It cannot predict the tidal deformation or heating. [NASA explains how orbital resonance sustains tidal flexing](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/). The immersive model uses staged orbits, and its gravity readings use mean orbital radii.

The rendering and scripted guide checks below also exercise both clock stops, angular separation and restoration of the original time.

### See the third moon at Jupiter’s alignments

In the web Orrery, focus Jupiter and open the clock. Choose either pair or ask Stella “Show me the next Io and Europa alignment.” Watch the violet spoke, then ask “Show me the next one.” Ganymede alternates between leading and trailing Europa by roughly a quarter turn. “Show me the other pair” brings Europa and Ganymede together with Io across Jupiter. “Where is the third moon?” reads the current simulation time. “Restore my time” returns to the original clock.

The [Laplace relation](https://web.physics.ucsb.edu/~mhlee/laplace.html) explains the pattern. Compute each angle from Jupiter-centred positions projected onto its equator. The display enlarges moons and compresses distances. The separate staged resonance scene remains available in immersive mode.

Run `BASE_URL=http://localhost:4331 node scripts/check-jovian-meetings.mjs` for rendered desktop and reduced-motion phone checks. Use `JUPITER_MEET=1 node scripts/check-guide.mjs http://localhost:4393` against the scripted development agent for the conversation and clock transitions.

### Find the photographer at Tranquility Base

From the Moon’s scene gallery open [Apollo 11](https://spaceexplorer.tech/planets/earth/moons/moon?observation=apollo11). Tap Buzz Aldrin’s visor or ask Stella “Where is Neil Armstrong?” Pan to the gold footpad, then say “full photo”. On [Quest](https://spaceexplorer.tech/ar?observation=apollo11) point at the visor or use the lens. This is a photograph at the landing site, separate from the Tycho terrain model. [NASA identifies the reflection](https://starchild.gsfc.nasa.gov/docs/StarChild/space_level2/aldrin.html). The app scales the full scan of AS11-40-5903 to 3584 pixels wide, loading it on demand.

Use `node scripts/check-apollo.mjs` and `XR_BOOT=1 APOLLO=1 node scripts/check-headset.mjs http://localhost:4331` on a production preview. Set APOLLO=1 in check-guide.mjs and check-headset.mjs with XR_GUIDE pointing to the scripted dev server for voice checks. Add ROOM_GUIDE=1 for simulated mixed reality.

### Fly over the outer Galilean moons

Open [Ganymede](https://spaceexplorer.tech/?scene=ganymede-grooves) or [Callisto](https://spaceexplorer.tech/?scene=callisto-basin). Look across the belts of narrow ridges on Ganymede, then follow the bright clusters along the darker hollows on Callisto. More → About this scene links to Galileo’s [grooves in Nippur Sulcus](https://science.nasa.gov/photojournal/grooves-and-craters-on-ganymede/) and [icy hills](https://science.nasa.gov/photojournal/callisto-close-up-with-jagged-hills/). Both sites are imagined with exaggerated relief. Stella receives the same distinction in flight and in the headset.

Run `node scripts/check-titan-first-frame.mjs` against the production preview for desktop and portrait arrivals. Use `XR_LESSON=vr XR_FLIGHT_LINK=ganymede-grooves` and `XR_FLIGHT_LINK=callisto-basin` with `scripts/check-headset.mjs` for simulated VR. Check on a worn headset for fine detail stability while leaning and flying, with and without casting.

### See Earth’s shadow from the ground

Open Earth’s Local sky. Choose the pink and blue arcs in Find in sky or ask Stella “Show me the Belt of Venus”. The evening view pauses opposite sunset. Play at 2 min/s to see the shadow climb into the pink band. Ask “What is that pink band?” or “Show me the Belt of Venus at dawn” for the reverse view. On Quest, ask from the Earth observatory. The room window frames the arch. In VR the compass stays fixed and Stella can give a turn from the initial heading. “Show the sky now” resets the headset clock.

[NASA APOD’s twilight view](https://apod.nasa.gov/apod/ap191011.html) illustrates the shadow and backscattered light. The app uses the selected observer and simulated Sun, searching the next 24 hours for an apparent solar altitude of −3°. That threshold selects a demonstration time. Visibility, color, width, reflection and height of the band are artistic. It fades with twilight and toward the solar side. The local terrain reads a narrow strip of the existing day and Black Marble maps in their decoded orientation. No site-specific map request is sent.

Run `BASE_URL=http://localhost:4331 node scripts/check-twilight.mjs` and `scripts/check-sky-coast.mjs` on a production preview. The first checks the colors above, inside and below the arch, then watches the shadow climb with mouse and touch. Use TWILIGHT=1 with check-guide.mjs and with OBSERVATORY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 in check-headset.mjs on the scripted guide server. Add ROOM_GUIDE=1 for mixed reality. Both headset checks use simulated tracking and guide transport.

### Follow the tides from Europa to Ganymede

[Start on Europa’s tide model](https://spaceexplorer.tech/?scene=europa-flex) or ask Stella “Show me Europa’s tides” in VR or room mode. Ask “What should I see next?” and say “Yes” for Ganymede. Repeat for the three moons together. Watch the outlines and count the moving dots. The model exaggerates the changing shape so you can see the rhythm.

“Show me another scene” moves straight from Europa’s tide model to Ganymede’s in all three modes. Both models count as discoveries when asking for somewhere new. The regular route and suggestions are separate. A suggestion waits for your answer.

Run `TIDAL_SUGGEST=1 node scripts/check-guide.mjs http://localhost:4393` against the scripted Stella server. For stereo, run `UNSEEN=1 XR_GUIDE=http://localhost:4393 node scripts/check-headset.mjs` with and without `ROOM_GUIDE=1`.

### Show me something I haven’t seen before

[Start at the dunes](https://spaceexplorer.tech/?scene=titan), ask Stella “Show me Kraken Mare”, then “Take me somewhere new”. The next stop is Europa because you already saw the dunes. You can also press V and type each request. “Surprise me” and “Show me another scene” still follow the regular route.

Only the current page remembers which discovery scenes were active. Cancelling a request before arrival leaves the destination available. Each mode has its own route. Room mode stays in the room. When all stops on a route have been visited, the camera stays put and Stella can offer a repeat. Reloading clears this memory.

Run UNSEEN=1 with check-guide.mjs or check-headset.mjs on the scripted Stella server. For the headset set XR_GUIDE to that server and add ROOM_GUIDE=1 to test the floating model. DISCOVER=1 with check-guide.mjs exercises the full screen route and the duplicate navigation guard at the last stop.

### Standing in the Shadow · guided journey

Choose the copper Moon in Explore scenes or say “Start Standing in the Shadow”. [Earth](https://spaceexplorer.tech/?scene=eclipse&journey=standing-in-shadow), [space](https://spaceexplorer.tech/?scene=eclipse&journey=standing-in-shadow&stop=shadow-space) and [Tycho](https://spaceexplorer.tech/?scene=eclipse&journey=standing-in-shadow&stop=shadow-tycho) open paused at 06:58 UTC. Choose Next or Previous to compare perspectives at the current time. Resume journey returns from a detour. Use the chapter dots for notes, a clean chapter link, and optional narration when a local English voice is available. Stella takes over when a live conversation begins.

Select the experiment or say “Show me this step”. Each demonstration starts on request, advances one simulated minute per second, then stops. Earth shows 05:08–06:58, space shows 05:38–06:58, and Tycho shows 07:29–09:25. The three playbacks take 5 minutes 6 seconds in total at normal rendering speed. Compare the end of totality across the Moon with the later return of direct sunlight to the crater. Pausing the guide leaves the clock alone. Use the playback controls to pause time. In a room, choose Enter Tycho to visit the crater. Receiving a chapter link or asking Stella to advance leaves the room visible until the visitor takes that step.

Verify with scripts/check-shadow-journey.mjs on a production preview. FULL=1 runs the timed sequence. SHADOW_JOURNEY=1 exercises scripted Stella in check-guide.mjs and check-headset.mjs, using XR_GUIDE=http://localhost:4324 for the latter and ROOM_GUIDE=1 XR_SPACE=1 for room entry. Headset checks use emulated tracking. Verify real headset comfort and voice with a wearer.

### Three perspectives on the web

Start [in space](https://spaceexplorer.tech/?scene=eclipse&shadow=space), [looking at the Moon from Earth](https://spaceexplorer.tech/?scene=eclipse&shadow=earth) or [at Tycho](https://spaceexplorer.tech/?scene=eclipse). On the lunar replay controls the cone icon opens the side view. Drag across the axis to rotate. Select Earth for a north-up geocentric view. Select the Moon to return to your Tycho lens. Pause or drag the time slider to compare one instant. Copy a paused view with the link icon. Try “Show me this eclipse from space”, “Show me the Moon from Earth” and “Back to Tycho”.

The same views work for a locally visible total eclipse found in Sky via Watch from Tycho. “Back to Earth” returns to the original site there. Those personal replays have no sharing control. A site on the Moon can see the Sun covered before the whole Moon enters totality. The clock uses simultaneous geometric positions, without light-time correction. The diagram shortens the distance along the shadow axis. Earth, Moon and the umbral and penumbral cross sections at the Moon retain relative sizes. The white line indicates the local direction of travel. Colors, stars and shadow guides are illustrative. Earth lights use NASA Black Marble and the lunar map uses LRO imagery.

The March 14, 2025 replay spans 03:50–10:10 UTC. The contact test compares the same Earth shadow as Sky to [NASA’s published times](https://science.nasa.gov/solar-system/moon/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/). Run check-shadow-view.mjs, check-eclipse.mjs, TYCHO=1 check-sky-eclipse.mjs and SKY_ECLIPSE=1 check-guide.mjs. The copper Moon in the gallery is a capture of this simulation.

### Standing in the Shadow · Quest

Open [the spatial model](https://spaceexplorer.tech/ar?scene=eclipse&shadow=space) or ask Stella “Show me a lunar eclipse”. Select the Moon to see it from Earth. Select it again to return. Drag to rotate the path, spread both hands to enlarge the model. Ask for totality to pause at 06:58 UTC. Shared web model links keep their replay instant and angle. A Tycho link starts with the model so the visitor chooses whether to descend.

In VR choose Look from Tycho and look up. Resume to watch the Sun emerge. The Sun, Earth and their separation are magnified together eightfold. This is a stationary overlook using 128 m Tycho elevation samples. Surface detail, the atmospheric rim and exposure are illustrative. Terrain lighting uses the actual solar direction and local solar coverage, without terrain cast shadows. Back returns to the model at the same time.

Run XR_LUNAR=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs against a Vite dev server with VITE_ELEVENLABS_AGENT_ID=local-scripted-session. Repeat with ROOM_GUIDE=1 XR_SPACE=1. Stereo emulation covers Stella requests, viewpoint continuity and room boundaries. The eclipse check delays Earth, cloud, night-light and Moon images until totality. It reads the compiled shader bindings and samples both worlds in each eye before and after the downloads, with the eclipse paused. Set SHOTS=1 to save the space and Earth views. Physical Quest comfort, frame timing, casting and live speech still need a headset pass.

### Listen with the notes closed

Start [Outer Worlds](https://spaceexplorer.tech/?scene=kraken&journey=outer-worlds). Select the chapter dots or Journey notes in the headset and choose the speaker. The notes close. Narration uses the device’s installed English voice and follows each stop you choose. When a demonstration reveals a new observation, the reader speaks it. The current dot becomes a speaker on screen. In XR the journey icon lights up. Reopen the notes to stop narration. No call or microphone is needed. Without a local English voice, notes remain available.

The reader waits on detours and pauses. Returning to the stop restarts its line. Starting Stella, hiding the app, changing journeys or leaving the headset session clears the opt-in. A shared link opens silently. Test the controls with scripts/check-journey-voice.mjs. Set NATIVE=1 on a machine with an installed English voice to verify actual utterance events. JOURNEY_VOICE=1 in check-guide tests the handoff to scripted Stella. Add JOURNEY_VOICE=1 to the OUTER_SILENT headset check to test all five chapters with a simulated local voice. Check voice availability, audibility, pronunciation and comfort on each target device.

### Ganymede’s polar light

[Open the March 2015 report](https://spaceexplorer.tech/?story=ganymede-aurora) or say “Open the Ganymede story”, then “Show me the aurora model”. In Ganymede orbit open the photo icon or say “Show me what Hubble saw”. Zoom or select a detail, then “Back to Ganymede” and “Back to the story”. The plate preserves the comparison. The existing Jupiter map is still available by name.

The [NASA composite](https://science.nasa.gov/asset/hubble/ganymede-aurorae-stis/) assigns blue to Hubble STIS ultraviolet observations over Galileo visible imagery. The 1400 × 1400 JPEG is NASA’s original rendition of STScI-01EVVCDK1ZRFDPD3VJEMPMMD93. Credit NASA, ESA, J. Saur (University of Cologne), NASA/JPL/Galileo Project. The plate is static. Neither an ocean nor its magnetic response is directly imaged. Keep the dated story separate from current news.

The desktop and touch aurora check starts at the report and holds the image request open to check that orbit stays visible until the composite decodes. Run `AURORA=1 node scripts/check-guide.mjs http://localhost:4324` with the scripted guide to exercise voice and story return. The stereo checks below also open the image, zoom and return to the comparison.

[Compare the aurora with a no-ocean model](https://spaceexplorer.tech/planets/jupiter/moons/ganymede?scene=orbit&compare=aurora). Ask Stella “Show me Ganymede’s auroras”, then “What if there were no ocean?” and “Hide the gold trace”. The wave icon under More toggles the experiment. The comparison multiplies both swings by three for legibility. The blue belts represent roughly 2° of total movement and the dashed gold model about 6°, following [NASA’s summary](https://science.nasa.gov/missions/hubble/nasas-hubble-observations-suggest-underground-ocean-on-jupiters-largest-moon/) of [Saur et al.](https://doi.org/10.1002/2014JA020778). Their ratio is illustrative. The data give indirect evidence of a conducting ocean. Reduced motion starts with the traces separated. Switching the comparison keeps the camera and clock.

Run `BASE_URL=http://localhost:4326 node scripts/check-aurora-playback.mjs` in Chrome against the production build. It samples the globe after the final render pass for 780 frames with and without the gold comparison. Thin, nearly edge-on ribbons could cause single-frame blackouts that screenshots missed. Centroid interpolation and a bounded glow calculation keep the edges stable with multisampling and bloom enabled.

The aurora screenshot test also exercises touch and desktop controls, checks for gold on each hemisphere and verifies that it disappears on restore. Use `AURORA=1 node scripts/check-guide.mjs http://localhost:4324` with scripted Stella for arrival, follow-up and browser Back. The headset checks exercise the comparison by speech and controller in both modes.

[Orbit Ganymede](https://spaceexplorer.tech/planets/jupiter/moons/ganymede?scene=orbit), drag around a pole or ask Stella why the ribbons sway. In AR or VR ask Stella to take you to Ganymede. [Hubble’s ultraviolet observations](https://science.nasa.gov/missions/hubble/nasas-hubble-observations-suggest-underground-ocean-on-jupiters-largest-moon/) support a hidden conducting ocean. The visible colors, shape, height and animation are illustrative. Leave the dated Orrery, terrain and resonance comparisons clear. No new controls.

Run `BASE_URL=http://localhost:4326 node scripts/check-aurora.mjs` for reduced-motion desktop and touch screenshot comparisons and motion resumption. On the scripted development server run `XR_AURORA=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1` for voice context and the transition to resonance. Both simulated modes passed. Physical Quest comfort and live speech remain to verify.

### Can all three moons line up?

[Europa across Jupiter](https://spaceexplorer.tech/?scene=resonance&alignment=opposite-sides) · [Io across Jupiter](https://spaceexplorer.tech/?scene=resonance&alignment=europa-ganymede)

In the resonance overview ask Stella “Show me all three moons in a line”, “Can all three line up on the same side?” and “Show me Io on the other side”. The pale dashed line marks a line through Jupiter. Solid gold joins neighboring moons on the same side. The guide fades as they separate and stays out of cinema, gravity comparisons and close-ups.

The [Laplace resonance](https://www.aanda.org/articles/aa/pdf/2021/11/aa41311-21.pdf) prevents a triple conjunction. The shared illustration fixes the resonant angle at 180° and exaggerates eccentricity, sizes and tides. The exact stops illustrate the pattern, not predicted dates.

Run `BASE_URL=http://localhost:4326 node scripts/check-alignments.mjs` for mouse and touch. Set `ORBIT_COUNT=1 SPLIT_LINE=1` on the scripted guide and headset checks, including room mode.

### Turn the tracks in Compare tides

[Try a quarter turn](https://spaceexplorer.tech/?scene=tide-lineup&viewpoint=1,0,0,1,1,16,1,0,0,16) with the circular comparison paused halfway through a count. On the violet track around Ganymede, drag the left dot down to the bottom. Keep holding. Io has covered one orbit in gold, Europa half in blue and Ganymede a quarter in violet. Reverse to erase the arcs. The small dots below the moons count completed orbits since the count began. A full arc means at least one turn during this gesture.

Grab anywhere on a track to turn time. A tap on the track seeks the nearest available occurrence of that orbital angle. Tapping the globe follows it. Dragging sideways on the globe or background on the web still moves time. In VR and mixed reality aim at the track and turn with the trigger or a pinch. Ask Stella “How do I turn the tracks?” Cinema hides the tracks and disables their hit areas.

[Compare the changing shapes](https://spaceexplorer.tech/?scene=tide-lineup) on illustrated oval orbits. The clock solves for orbital time at the new longitude. The angles no longer advance uniformly. The [4:2:1 resonance](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/) sets the rhythm in this simplified model. The moons fill equal frames and their deformation is magnified independently.

Run `BASE_URL=http://localhost:4331 node scripts/check-tide-dials.mjs` on a production build. For simulated stereo, use `LINEUP=1 TIDE_DIAL=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with the scripted guide server. Add ROOM_GUIDE=1 DIAL_HAND=1 for a room pinch.

### Export the tidal music with the picture

[Open the camera at Jupiter](https://spaceexplorer.tech/?scene=resonance&viewpoint=1,0,0,1,1,2.4231,1,1,0&compose=photo). Choose the aspect ratio, then video. Select the up arrow for the 30-second Europa ascent and the speaker for a synthesized stereo score. Render and play the result before downloading. The ascent begins in silence. As the orbit lines appear the notes emerge, with each note following its moon. The saved MP4 contains a credit and the interactive replay address in its comment.

The speaker is optional and starts off. It appears in the web composer on browsers with AAC encoding and offline audio support for the Jupiter resonance scenes, the comparison portraits and the Europa ascent. The frame clock schedules the synthesized tones independently of elapsed render time. The final fade leaves room for AAC padding. No system audio, microphone, Stella conversation or headset recording is included.

Run `BASE_URL=http://localhost:4390 TIDE_MUSIC=1 RISE=1 CLIP_SECONDS=30 node scripts/check-clip.mjs` for both orientations. Without RISE use `SCENE=resonance` or `SCENE=lineup` to check stereo direction in the decoded AAC. Use `NO_AAC=1 SCENE=resonance` without TIDE_MUSIC for a browser missing its audio encoder.

### Follow Io, Europa and Ganymede in stereo

[Open orbital resonance](https://spaceexplorer.tech/?scene=resonance). Choose the speaker under More or ask Stella “Let me hear the moons”. Follow Io’s high tone across Jupiter, then listen for the slower motion of Europa and Ganymede. In Compare tides the notes move to the portraits. On a narrow screen the stacked portraits are centered. In a headset, turn your head or walk around the model. Stereo follows the direction of each moon relative to your ears. The illustration uses no distance attenuation, vertical localization or front/back cues. The volume swells encode each moon’s exaggerated flex. Space itself is silent.

Run `BASE_URL=http://localhost:4389 node scripts/check-tide-stereo.mjs` against a production preview. Set SHOTS to an existing directory for a stereo movie and projected centers with left and right spectra. The check samples 32.5 seconds of playback, excluding centers within 13% of the half-width from the middle to allow for audio smoothing. The headset sound check below measures Europa’s 294 Hz tone in both channels through simulated turns of ±0.6 radians and a return to center.

### Hear the rhythm of Jupiter’s moons

In [Compare tides](https://spaceexplorer.tech/?scene=tide-lineup), open More and select the speaker for soft, louder or off. Close the controls and watch one Ganymede lap. Listen for four swells in the high note (Io), two in the middle (Europa) and one in the low note (Ganymede). Choose circular orbits to hear a steady chord while the dots keep moving. These are composed tones. Each follows its own exaggerated stretch scale, so compare timing only. Ask Stella “What do the notes mean?” or “Stop the music.”

Run `BASE_URL=http://localhost:4326 node scripts/check-tide-sound.mjs` against a production build to compare browser audio to portrait scales and exercise touch with reduced motion. For simulated stereo use `LINEUP=1 TIDE_SOUND=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with the scripted guide server. Add `ROOM_GUIDE=1` for the room.

### Turn Jupiter’s moons by hand

Open [Inside Io](https://spaceexplorer.tech/?scene=io-flex&section=io) or [the headset cutaway](https://spaceexplorer.tech/ar?scene=io-flex&section=io). On the small orbit map drag the violet moon through one turn. Count four passes by amber Io and two by cyan Europa. Try just a quarter turn on circular paths. The three tracks brighten by one, half and one quarter of an orbit. A fully lit path means one orbit or more. Reverse the gesture to undo the sweep. Releasing clears the arcs and preserves play or pause. A counted lap stays within its endpoints.

In room or space, point and squeeze or pinch a dot. A short selection follows a neighbor. Hold still for half a second to compare its tide, then drag to change the orbital phase. Aim just outside Jupiter to keep longitude well defined. The model exaggerates eccentricity, sizes and flexing. Only the illustration clock changes.

Run check-io-guide.mjs on the build both normally and with HOLD_SOURCE=1. The IO_SECTION headset check below measures quarter turns on the tilted map, checks arc cleanup and verifies a reciprocal tide selection. Repeat with HAND=1. Physical controller and hand comfort still need a wearer.

### A storm in Saturn’s hexagon

From Saturn’s scene choices select Hexagon, or ask “Show me Saturn’s hexagon”. Direct links open the [screen](https://spaceexplorer.tech/planets/saturn?observation=hexagon) or [headset](https://spaceexplorer.tech/ar?observation=hexagon) sequence. Tap to pause, drag horizontally to select a frame. Use the lens or “Show me the pale storm” for a fixed threefold crop. Watch the pale oval move against the lower edge. “Zoom out” restores the full field. “First frame”, “last frame”, “replay” and “back” work with Stella.

[Cassini PIA17652](https://science.nasa.gov/photojournal/in-full-view-saturns-streaming-hexagon/) is a false-color projection rotating with Saturn. NASA/JPL-Caltech/SSI/Hampton University combined 128 images from 10 Dec 2012 into eight mosaics over ten hours. Each of the original 1024-pixel [GIF](https://science.nasa.gov/wp-content/uploads/2023/09/PIA17652.gif) frames plays for half a second in the silent MP4. No interpolated observations. NASA estimates the bright vortex at about 3,500 km across. The playback control selects observations, with no assumption that their capture times were evenly spaced. The sequence loads on request and needs a connection on first use.

Run scripts/check-hexagon.mjs on the production build and scripts/check-roman-clip.mjs for the shared controls. CORONAGRAPH=1 in check-guide and check-headset exercises Stella’s scripted commands and the transition to Roman. Physical controller and hand tests remain open.

### The scale of Titan’s pebbles

Open the [Huygens photograph](https://spaceexplorer.tech/?observation=huygens) or [headset view](https://spaceexplorer.tech/ar?observation=huygens). From the Titan dunes, ask Stella “Show me the Huygens photo”. Choose the three shapes or ask “Compare the pebbles”. Drag each model independently. On the web, focus the models and use the arrow keys, Shift with arrows for the smaller one and Home to reset both.

[NASA’s PIA07232 caption](https://science.nasa.gov/resource/first-color-view-of-titans-surface-2/) gives widths of roughly 15 and 4 cm at about 85 cm from the probe. The headset models use those widths in tracking meters. The web display fits both to one scale. Each ruler shows the initial width. The shapes, textures, hidden faces and spacing are illustrative. The 2005 Huygens site is separate from Dragonfly’s planned region.

Run `SHOTS=1 node scripts/check-pebbles.mjs` against the built preview at port 4326. Run `TITAN_READINGS=1` with the scripted web and headset guides to check the dune handoff, measurements and return. Check physical reach and legibility with a wearer.

### Stella’s opening invitation

Start a conversation from the solar system overview. Stella offers three choices aloud. “Familiar” turns Earth to the night side. “Beautiful” opens the illustrated Kraken Mare coast, through a window in mixed reality. “A little terrifying” visits the volcanic plains of Io or opens Juno’s historical infrared measurements on the floating Io globe in mixed reality. No answer is required. The visitor chooses when to enter full immersion.

“What are my options?” names the destinations. Short and ordinal answers apply to the opening exchange for up to a minute. Explicit requests like “Show me something beautiful” also work later from the overview. Existing planet and scene requests remain available.

Run `WELCOME=1 node scripts/check-guide.mjs` and `XR_GUIDE=http://localhost:4324 WELCOME=Beautiful node scripts/check-headset.mjs` on the scripted development server. Repeat with `Familiar`, `Terrifying` and `ROOM_GUIDE=1` for room mode. These exercise scene selection with simulated transcripts and microphone transport.

### Touch time on Jupiter’s moon trails

Open [the resonance overview](https://spaceexplorer.tech/?scene=resonance&alignment=opposite-sides) or [the headset comparison](https://spaceexplorer.tech/ar?scene=resonance&lap=16&viewpoint=1,0,0,1,1,16,0,0,0). Point at a bright arc and look for three white highlights. Each is the position of a different moon at the same earlier instant. Tap or squeeze to go there. Paused stays paused and playback keeps moving. In a counted lap, points before the start are unavailable. Dragging the moon itself still scrubs the clock.

Ask Stella “What are those bright trails?” or “Go back half a trail”. This is a staged 4:2:1 illustration with exaggerated eccentricity. A trail spans one eighth of Ganymede’s period. The dotted orbit counters and gold conjunction marks are separate. Verify desktop and touch with `node scripts/check-sweep.mjs` and the scripted voice path with `SWEEP=1 ORBIT_COUNT=1 node scripts/check-guide.mjs`.

### Sunsets from an Earth pin

Tap a site on Earth and choose the horizon icon beside Tonight, or ask Stella “Show me a year of sunsets from here” with the pin selected. In the headset, point and select on the focused Earth and choose the sunset icon. Back returns to Earth. The original California story remains available separately.

Astronomy Engine calculates sunset directions on the 21st of each month from December of the preceding year through December of the selected year (web simulation year, headset current UTC year). Each date begins at local mean solar midnight. The model assumes a [level horizon and standard refraction](https://aa.usno.navy.mil/faq/RST_defs). The illustrated coast is shared across sites. The screen and room panel widen the angular range for higher latitudes. The immersive sphere keeps actual horizontal angles relative to west. Missing sunsets have no selectable marker. Polar light and interpolated transitions are illustrative.

Use `SITE_SUNSETS=1 BASE_URL=http://localhost:4326 node scripts/check-earth-site.mjs` with optional `LOCATE=1`. Exercise Stella locally with `SITE_SUNSETS=1 EARTH_SITE=1 node scripts/check-guide.mjs`.

### A year of sunsets

In the panorama, choose the two Suns or ask “Compare June and December”. Both dates share one illustrated horizon. The angle measures the change in sunset bearing between June 21 and December 21 of the same year, not the exact instants of the solstices. Tap either Sun to visit that month or play to resume the year. At Earth sites with polar day or night on either date, the comparison is unavailable and Stella can explain the missing sunset.

Open `/?story=sunsets`, `/?observation=sunsets` or `/ar?observation=sunsets`. Ask Stella “Show me a year of sunsets”, “Show me June”, “Why does it move?” and “Show me December”. Drag across the water, choose a point on the horizon or use the slider. The room view uses a curved panorama. Full VR surrounds the observer. West in the simulation is the initial look direction.

The [NASA December 20, 2026 feature](https://science.nasa.gov/image-article/apod-2026-december-20-solstice-a-year-of-california-sunsets/) describes photographs taken over a year in Santa Monica. The model uses its own dates, the 21st of each month from December 2024 through December 2025. Astronomy Engine computes each sunset for 34.01° N, 118.495° W and a level horizon. Playback interpolates the azimuth between samples. The Sun is enlarged. The sky, sea, headlands and journal cover are rendered illustrations. The original photography stays at its source.

`node scripts/check-sunsets.mjs http://localhost:4326` measures the disc in the rendered frames. Set `SUNSET_FRAMES` to save a 25 fps sequence. Run `SUNSETS=1 node scripts/check-guide.mjs` to check Stella’s interaction and `SUNSETS=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4326` for simulated headset speech. Use `SUNSETS=live` with the headset script while the report is in the current feed.

### Share a flight with a headset

Use `/?scene=io-plains`, `ganymede-grooves`, `callisto-basin` or `europa`. The headset browser accepts the same scene on `/ar`. A named flight opens at the launch site. A saved viewpoint preserves its own coordinates and heading.

In VR, look around before choosing Start flying. In the room, the moon turns to face you with a gold site marker. Choose Go to space, then Visit marked site. After flying, Back to my room moves the marker to the new location. Returning there starts in hover with the same clock state.

With the production preview running, test the room handoff with `XR_FLIGHT_LINK=io-plains XR_LESSON=ar XR_HANDOFF=1 node scripts/check-headset.mjs http://localhost:4326`. Use `XR_LESSON=vr` without `XR_HANDOFF` to test direct entry, flight and return to the web.

### Arriving at a planet

Plain planet links and common social referral links open close enough to recognize the globe. The camera eases in to the same orbit view as before. Reduced motion skips the approach. Selecting a body from inside the app keeps the in-scene flight. Directed shots, tours and saved viewpoints use their own framing.

In a crowded Orrery, a label that would disappear can use a finer search for a clear connector. Test the 390 × 844 layout at 2026-12-17 08:00 UTC with `scripts/check-framing.mjs`. Use `scripts/check-planet-arrivals.mjs` for direct and referred links with full maps delayed, and `scripts/check-earth-light.mjs` for city lights, shadow and reflection alignment after turning the globe. Set `BASE_URL` to the built preview.

### Planet globes on a slow connection

All eight planet globes can use [small previews](assets/public-domain-maps.md#planet-previews-during-slow-loads) while their 2048-pixel maps load. Try [Earth](https://spaceexplorer.tech/planets/earth) or [Mars](https://spaceexplorer.tech/planets/mars) and zoom in immediately. The Hubble layer loads independently. The preview does not mark the full map ready.

Run `BASE_URL=http://localhost:4489 node scripts/check-planet-previews.mjs` to hold each planet map while zooming, then verify its full texture on the GPU. Run `BASE_URL=http://localhost:4489 node scripts/check-titan-first-frame.mjs` for delayed and missing maps. For simulated stereo use `HOLD_JUPITER=1 XR_FLIGHT_LINK=io-plains XR_LESSON=vr node scripts/check-headset.mjs http://localhost:4489` and repeat with `XR_FLIGHT_LINK=europa`.

### Io from the volcanic plains

Open [Io’s volcanic plains](https://spaceexplorer.tech/?scene=io-plains) or ask “Show me the plume on Io” on the web or in full VR. Look left of Jupiter at launch. Hover, ask “How high is that plume?” or “What powers that eruption?”, then “Show me Io flex”. Return to your spot or ask for Io’s measured hot spots.

Watch the lower edge of the view about five seconds into the flight. Dark patches of cooling crust separate the brighter seams. These are shaded details fixed to the illustrated terrain. They do not alter flight clearance or identify measured lava flows.

On Io, choose the plume icon in More or ask “Show me Galileo’s photo of the plume”. Zoom to Prometheus and switch to Pillan using the arrow. Stella also understands “Show me the shadow”, “Show me Pillan”, “Show the full image” and “Back to Io”. The [original Galileo composite](assets/io-observations.md) is loaded on demand. The web flight holds during inspection. The headset returns in hover.

The vent is fixed to the illustrated terrain and unrelated to the historical Juno markers. [Galileo at Prometheus](https://science.nasa.gov/image-article/apod-2002-june-22-io-the-prometheus-plume/) inspired the roughly 72 km height. [New Horizons at Tvashtar](https://science.nasa.gov/photojournal/tvashtar-in-motion/) inspired the visible strands. These are two different eruptions. The illustration groups grains into 160 streams and projects the direction of motion separately for each eye. The grains follow simple parabolas under constant local gravity at 60× speed. Ask Stella “Why does it look like a fountain?” or “How long does a grain stay up?” Color, density and the vent itself are imagined. Gas dynamics and the fallout deposit are omitted.

In a regular surface visit to the Moon, Io, Europa, Ganymede or Callisto, pull up to close orbit. The gold ring marks where you left the ground, including flight since landing. Tap it to go back. The ring also follows the stretching surface when leaving for the same moon’s tidal view. Rotate the moon if the point is on the far side, use ↓ or ask Stella “Take me back to my spot”. Cinema, site selection, the cutaway and the infrared map hide the marker. Special eclipse and transit scenes keep their own controls. Test with `BASE_URL=http://localhost:4421 node scripts/check-moon-return.mjs --all`.

When leaving Io, Europa or Ganymede to see that moon flex, the model starts at its current longitude projected into Jupiter’s equatorial plane. The other two moons move to their illustrated 4:2:1 phases. On return the ordinary orbits pick up the moons’ latest directions. The scripted web check samples the Io–Jupiter direction throughout a moving round trip, then repeats with time paused. In simulated VR run `XR_GUIDE=http://localhost:4396 IO_DESCENT=1 node scripts/check-headset.mjs http://localhost:4396` to verify the return to Loki Patera.

`scripts/check-io-plains.mjs` samples the rendered canopy in hover and on pause alongside the moving terrain checks. Run the scripted guide with `IO_CAUSE=1` and the headset harness with `CYCLE_SITE=europa MOON_LIFT=direct LIFT_WORLD=Io` for the question, ascent and return.

### Lunar globe detail

Compare the Moon with Io, rotate the pair and focus on the Moon. Craters should catch the light across the terminator in the comparison and close globe views. [LRO imagery and derived slopes](assets/public-domain-maps.md#lunar-globe) replace the streaked polar texture. The poles remain softer than the equator. Blocking the optional slopes request should leave an intact color globe. The separate Tycho landing retains its own terrain.

The first showcase should let someone stand beside Dragonfly, skim Kraken Mare, travel among Saturn’s ice particles and discover why Jupiter’s moons flex, all in one visit. Begin with an invitation. Wait for a deliberate action before hiding the room or starting motion. Every stop needs a way back.

## Choosing a first scene

From the web overview, hover over the compass or hold it and slide onto a picture. Pause there for a silent preview, release on the picture to visit or slide away to cancel. The five shortcuts are Earth at night, Kraken Mare, Io’s plains, Dragonfly and the tidal comparison. A click on the compass opens all twenty scenes and four journeys.

In the Quest overview, select the folded map or ask Stella “Show me those choices”. Six pictures appear above the tabletop on request. The upper row follows Stella’s spoken invitation with Earth at night, Kraken Mare and Io. The lower row has the rings, Io’s interior and Dragonfly. Point for a short preview, ask “Preview Saturn’s rings” or “What is the third one?”, then select a picture or say “Open that one”. Dismiss with the cross or “Go back”. The installed room caches the stills for both modes. Clips load on demand when online and motion is enabled.

In the room, Kraken Mare and the ring ice open windows. A separate selection enters the scene. Dragonfly opens a miniature. In VR the two Titan visits start stationary and the ring visit flies in unless motion is reduced. Inside Io opens the tidal lesson in both modes. On the web the scene gallery also includes the [ring approach](https://spaceexplorer.tech/planets/saturn?rings=1) and [Io cutaway](https://spaceexplorer.tech/?scene=io-flex&section=io).

Run the scripted XR guide with XR_START=1 through 6, with and without ROOM_GUIDE=1. Use GALLERY=1 for the web guide. Run scripts/check-scenes.mjs and scripts/check-scene-previews.mjs against the production preview. Check unaided discovery, preview size and gaze comfort with a wearer.

## Point and ask

With Stella connected, hover over a planet or its label in the overview, or point a hand or controller at one world. Ask “What’s that?” A steady point of at least 300 ms leaves a 1.5 second window for a late transcript. These timings need wearer feedback. The gold orbit stays briefly after the pointer moves away. Try “How long is its year?” and “Take me there.” In a planet’s moon chart, repeat with a moon. In Jupiter’s chart, identify Ganymede, ask “Tell me about it” and then “Show me that rhythm.” The question alone never changes the camera.

Point to two planets with separate controllers and ask “Which one is bigger?” Or identify Jupiter first, then point to Saturn and ask the same question. Both orbits light up. Stella compares catalog diameters, since the scene enlarges small worlds. Say “Take me to the smaller one” to focus Saturn. “Take me there” should prompt for a choice. The same comparison works between moons on one chart. A single identification question with two different targets still asks for clarification.

Run `ORBIT_GUIDE=1 node scripts/check-guide.mjs http://localhost:4324` and `XR_GUIDE=http://localhost:4324 ORBIT_GUIDE=1 node scripts/check-headset.mjs http://localhost:4324` against the scripted guide. Repeat XR with `ROOM_GUIDE=1`. These use rendered targets and a scripted transcript. Test real speech latency and two-handed aiming while wearing the Quest. Touch taps still focus directly.

### Comparing diameters

Compare [Saturn and Uranus](https://spaceexplorer.tech/?diameters=saturn,uranus). Drag a globe or its rings vertically, or ask Stella to “show the rings edge-on” and then “show Saturn’s rings face-on”. Check that globe widths stay fixed, the far arc disappears behind the globe and the near arc passes over it. In Quest lean to see the ring plane from a second viewpoint. The ring openings are chosen for illustration and do not represent a dated observation or axial tilts. Check the grip sensitivity with a wearer.

Ask “Show them to scale” after a comparison, or “Show Earth and Jupiter side by side.” The browser uses orthographic portraits to preserve relative widths. The room and VR use two spheres with centers placed in the same plane 90 cm ahead. Drag either globe horizontally to turn it independently. Select one with a click, tap, pinch or trigger to focus it in orbit. Keyboard users can tab to a globe and press Enter. Keep the globe under the pointer and ask “What’s that?” for identification. To dismiss both portraits without traveling, tap empty space on screen, press Escape, choose the arrow in Quest or say “Back to orbits.”

Open [Earth and Jupiter](https://spaceexplorer.tech/?diameters=earth,jupiter), [Earth and the Moon](https://spaceexplorer.tech/?diameters=earth,moon) or [Europa and Ganymede in XR](https://spaceexplorer.tech/ar?diameters=europa,ganymede). The two IDs give left and right order. The spherical shapes, lighting, spin and gap are illustrative. Extremely small bodies may be smaller than a pixel. Use the regular orbit chart for enhanced visibility.

Run the scripted checks above and `node scripts/check-diameters.mjs http://localhost:4326` against a production preview for animated cold texture loading on desktop and touch. For controller selection add `PAIR_FOCUS=1` to the XR guide check and repeat with `ROOM_GUIDE=1 HAND=1` to exercise a pinch. Test wearer comfort and wrist sensitivity on Quest.

### Light travel time

[Earth to the Moon](https://spaceexplorer.tech/?diameters=earth,moon&spacing=orbit) and [Jupiter to Europa](https://spaceexplorer.tech/?diameters=jupiter,europa&spacing=orbit) start with the close comparison and pull back. Ask “Show me how far apart Earth and the Moon really are” or use the arrows for a planet with its moon. “Bring them together” reverses the pullback. Reduced motion skips the transition and pulse. The reference distances come from the catalog, independent of the Orrery clock. The other moons of Pluto besides Charon are excluded because barycentric distances would mislead.

Run the diameter and stereo checks above. A 30 fps browser recording gave four one-way Earth–Moon crossings between 1.28 and 1.31 s. The room test checks that the anchor stays fixed. Check whether the faint divisions and tiny moon markers read clearly with the headset worn.

## Flying through Titan’s haze

From [Kraken Mare](https://spaceexplorer.tech/?scene=kraken) or [Dragonfly](https://spaceexplorer.tech/?scene=titan), press ↑ to climb into orbit and ↓ to return. The amber atmosphere and blue rim are an artist’s impression. The flight camera keeps visible light as you move. For the separate infrared comparison, open [Titan’s detail view](https://spaceexplorer.tech/planets/saturn/moons/titan) and zoom in.

Run `BASE_URL=http://localhost:4331 node scripts/check-titan-first-frame.mjs` against a production preview to sample the browser compositor across launch, ascent, return and the guided journey. Check the spectral comparison with `node scripts/check-titan-haze.mjs http://localhost:4331` and `BANDS=1 node scripts/check-headset.mjs http://localhost:4331`. The latter simulates stereo views. The browser captures showed coastline silhouettes over the globe during the fade, now handled by a single sky pass through dense mist. Intermittent black frames during sustained headset use and casting still need a device trace.

## Web graphics recovery

If the browser loses its main WebGL context, keep the scene mounted, stop automatic drawing and detach the effects until the context returns. The main canvas shows a recovery indicator over a still at the two Titan sites or a dark gradient elsewhere. The still represents the site and can differ from the last camera pose. After eight seconds, a visitor can choose to reload. Restoring the context automatically resumes rendering on the same canvas.

Run `BASE_URL=http://localhost:4331 node scripts/check-graphics-recovery.mjs` against a production preview. This forces WebGL loss during two stretches of the same Kraken flight, in the Saturn view and on a reduced-motion portrait Titan landing. It checks for missing compositor frames during the flight, verifies subsequent motion and checks for an unwanted camera jump on the stationary landing. A forced interruption reproduced a persistent blank page in the old effects layer. The cause of unprompted transient flashes and any separate Quest compositor issues is still open.

## Headset graphics interruptions

Opening a headset menu cancels a pending selection or model drag. Releasing a trigger or pinch after returning leaves the model in place. Select again to fly. Kraken Mare holds at a hover until you choose flight again. Verify focus loss while pointing at Saturn with both controllers and hands on a worn headset.

The room canvas stops advancing the scene while its graphics context is lost. When the runtime restores it in the same session, look around from a hover and choose flight again to move. The app cancels held gestures and uses the same travel hold used for headset menus. Context loss and restoration are recorded in the local installed launch log. The runtime owns what the wearer sees while the renderer cannot draw. Losing the session itself still follows the normal exit path.

Run `XR_BOOT=1 XR_RECOVER=1 SHOTS=1 node scripts/check-headset.mjs http://localhost:4331` on a production preview. Add `HAND=1` to repeat the Saturn controller check with a pinch. The test interrupts a held selection, verifies unchanged scale on release and focuses Saturn with a fresh gesture. It checks both eye horizons for the first 180 rendered Kraken Mare frames after graphics restoration, flight restart, a second hover on menu entry and Titan infrared in room mode. The emulator skips its own buffer clear during loss so XR callbacks keep arriving. Confirm recovery, controller tracking and casting on the physical headset separately. A forced loss is not evidence of the cause of brief flashes.

## Titan underfoot

In VR, stand beside Dragonfly, look down and lean over the gravel. Small stones now have soft contact shadows. Larger cobbles also block some light from the low Sun. These are artistic approximations in the first few metres. They use the existing stereo terrain, with no additional render pass. Remote slopes and the shore use their previous lighting.

Run `STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_ONLY=1 SHOTS=1 node scripts/check-headset.mjs http://localhost:4331` against a production preview. The underfoot check compares the lit ground to a shader with stone shadows disabled, then moves the terrain grid across a snap boundary while keeping both eyes fixed. Check frame pacing, small-stone shimmer and heat on Quest during a longer walk and flight.

## Browser arrivals on Titan

Start linking the visible site's shaders together on the first frame of haze. The shore and dune groups share the sky and bed. The browser still draws the same meshes, with the same diagnostics. Headsets keep their separate frame-by-frame preparation.

Run `BEFORE_URL=http://localhost:4331 BASE_URL=http://localhost:4384 RUNS=6 node scripts/check-titan-programs.mjs` with production previews of main and the candidate. The order alternates. On Chrome with Metal the median longest animation callback fell from 67.9 to 49.2 ms for Kraken Mare and 62.7 to 50.8 ms for the dunes. Both builds linked nine programs at the shore and eleven at the dunes. Timing varies by hardware. The test checks batching rather than enforcing a time limit.

The reported black flash is still unconfirmed. A separate Chrome compositor check on main found the center illuminated in 845 Kraken Mare samples through automatic quality reduction (2040 to 1360 drawing pixels wide). Retest the specific device, scene and action when known. Callback duration alone cannot identify a blank frame.

### Titan terrain construction

TitanGridGeometry builds position and triangle buffers directly for the web and headset. The terrain and water shaders derive normals and texture coordinates in world space. Keep indices unique per mesh for view-dependent culling. Tests compare every position component and index to Three’s unit plane across all five resolutions.

Run `BASE_URL=http://localhost:4426 FRAMES=/tmp/kraken-flight node scripts/check-kraken.mjs` on a production preview to capture web playback. Use `TITAN_ONLY=1 STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_TURNS=1 node scripts/check-headset.mjs http://localhost:4426` for stereo visibility, turns and sustained horizon sampling.

## Quest arrival performance

On the USB Quest 3, a repeat Titan landing spent 142 ms rendering its first frame. Synchronous shader log reads took 10–15 ms each. The first visit once stalled for 1.83 s. The trace explains the repeat hitch, and the longer outlier still needs cold-start testing. Production XR skips diagnostic reads. The session prepares the dune, stone, sky and Dragonfly programs one per frame alongside the Kraken programs. No hidden terrain pass or delay before landing.

The scripted stereo Dragonfly check below verifies all six programs are reused. For release checks, compare first landing and a return from the model in the installed app. Check missed frames during preparation too, especially while casting.

## Baseline and evidence

The initial audit used main at `1dca800`. The web and installed Quest entries share scene code. Keep the existing renderer while gathering device measurements. The Quest shell starts in room AR. Go to space changes the available views within that same session.

| Area | Available today | What is still missing |
| --- | --- | --- |
| Titan | Dunes, Dragonfly walkaround and scouting flight, Cassini observations, illustrated shores, methane showers, flight, local measurements | Mission sequences, extended device performance and listening tests |
| Saturn | Measured band radii, orbital framing, illumination, shadow explanations, a flight to the Encke Gap, local ice, descent, Pan’s wakes and an ice moon disruption experiment | Gap formation and collisions within the ring sheet |
| Jupiter | Volumetric cloud flight on screen and in VR, measured storm winds, moon landscapes, alignment, transit, eclipse, tidal portraits, real-size comparison, mutual gravity, Outer Worlds stops | Quest frame pacing, tactile experiments |
| Earth and sky | Observer, date and time, ephemerides, terrain pilots and sky navigation | Geographic streaming, closer terrain and a continuous return through the atmosphere |
| Navigation and Stella | Focus, deliberate landings, previous views, scene commands and dated news, a visitor-paced cross-platform journey. A wearer confirmed aiming and conversation | Verify post-switch landings while wearing the headset. Improve pointing references, interruptibility and recovery |
| Editorial and sharing | Scene links, credits, flight paths, telescope photos and recorded tour infrastructure | Reusable journey editor, deterministic exports, authorized offline narration, saved discoveries and shared sessions |

See [headset and screen checks](immersive-pilot.md) and [Stella contracts](voice/stella-scene-tools.md). A running XR session, an emulated pose and a wearer’s assessment are separate evidence.

## Delivery order

1. **Presence.** Add optional directional wind and shore wash to Titan on screen and in the headset. Keep factual imagery distinct from the imagined surface. Check the sound against the same terrain, clock, viewer and controls as the image. Continue with orbital to surface transitions, weather, head-tracked effects and comfort.
2. **Wonder.** Build Saturn’s approach around a named band and its real radius. Let a visitor descend deliberately to an illustrative local particle field and return to the same orbital framing. Keep ring shadows and plane consistent across both scales. Then tackle room portals, object handling, planetary interiors, true scale, disruption and restoration of hypothetical experiments.
3. **Guidance.** Connect Titan, Saturn and Jupiter with shared scene steps. Await renderer readiness, preserve time and support interruption, detours, restoration, a nonvoice route and a quiet cinema view. Build the opening minute around the Sun and an optional invitation. Expand into The Ocean Worlds, The Dance of the Moons, The Life and Death of Rings, Standing in the Shadow, The Long Way Home, The Human Footprint, A Pale Blue Dot and The Impossible Worlds. Target five to twelve minutes per journey.
4. **Breadth.** Complete Earth to Sky, Mercury’s illuminated rims, Venus descent, Mars rover to canyon, giant weather, Uranus seasons, Neptune and Triton. Deepen the Moon, Io, Europa, Ganymede and Callisto, then Enceladus, minor worlds and the journey to stellar and galactic scales. Use measured data where available and identify reconstructions, illustrative scale and experiments.
5. **Return and sharing.** Connect tonight’s sky and current sourced discoveries with an optional journal and private favorites. Add reproducible camera exports for portrait, landscape and square, spectator views, shared room and remote exploration, and classroom hosts. Test independent head tracking, accessibility, permissions and privacy.
6. **Commercial readiness.** Measure frame times, dropped frames, memory, thermal behavior, startup and streaming on target hardware. Test long sessions, cold and offline launch, missing assets, voice outages, seated use and reduced motion. Audit family privacy, accessibility, licensing, store requirements, operating costs and willingness to pay. Pricing is a hypothesis. Store submission, billing and external commitments need explicit approval.

## Starting in a headset

For an ordinary room or space launch, orient the tabletop once with Saturn on the near left. The Sun rests 33 cm below eye level. The viewing angle stays fixed in the room as the planets move. The orbit guides appear from the inner planets out over the first two seconds. The reveal ends immediately on a grab, a flight or reduced motion. Home restores the initial placement while the planets keep moving. Shared destinations and the flat preview keep their existing frames.

At one second in an emulated level headset, the old Saturn center was about 2.12 m away. The new arrangement measured about 0.88 m. Check a full minute and verify each eye. Use `ARRIVAL_TARGET=saturn ROOM_GUIDE=1 XR_SPACE=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` for a controller visit and return. Try Earth with `HAND=1` and Jupiter in VR without ROOM_GUIDE or XR_SPACE. Check that a wearer can distinguish the close worlds from the controls, seated and standing.

### Headset map uploads

The room decodes the eleven 2K tabletop JPEGs with createImageBitmap and stages one available texture per visible XR frame while awaiting placement. It never waits for downloads. Late maps still upload on demand. The canvas and original image fallbacks preserve orientation, and texture cache eviction removes pending uploads and releases owned bitmaps.

Run `TRIALS=3 BASE_URL=http://localhost:4326 node scripts/check-room-maps.mjs` against a production preview. It compares stereo pixels at fixed pose and logs 2K uploads between stereo draws. Set ROOM_SHOT to save the final bitmap-path capture. In three paired local runs the peak dropped from eleven uploads per frame to one. Longest intervals on the original image fallback fell from 234–260 ms to 101–103 ms. On the bitmap path they stayed around 90 ms. Check device pacing separately.

Use `ROOM_TITAN=1 BASE_URL=http://localhost:4326 node scripts/check-room-maps.mjs` to include a linked Titan arrival. A Quest 3 trace showed eight consecutive HTML image uploads for Saturn’s moons taking 250 ms during a single 277 ms frame. The room now decodes both 1K and 2K moon JPEGs asynchronously with the same single vertical flip. Set ROOM_PREVIEW=1 to hold back the full maps for moons with lower resolution previews and compare the preview pixels. The fixed test pose only sees some moons, so the check compares both eyes and verifies the upload path for every visible body.

For the Milky Way and Hubble Jupiter maps the room uses asynchronous bitmap decode directly from the source files. A Quest 3 probe with the same renderer and warmed image data measured 34 ms and 124 ms respectively for synchronous HTML uploads, versus 1 ms and 6 ms after asynchronous decode. These are individual API calls. Loading, decoding and first scene setup still take time.

Run `XR_MAPS=1 XR_GUIDE=http://localhost:4324 XR_JOURNEY=1 XR_SPACE=1 ROOM_GUIDE=1 OUTER_LINK='/planets/jupiter?scene=europa&journey=outer-worlds' node scripts/check-headset.mjs` with the local scripted guide. The test delays the 4K Milky Way until the renderer binds the 2K overview. It checks that the renderer actually switches to the sharper image, then compares every RGB channel of both the 4K sky and Jupiter against the original loader. Avoid timing the readback run.

## Titan sound verification

Open `/?scene=kraken`, click or tap empty space, choose More, then cycle the speaker through soft, louder and off. On Quest, use Go to space and visit Kraken Mare. Look down for the speaker. Ask Stella “Are these sounds real?” or “Mute Titan sounds”. The sounds are procedural illustrations. No recording or location permission is needed for the sound layer. The microphone is separate.

- Run `node scripts/check-titan-sound.mjs http://127.0.0.1:4324` against a local site for live stereo output, pause, resume, mute and departure.
- Run `XR_SOUND=1 XR_SPACE=1 ROOM_GUIDE=1 XR_GUIDE=http://127.0.0.1:4324 node scripts/check-headset.mjs` with the scripted guide for room entry, turning, voice clarification, mute, travel and return.
- Hardware follow-up includes perceived direction, comfort, wind balance under Stella and listening fatigue. Continue ring work independently of wearer availability.

## Saturn ring visit

[Compare the bounces](https://spaceexplorer.tech/planets/saturn?rings=1&collision=1&bounce=elastic). At the ring plane choose the two circles with arrows or ask Stella “Compare the bounces”. Two seconds after impact, the scene holds so you can compare the solid pieces with blue outlines showing a perfectly elastic rebound. Choose Play to continue. Replay runs the comparison again. Hide the outlines with the same icon or say “Hide the comparison”. The [microgravity experiments](https://arxiv.org/abs/0908.3424) measured a range of rebounds for small ice spheres. The solid pair uses their mean coefficient as an illustration. The blue paths are hypothetical. Test framing and icon discovery on a worn headset.

[Watch two pieces meet in Saturn’s rings](https://spaceexplorer.tech/planets/saturn?rings=1&collision=1). Ask Stella “Pause at contact” or “Replay the collision”. Under reduced motion the link opens held at impact. The two pieces have chipped, indexed surfaces that touch at the same point as the model. All the ice shares a filtered, rotating frost texture. The roughness, color and translucency are illustrative. The Info panel describes the lab comparison and which parts are staged.

Focus Saturn in Explore and open the scene picker. In a headset, enter space and focus Saturn. Choose **Visit the ring ice** or ask Stella to “show me the ring ice”. Start ten meters above the plane. Descend, rise, pause or resume independently. Drag to look around and use wheel or pinch to change height on screens. In XR look around naturally and use the dock. Back returns to Saturn.

Direct entry from the orbital model uses a cut. The Outer Worlds route from Kraken Mare reveals the ice through a widening circle. The descent is continuous unless reduced motion is enabled. The location uses the [PDS ring table](https://pds-rings.seti.org/saturn/saturn_rings_table.html). Saturn retains its equatorial angular diameter. The planet and distant horizon are compressed for rendering. Spin, lighting, texture and the arrangement of ice are illustrative. The linearized Kepler shear uses [JPL mass data](https://ssd.jpl.nasa.gov/planets/phys_par.html) with drift accelerated 20×. Only the foreground pair models a collision. The surrounding field omits mutual impacts, self-gravity and Pan encounters. The layer has a separate clock. See [NASA’s Cassini FAQ](https://science.nasa.gov/mission/cassini/faq/).

Saturn’s belts in the Encke Gap, ring rain and ice moon experiment use the bundled Solar System Scope map with enhanced contrast and illustrative lighting. A slow or unavailable image leaves illustrated belts at Encke. Stella’s scene context updates when the detailed map arrives. Run `BASE_URL=http://localhost:4326 node scripts/check-saturn-clouds.mjs` to delay the image through first draw and verify all three rendered materials acquire the map. The stereo ring ice check also inspects the texture after drawing.

Run `node scripts/check-ring-ice.mjs http://127.0.0.1:4324` against a local server. With a dev server using the scripted Stella ID, run `XR_GUIDE=http://127.0.0.1:4324 XR_RING_ICE=1 node scripts/check-headset.mjs` with and without `ROOM_GUIDE=1`. Check real headset comfort, thermal performance and live speech separately.

## A Pale Blue Dot

[Start with Voyager 1’s photograph](https://spaceexplorer.tech/planets/earth?pale=1). The journey retraces the Jupiter and Saturn encounters, then follows the sightline back to Earth. At the Earth–Moon stop, the three circles reveal the actual spacing in Earth diameters. The link icon saves the comparison. On Quest, open the journey at Earth or ask Stella for A Pale Blue Dot.

Choose the journey in Explore scenes or use the link above. The silent overview lasts 61 seconds. On devices with an installed English voice, the speaker holds each of nine views for its reading and then flies to the next. Reduced motion cuts directly between stops. Skip with the arrows or interrupt with Pause, Info, the ruler or a question for Stella. Tap the speaker again to start the current reading over. The final view stays at Earth. [Source, scale and verification notes](../src/features/dot/README.md) distinguish the historical image from the reconstruction. Measure unaided discovery and headset comfort before treating this as a finished guided tour.

## Share a moment

In Voyager 2 at Neptune or A year on Uranus, reveal the controls and use the chain icon to copy a link. The original keeps playing. The recipient starts paused on the same target at the same instant, with the model angles and zoom restored. The lens adapts to the recipient’s screen, and Quest places the scene in their own room. Follow mode settles at its destination if copied during a transition.

- The URL carries only the scene, clock and framing choices. It excludes location, room pose, voice state and tracking tags. Copying requires a deliberate gesture. If clipboard access fails, the field selects the link for manual copying.
- Run `BASE_URL=http://localhost:4326 SHOTS=1 node scripts/check-study-links.mjs` to compare rendered transforms across fresh page loads, including a mobile fallback, a switch to Saturn and a dragged Voyager overview. Also verify opening both links through the installed Quest entry, resuming, and returning to the room.

## Voyager 2 at Neptune

Open [the encounter](https://spaceexplorer.tech/planets/neptune?encounter=1) or ask Stella to “show me Voyager 2 at Neptune”. The 54-second replay follows Neptune and then Triton on 25 August 1989. Tap the disk for the path. Pick a world to track it, or select the probe to resume automatic framing. Scrub or step to a close approach to pause. Stella can answer “how far”, “why does Triton orbit backwards” and questions about the plumes.

- [Trajectory, precision and sources](../src/features/neptune/README.md) include the Horizons generator and independent comparison times. Distances are from centers. The Sun, spacecraft and moon positions share a clock. The apparent size uses an automatic lens on screen. Quest shows an anchored globe with the viewing direction from Voyager, preserving the headset projection. The overview enlarges the moons and the beacon. Color, spin registration and exposure are illustrative.
- Run `BASE_URL=http://localhost:4326 node scripts/check-neptune.mjs` for desktop and touch. Inspect the shader values after actual draws, including the outbound crescent. Use `NEPTUNE_PASS=1` in the scripted Stella and XR journey checks for room, space and return.
- The real headset still needs wearer feedback about angular size, target acquisition and comfort during the change of subjects.

## An imaginary ring system for Earth

[Follow a ringed Earth](https://spaceexplorer.tech/planets/earth?seasons=1&moment=1,earth,ringed-follow,0,0.94,0.65,0.86) or say “Show me Earth with rings”. In A year on Earth, use the ring icon to add or remove the bands without changing time. Ask “Where is the ring shadow?” or open the notes while paused. Advance to an equinox or straighten the axis and watch the shadow narrow. Compare another planet to leave the experiment.

[Earth has no rings](https://science.nasa.gov/earth/facts/). In this illustration, divide each radius in the [Saturn band table](https://pds-rings.seti.org/saturn/saturn_rings_table.html) by Saturn’s equatorial radius, then use those ratios around Earth. The [Cassini Division](https://science.nasa.gov/saturn/facts/) admits a thin stripe of extra light. The planet also shades the rings. Stella traces a parallel solar ray from the middle of the B ring on the sunward meridian to the nearer intersection with a spherical Earth. This is one latitude at local noon. Shadow density, cloud cover and glint are artistic. This model does not predict climate or ring stability.

[Stand beneath the rings](https://spaceexplorer.tech/planets/earth?seasons=1&moment=1,earth,ringed-coast30,0,-0.37,0.31,1) or choose the landing icon after adding rings. Drag to look around, use the two arrows to change latitude or ask Stella “Go to the equator”, “Show me 45 degrees north” or “How high are the rings?” Back restores the orbit camera while the season clock continues. VR uses head tracking and mixed reality opens a window. The five sites span the equator to 60° north. Playback compares local sunsets through a year. The coast and reflections are illustrated, the equatorial line widened. Each sky ray intersects the same equatorial bands used on the globe. Stella gives the geometric elevation of the B ring midpoint above or below the southern horizon, independent of the hills.

Check-seasons samples the rendered surface at that intersection with rings on, off and restored, for both solstices. Run the seasons voice and XR checks and use EARTH_RINGS=1 UPRIGHT=1 with check-study-links.mjs to verify the combined hypothesis across page loads.

## How tilt changes the light

Open a year on [Earth](https://spaceexplorer.tech/planets/earth?seasons=1), [Saturn](https://spaceexplorer.tech/planets/saturn?seasons=1) or [Uranus](https://spaceexplorer.tech/planets/uranus?seasons=1) from that planet’s scenes. Ask Stella to “show me Earth without its tilt” or “show me a year on Saturn”. Tap the amber pole or choose the axis icon to straighten or restore the planet. The blue dashed line keeps the natural pole in sight. The controls fade when idle.

This hypothetical comparison changes only the model’s orientation. The north pole follows the orbit normal projected perpendicular to the instantaneous Sun direction. [Uranus](https://science.nasa.gov/uranus/facts/) keeps its backwards rotation. The rings follow each equator. The geometric subsolar latitude stays at zero. The Sun distance can still vary. The four markers keep their real dates. The dated Orrery and Sky remain independent.

Restore the tilt in place or compare a different planet to leave the experiment. The simulation keeps its current speed and phase. A copied view includes the hypothetical setting and opens paused. The solstice demonstration in The Impossible Worlds restores natural Uranus first.

Run the full-year check below, plus UPRIGHT=1 with check-study-links.mjs for the paused comparison.

## A year on Uranus

Open [the seasons view](https://spaceexplorer.tech/planets/uranus?seasons=1) from Uranus on web or Quest. Drag the model and tap a dot for a solstice or equinox. Tap the planet to follow it. Pull back with the lens control. The amber end of the axis marks geographic north. Ask Stella to “show me northern summer”, “compare Saturn”, “compare Earth” or “resume”. Comparisons preserve the fractional progress through a season. The demonstration plays independently of the Orrery clock.

- Astronomy Engine supplies the heliocentric position and IAU pole in one J2000 frame. The angle between the pole and the direction to the Sun determines subsolar latitude. The retrograde spin axis points opposite geographic north on Uranus. Event times are numerical estimates. See [NASA’s explanation of seasons](https://science.nasa.gov/helio-and-you-seasons-on-earth-mars-and-beyond/).
- Checked 1,035 geometric ICRF samples at 30-day intervals from 1985 to 2070 against [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/app.html) with target 799, center 500@10 and [NAIF pck00011](https://naif.jpl.nasa.gov/pub/naif/generic_kernels/pck/pck00011.tpc). The maximum solar latitude difference was under 0.004°. Five reference values are in the tests.
- Each year plays in about 36 seconds. The size relationship of Sun, planet and orbit, the three animated turns per orbit, ring widths, polar haze and glow are artistic. Earth uses the 2016 Black Marble lights where available. The comparison shows illumination, with no seasonal weather prediction.
- Run `FULL_YEAR=1 node scripts/check-seasons.mjs` with BASE_URL pointing to the preview. With the scripted agent run `SEASONS=1 node scripts/check-guide.mjs` and `SEASONS=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324`. Add `ROOM_GUIDE=1 XR_SPACE=1` for passthrough transitions. Hardware comfort and long sessions need wearer assessment.

## Earth observatory in Quest

Open [tonight’s sky](https://spaceexplorer.tech/planets/earth?sky=tonight) on web or in the installed Quest app. In Quest, focus Earth and tap its surface to pick a site. The window button opens that site's sky. With no mark, Greenwich is the default. The link has no coordinates. The headset does not request geolocation. Stella gets a general site label and a list of angles and times. Those measurements may reveal the approximate observing location.

- A room window previews the sky. Say “Put the stars on my ceiling” for stars over passthrough. Choose **Go to space** for the surrounding sky. Head tracking remains independent of the sky. The sky uses a virtual compass aligned to an initial target. It has no alignment to physical north or scanned ceilings.
- The initial time is now if dark, otherwise the next crossing of −12° solar altitude within a day, paused. Without a crossing, keep the present time. Use “Sky now”, “One hour later”, “Pause”, “Show constellations” or “Find Jupiter”. Select a light or say “Fly to Jupiter”. “Return to my sky” follows the clock. “Restore my launch moment” pauses at departure. The headset’s destination is the Explore model, with illustrative orbital phases. The browser Orrery carries a dated flight. The private album remains browser-only.
- Uses the web star catalog, Milky Way, local horizontal ephemeris and horizon inputs. Planet lights and lunar size are enhanced. The horizon is illustrative. The Moon has oriented texture and phase lighting. Use the web telescope for eclipses and measured apparent diameters.
- Verify with `OBSERVATORY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` using the scripted guide. Add `ROOM_GUIDE=1 XR_SPACE=1` for the installed entry simulation. Tests check rendered Jupiter pixels in each eye, a globe pin, time changes, direct selection, arrival framing and return in one XR and voice session. Hand and controller simulations do not establish physical comfort, sustained performance, passthrough contrast or live speech quality.

### Reflections and shadows over Earth

Focus [Earth](https://spaceexplorer.tech/planets/earth) in the Orrery. Turn the globe toward daylight and advance the clock at one hour per second. Watch for water brightening where the Sun reflects toward you. The same effect appears on ascent, during a stop above Earth and on return. Ask Stella “Why does the ocean shine?” or “Are those cloud shadows real?” [NASA explains sunglint](https://science.nasa.gov/earth/earth-observatory/sunglint-on-the-arabian-sea-90132/). The glint follows the viewing direction and sunlight. Roughness, brightness, weather and the height of the cloud layer are illustrative.

Run `node scripts/build-earth-water.mjs` after rebuilding the Natural Earth land and lake index. The globe loads a roughly 97 KiB global water coverage grid on demand, without site coordinates. Tiny islands and narrow coasts can blend at this scale. Missing data or data saver disables the reflection. The Quest offline installation includes the mask.

Use `BASE_URL=http://localhost:4326 node scripts/check-earth-light.mjs` for pixel comparisons with reflection, cloud shadow and city lighting independently disabled. Check ascent with SKY_LIFT=1 in check-sky-trip.mjs, with and without DAY=1. Run EARTH_LIGHT=1 with check-headset.mjs for stereo Earth and the observatory checks below for the ascent.

### A stop above Earth in Quest and on the web

In the [Earth observatory](https://spaceexplorer.tech/planets/earth?sky=tonight), enter full space and select a light to take off. For a stop along the way, choose a visible target with “Find Jupiter” or Next sky object, then use the climb icon or “Rise above Earth”. Look down. “Mark my launch site” circles the spot below. “Hide the marker” clears it. Resume travels to the chosen body. Return to my sky carries the clock. Restore my launch moment goes back to the sky at departure, paused. Choose a different location by tapping the focused Earth and selecting Sky from this spot. Coordinates stay in this headset session.

The headset shares the browser departure shader, projected on a sphere registered to the local sky. The stellar frame and sunlight use the launch site and time. The atmosphere and cloud cover are illustrative. The enhanced lights use the [NASA Earth Observatory 2016 Black Marble composite](https://science.nasa.gov/earth/earth-observatory/earth-at-night/maps/). Explore positions take over at the destination. The ascent is a change of scale with a fixed viewing orientation, not an orbital trajectory. Reduced motion skips it. Passthrough keeps its existing flight. In full space, Return to my sky reverses the flight from the selected body or any point on the ascent. Look down, say “pause the descent” to hover, mark the launch site and say “resume”. Returning again skips the remaining flight. Reduced motion, restoring the exact launch moment and moving the planet behind the original sightline use a direct return. The descent uses the departure sky frame until the observatory catches up with a running clock at arrival.
On the web, open Find in sky and choose the climb arrow, or select a destination and use the arrow beside its rocket. Drag to look around, pinch or scroll to zoom and use the crosshair to find the launch site. Descend or press Escape to return to the original framing at the current time. The rocket continues into the Orrery without a second ascent. The clock keeps running unless paused. The sky directions remain those of the observer. From the focused Orrery destination, Back animates the atmosphere under the selected light over 2.8 seconds. Back again skips the rest. Browser history navigation and reduced motion use direct transitions. This is an illustrated change of viewpoint.

Run `SKY_LIFT=1 BASE_URL=http://localhost:4326 node scripts/check-sky-trip.mjs` with and without `DAY=1` for the browser journey, and `SKY_LIFT=1 node scripts/check-guide.mjs` with the scripted voice server.

Run the observatory test above with `SKY_ASCENT=1`. It checks the hold, compares marker pixels in each eye and checks the selected globe site, arrival framing, original sky and session. A separate scripted SDK run exposed a backward test clock that made the ordinary flight interpolate from an enormous starting scale. Clamp the travel step and take exact endpoints to preserve focus. A late texture also left the GPU with stale altitude values. Keep the shader's uniform table stable when maps arrive. Verify sustained performance and physical comfort with a wearer.

## Return to a moment in Sky

From Earth, open Local sky and the finder. Save a view or say “Save this sky”. Tap a preview or say “Show my last saved sky”. Recall pauses the clock and restores the site, orientation, lens, selection and label preferences. If compass tracking was on, it stops so a physical turn cannot override the restored view. After flying to Jupiter, the clock arrow in its scene picker restores the launch moment. Back and “Return to my sky” carry the running clock.

- The last twelve observations live in memory. Reload clears them. Deleting a thumbnail removes that album entry. A trip retains a separate departure bookmark. Browser history references opaque numbers. No observation storage, location links or account are required.
- Browser checks cover two sites, a changed Orrery date, real camera quaternion and magnification, thumbnail pixels, removal and reload. Run `node scripts/check-sky-moments.mjs`, `node scripts/check-earth-site.mjs`, `node scripts/check-sky-trip.mjs` and `SKY_MOMENTS=1 node scripts/check-guide.mjs` with the scripted guide.
- This is a browser Sky capability. Test discovery of the two return icons, voice wording and whether visitors want durable saves. In Quest, keep head tracking independent of a saved view and make any transfer of an observing location explicit.

## Through the clouds of Venus

At Venus choose Descent to Venus or [open the probe](https://spaceexplorer.tech/planets/venus?descent=1). Stella understands “Take me down through the clouds of Venus”, “stop at Earth pressure”, “go to 10 kilometers”, “show me the surface” and “show me the greenhouse effect”. The separate free flight remains available.

The probe starts 76 km above an illustrated plain near the reported Venera 13 region and settles at eye height over 48 seconds. Drag to look, scrub to pause, open the gauge for altitude, temperature and pressure, and select the globe for a comparison with Earth’s sea level. At touchdown the landing control becomes a heat demonstration. Red pulses leave the surface and amber pulses show emission in different directions. This is a qualitative illustration of infrared exchange with the atmosphere. Trajectories, brightness and times are symbolic. C keeps captures clean.

The room window and the immersive landscape share a clock. Entering or leaving full immersion pauses vertical motion. Press play to move, or jump directly to the surface. The room view and Mercury telescope share the same render target component.

- Science references include [ESA cloud heights](https://www.esa.int/articles/about-us/directorates/science/venus-express/new-details-on-venusian-clouds-revealed), [NASA atmosphere](https://science.nasa.gov/venus/venus-facts/), [50 km conditions](https://ntrs.nasa.gov/citations/20150006858) and [Venera geology](https://ntrs.nasa.gov/citations/19840015391). The approximate pressure model interpolates in log space. Magellan elevations support artist-created volcanic hills, plates, enlarged droplets and glare. This is independent of any dated entry trajectory.
- Run `node scripts/check-venus.mjs`, then with the local scripted session `VENUS_DROP=1 node scripts/check-guide.mjs` and `VENUS_DROP=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs`. Add `ROOM_GUIDE=1 XR_SPACE=1` for the room. Desktop playback, pause frame equality, simulated hand and controller input, pressure shortcuts and scripted Stella tested. A wearer still needs to check sustained frame pacing and descent comfort.

## Double sunrise on Mercury

Open Mercury’s scenes, say “Show me the double sunrise on Mercury” or follow `/planets/mercury?dawn=1`. Drag the time slider to stop the Sun, then switch the orbit from eccentric to circular while keeping the spin rate and instant. Stella can pause at the first rise, reversal and second rise. A shared clock runs for 32 seconds across 20 Earth days, independent of the Orrery date. Reduced motion starts paused. Use C for cinema mode.

The installed app starts with a telescope in the room. Go to space reveals the sky at natural angular scale. The optional telescope magnifies the same view. Return to the room with the clock intact. [NASA](https://science.nasa.gov/mercury/facts/) describes the reversal. [JPL’s J2000 elements](https://ssd.jpl.nasa.gov/planets/approx_pos.html) drive an idealized equatorial view at 89.3125° E with zero tilt and 3:2 spin. Local craters, the elevated lookout and glare are artistic. Regional relief uses the MESSENGER grid when available. Longitude and solar phase are illustrative, without a dated ephemeris.

- `node scripts/check-mercury.mjs` checks two appearances in the actual pixel column, touch controls and a round trip. Unit tests check both horizon sources and compare the shadow calculation to direct sight lines.
- With the local scripted voice session, run `MERCURY_DAWN=1 node scripts/check-guide.mjs` and `MERCURY_DAWN=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs`. Add `ROOM_GUIDE=1 XR_SPACE=1` for room transitions. Simulated stereo, controller, pinch, linked launch and one scripted SDK conversation passed. Check telescope focus, frame pacing, comfort and speech with a wearer.

## The Ocean Worlds

Select The Ocean Worlds in Explore scenes, say “Start The Ocean Worlds” or open `/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds`. The visitor sets the pace across five stops. Trace the fractures, dive under Enceladus, trigger methane rain at Kraken Mare, look up at Jupiter from Europa and turn off the probe lamp below the ice. The notes and Stella distinguish [Cassini’s silica evidence](https://www.jpl.nasa.gov/news/spacecraft-data-suggest-saturn-moons-ocean-may-harbor-hydrothermal-activity/) and [Galileo’s magnetic measurements](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/) from imagined environments.

- Open either moon’s scenes or say “Dive under Europa’s ice”. On the web add `?ocean=1` to the moon URL. Drag to look, pinch to zoom, use the arrow to change depth and C for a clean view. The lamp and particle motion work independently.
- The room begins with a stationary model. Select Go to space before diving. The headset uses fixed depth stations with free head tracking. Returning to the room clears the dive. Depth, illumination, terrain, clouds of minerals and vents are illustrative. The scene transition skips drilling through the shell.
- Verified locally with the production web build on desktop and emulated touch, rendered pause comparison, scripted Stella, simulated stereo, controller and hand input. Recheck with `node scripts/check-oceans.mjs`, `OCEANS=1 node scripts/check-guide.mjs` and `XR_JOURNEY=1 OCEANS=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` with the local scripted session. Add `ROOM_GUIDE=1 XR_SPACE=1` for the room. Physical comfort, headset frame pacing during transitions and live recognition still need a wearer.

## Enceladus and the E ring

Open Enceladus plumes at Saturn or Enceladus, or share `/planets/saturn/moons/enceladus?plumes=1`. Tap the globe for the south pole, drag to turn, zoom by pinch or wheel and compare two launches. Choose the flyover for a 32-second pass. On the web C hides the controls for recording. The installed app accepts an explicit plume or Jupiter cutaway link in its room launch path. It waits for Go to space before offering flight. Try “Show me the plumes of Enceladus”, “show me the tiger stripes”, “compare the grains” and “fly through the plumes”.

**Science and data.** [Cassini’s findings](https://science.nasa.gov/mission/cassini/science/enceladus/) connect jets to a buried ocean and Saturn’s E ring. The four fractures and selected approximate vent positions use the south polar stereographic [mosaic](https://www.jpl.nasa.gov/images/pia14940-enceladus-polar-maps-december-2011/) and [survey](https://www.jpl.nasa.gov/images/pia17188-surveyors-map-of-enceladus-geyser-basin/). NASA/JPL-Caltech/Space Science Institute. The latter is a guide to the source regions. We used image correlation to fit rotation and scale, then read representative circle centers by eye. The global map is PIA18435. The 2048 px polar texture loads only inside the study.

- [PIA14940.jpg](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia14/pia14940/PIA14940.jpg) SHA-256 `8023f8fa31b3d8b97a982bf1f5fa6887f8d9790b20731bf99b8800a4db2dd53d`. From the 9166 px square, use `ffmpeg -i PIA14940.jpg -vf 'crop=4096:4096,scale=2048:2048:flags=lanczos' -q:v 3 public/textures/cassini/enceladus-south.jpg`.
- [PIA17188.jpg](https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia17/pia17188/PIA17188.jpg) SHA-256 `ff72d7d1d0c4a9dd9b0f6cb52d9fa187c1a72ae94d2e3f7029e6eabf74deced7`. See `src/features/plumes/flight.ts` for coordinates and projection.
- Two-body paths use the moon’s catalog radius and surface gravity. They omit gas drag, rotation and Saturn’s tides. Speeds, paths, plume density, light, terrain relief and the flyover are illustrative. The scene does not track the escaping grain all the way into the E ring. It depicts a typical Saturn direction near the polar horizon, independent of the Orrery date. An under-ice exploration remains open.

**Checks.** Run `FULL_PASS=1 node scripts/check-enceladus.mjs <origin>` for desktop, touch, the motion pause and route clearance. Use `PLUMES=1 node scripts/check-guide.mjs` for scripted web voice. For local XR use `PLUMES=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324`, adding `ROOM_GUIDE=1 XR_SPACE=1` for the room handoff, optionally `PLUME_LINK=1` for a linked launch. Simulated stereo sessions and both web modes passed. Closest measured flyover approach is about 8 km above the reference sphere. Worn headset comfort and sustained frame rate still need measurement.

## Inside Jupiter

Open **Inside Jupiter** at Jupiter in Explore, the Orrery, room mode or VR. Share `/planets/jupiter?inside=1`. Try “Show me inside Jupiter” from the overview, “Show me the magnetic field”, “Show me the fuzzy core” and “Back to Jupiter”. Drag sideways or spread two hands. Select the cross section to inspect a region. The simulation behind it keeps its own time. The cutaway can be paused separately. For web capture press C or choose Cinema mode within the notes. Tap empty sky to return.

The [OPAL cloud map](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/) is historical. [Juno’s findings](https://science.nasa.gov/jupiter/jupiter-facts/) inform the diffuse core. The cross section illustrates materials with soft boundaries and artistic colors. The centered field uses a [9.6° tilt](https://radiojove.gsfc.nasa.gov/education/educationalcd/Posters%26Fliers/FactSheets/JupiterFactSheet.pdf#page=3) with illustrative longitude. It omits observed asymmetry, solar wind and higher-order magnetic structure.

Run `REVISITS=1 node scripts/check-inside-jupiter.mjs <preview-origin>` for desktop, touch and repeated GPU release checks. Local scripted Stella checks use `INTERIOR=1 node scripts/check-guide.mjs` and `INTERIOR=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324`. Add `ROOM_GUIDE=1 XR_SPACE=1` for two-hand input. Both stereo paths passed, including direct selection, field reveal and return. Twelve desktop visits held buffer, texture and framebuffer counts steady after keeping the orbit effects mounted and disposing star attributes with their geometry. Assess comfort and gesture discovery on a worn headset. The next useful comparison is how molecular and metallic hydrogen differ in the other giants.

## The Life and Death of Rings

[Ride with Pan](https://spaceexplorer.tech/planets/saturn?pan=1&stop=ice&journey=outer-worlds) in Outer Worlds. The amber and blue highlights follow model ice inside and outside the Encke Gap. Select Pan to compare the same flow without the moon’s pull. Both models assume an open gap. Notes and Stella follow the gravity switch. Back returns to the ice, Next continues straight to Jupiter. Copy chapter and headset handoffs start at the ice. Reloading the Pan address in the browser opens the comparison.

Use the camera or ask “Show me Cassini’s photograph of Pan”. The lens centers on Pan in the lower of two processings of a single exposure. Back returns to the model with the same play state. [NASA/JPL/Space Science Institute, PIA07528](https://science.nasa.gov/resource/revealing-pans-influence/) · 18 May 2005 · [unmodified JPEG](https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/p/PIA07528.jpg) · SHA-256 a0b745a476adaaf978b026b75e93d693153a3395d7ab5fe96235dcce5893c5ab. Check-pan compares paused frames before and after inspecting the photograph. Check-journey, check-journey-voice and XR_JOURNEY exercise the experiment and onward route.

Open the journey in Explore scenes, ask Stella to “Start the Life and Death of Rings”, or share `/planets/saturn?journey=life-of-rings`. Each stop has a shareable URL and a demonstration. Compare the same ice pile at two distances, trace the breakup, turn off Pan’s gravity, descend into the A ring and follow charged grains back to Saturn. Room visitors choose Go to space before entering the ice. Pause the guide independently of the simulation.

The breakup tests one possible origin. The [ring rain](https://science.nasa.gov/solar-system/planets/saturn/rings-of-saturn/nasa-research-reveals-saturn-is-losing-its-rings-at-worst-case-scenario-rate/) illustration follows a centered dipole to Saturn’s oblate atmosphere. The glow and timing help show direction. It predicts neither particle flux nor a disappearance date.

Run `node scripts/check-rings-journey.mjs <origin>` on desktop and touch emulation. For scripted headset checks use `RINGS=1 XR_JOURNEY=1 XR_GUIDE=<local-origin> node scripts/check-headset.mjs <local-origin>`, optionally with `ROOM_GUIDE=1 XR_SPACE=1` for the room handoff. Both simulated XR routes ran through all five demonstrations in one session. Still to assess in a worn headset are path legibility, hand comfort and conversational pacing.

## Share a journey chapter

Open the dots above a journey and choose the chain icon. Send the copied link to start at that stop with the guide and experiments available. All 21 stops across the four journeys have their own address. This shares the lesson without copying a camera pose or the state of a demonstration. Existing saved views remain separate.

Try [Europa pulling on Io](https://spaceexplorer.tech/planets/jupiter?scene=io-flex&journey=dance-of-moons). Ask Stella “Show me this step” or use the amber icon. In the installed Quest app, shared tabletop chapters open in the room. Windows preview the rings, Kraken Mare and Europa. A [shared ocean dive](https://spaceexplorer.tech/planets/jupiter/moons/europa?ocean=1&stop=europa-ocean&journey=ocean-worlds) focuses the moon until the visitor selects the star to enter. Ending the journey leaves the visitor free to explore.

On the scripted dev server at port 4324, run `node scripts/check-chapter-links.mjs` with and without `TOUCH=1`. For a simulated controller and Stella session, run `XR_GUIDE=http://localhost:4324 XR_JOURNEY=1 ROOM_GUIDE=1 XR_SPACE=1 OUTER_LINK='/planets/jupiter?scene=io-flex&journey=dance-of-moons' CHAPTER_CHECK='The Dance of the Moons 3 of 6' CHAPTER_DEMO='europa tidal field' CHAPTER_BACK='The Dance of the Moons 2 of 6' node scripts/check-headset.mjs`. Add `CHAPTER_ENTER` with the matching entry label for immersive chapters.

## The Dance of the Moons

### Surface and ocean transitions

The explorer prepares a moon’s underwater geometry while visiting Europa or Enceladus. The web dive prepares the four tiles at the usual Europa landing site for the return. Quest retains its existing ice preparation at session start. Terrain arrays transfer from workers and each view owns its GPU buffers. A cold visit or blocked worker builds the same terrain locally.

Run `node scripts/check-europa-transition.mjs http://localhost:4326` against a production preview. Each row records the largest animation callback gap during the first 650 ms after one click. Repeat with `BLOCK=1` to check local generation or `BASELINE=1` against a build without preparation. Use `OCEAN_PREP=1` with the DANCE headset check to verify the rendered ocean uses prepared data. Run `XR_BOOT=1 XR_OFFLINE=1 node scripts/check-headset.mjs http://localhost:4326` to check the cached room and the ice worker offline.

### Guided observations

[Where water meets rock](https://spaceexplorer.tech/planets/jupiter/moons/europa?ocean=1&stop=europa-ocean&journey=dance-of-moons) starts below the ice. The depth arrow or “Show me this step” takes the probe to the rocky floor and back. Pan to aim the lamp. Previous stop returns to the ice surface. The browser compresses the dive into four seconds. Reduced motion and headset visits change depth without simulated acceleration. A shared underwater stop in a room waits for the visitor to enter. The ice, water, lamp and rocks are illustrative. [NASA’s Europa overview](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/) explains the evidence for a salty ocean.

At [A lake of lava](https://spaceexplorer.tech/planets/jupiter?scene=io-heat&journey=dance-of-moons), choose the experiment twice to find Loki Patera and open [NASA’s PIA26525](https://science.nasa.gov/photojournal/the-islands-of-loki-as-viewed-by-voyager-1-and-junos-jiram/). Zoom in and use the arrow or ask Stella “Show me Voyager’s view” and “Show me Juno’s view”. Watch the two islands left of the number 2. The crops use the published grids and preserve the original image resolution. Blue indicates less infrared emission than yellow. The catalog averages and the images are separate observations. Back returns to Io with the selection intact.

[Count a lap at Jupiter](https://spaceexplorer.tech/planets/jupiter?scene=resonance&journey=outer-worlds) in Outer Worlds or The Dance of the Moons. Select the amber orbit or ask Stella “Show me this step”. Notes, optional device narration and Stella follow the simulated count through the halfway mark and the final hold. At the end, the same action revisits the first recorded Io and Europa alignment and reveals their mutual pull. Select replay to start the same lap again. The next chapter uses the same clock for the exaggerated stretching tracks. Each journey waits for the visitor to advance.

Run GUIDED_COUNT=1 BASE_URL=http://localhost:4324 node scripts/check-orbit-count.mjs for both chapters with a scripted device voice. Run DANCE=1 GUIDED_COUNT=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324 for the immersive guide. Repeat with ROOM_GUIDE=1 XR_SPACE=1 for the room.

[Begin at Jupiter](https://spaceexplorer.tech/?scene=resonance&journey=dance-of-moons), select The Dance of the Moons in Explore scenes or ask Stella to “Start the Dance of the Moons”. Each stop waits for the visitor. Copy the address at any of these seven stops to share that chapter. The orbital views share Jupiter’s simulation. The dive is an independent illustration.

- Count one Ganymede orbit, light the stretching tracks, isolate Europa’s tide on Io, find Loki in Juno’s heat map, reverse the tide experiment and explore Europa’s illustrated ice. Choose Next to go beneath it.
- Use the amber action beside the dots, open Journey notes in XR or say “Show me this step”. Reopen notes after a demonstration for a follow-up observation. Outer Worlds also offers methane rain and an in-chapter comparison of Pan’s wakes. Back returns to the ring ice.
- In mixed reality the first five stops work on the room model. Select Go to space before advancing to the ice. Visitors control pace and can leave at any stop.
- Desktop and touch checks live in `scripts/check-dance.mjs` and `scripts/check-journey.mjs`. Run the XR_JOURNEY headset check with DANCE=1 for simulated VR and room entry. Verify unaided discovery, spoken interruptions and comfortable hand use with a wearer before considering this release-tested on Quest.

At [Io](https://spaceexplorer.tech/planets/jupiter?scene=io-flex&journey=dance-of-moons) and [Europa](https://spaceexplorer.tech/planets/jupiter?scene=europa-flex&journey=dance-of-moons), use the journey action to isolate the other moon’s tide. Use it again to bring the moons together on one side of Jupiter, then move them to opposite sides. Selecting the alignment icon during motion finishes the approach. The guide follows the live orbital clock. Run `GUIDED_TIDES=1` with the DANCE headset check.

With [JPL mean orbital radii](https://ssd.jpl.nasa.gov/sats/elem/), the ratio of separations cubed gives roughly 84 for the change in the direct tidal gradient. At equal separation the [ratio of gravitational parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) gives 1.86 for Io’s gradient relative to Europa’s. Neither ratio measures deformation or heating. Arrow lengths use a cube root scale and each direction has its own normalization.

### Inside Io

In [Pulling on Io](https://spaceexplorer.tech/planets/jupiter?scene=io-flex&journey=dance-of-moons), follow the gold action or ask Stella “Show me this step” at each stop in the comparison. After the direct tide reaches its minimum, the action opens the cutaway and holds the next peak in the rate of flexing. Unlink the chain to jump to the idealized round orbit, then reconnect it to restore the oval at the same mean orbital phase. The next action closes the cutaway and brings back Europa’s arrows. The chapter arrow still goes to Loki.

[The other moons help sustain Io’s eccentricity](https://science.nasa.gov/jupiter/jupiter-moons/io/facts/). The guided comparison jumps between two limiting cases. It omits the time needed for the orbit to change. Free exploration retains the gradual control. Gold indicates the modeled change in shape. The next chapter’s infrared markers come from Juno.

Run `SHOTS=1 node scripts/check-dance.mjs http://localhost:4326` for desktop and touch. Use `DANCE=1 GUIDED_TIDES=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with scripted Stella and repeat with ROOM_GUIDE=1 XR_SPACE=1. Check that the glow fades and returns before the teal arrows reappear.

[Open Io’s cutaway](https://spaceexplorer.tech/?scene=io-flex&section=io) or ask Stella “Show me inside Io”. From the tidal view, reveal More and choose Inside Io. Drag a moon along the inset orbit or use a controller or pinch to move the clock. Compare circular orbits and restore eccentric orbits. The gold seams respond to how quickly the shape changes. The circular case keeps the bulge and orbital rhythm. Switching to Juno observations closes the section.

[Juno’s gravity results](https://science.nasa.gov/photojournal/ios-interior-artists-concept/) inform the mostly solid mantle with partial melt. The section faces the viewer. Dimensions, colors and melt patterns are illustrative. The brightness cue uses the squared rate of change of the staged inverse-cube forcing, with limits for display. It does not compute temperatures, predict eruptions or model dissipation. The positions are prescribed and the animation isolates the eccentricity tide.

Check `node scripts/check-io-section.mjs` on the production preview and `IO_SECTION=1 node scripts/check-guide.mjs` with scripted speech. Run `IO_SECTION=1 XR_JOURNEY=1 XR_SPACE=1 ROOM_GUIDE=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` for room and space simulation. A wearer should assess stereo depth, brightness and reach.

## Outer Worlds

While the Saturn chapter is visible, the web and headset scenes prepare Jupiter, the three resonant moons, the sky and the optional Hubble cloud map. The renderer leaves three frames between uploads and yields on slow frames. Visitors can advance immediately. Leaving early can still incur first-use costs. Offline, data saver and reported 2G connections skip this preparation. The browser resolves the pilot code in advance so the regular orbit camera need not appear during the handoff.

Run `node scripts/check-jupiter-arrival.mjs http://localhost:4326` on an idle production preview. It records browser frame intervals, checks spacing and reuse, then compares the uploaded Hubble texture to the original with GPU readback. Use BASELINE=1 only for comparison against a deployment predating preparation. For stereo, add JUPITER_ARRIVAL=1 to the scripted XR_JOURNEY run and repeat with ROOM_GUIDE=1 XR_SPACE=1. These checks do not measure physical headset frame timing.

[Start at Kraken Mare](https://spaceexplorer.tech/?scene=kraken&journey=outer-worlds) or open Explore scenes and select Outer Worlds. Copying the gallery link always shares the start. In the headset, choose the route icon from the room overview or in space. In the room, select the star in the Titan preview to enter. Back closes the preview. In either app say “start the Outer Worlds journey” to Stella. Each stop waits for a choice.

- The five stops connect the sea, free-orbiting ice, Jupiter’s orbital rhythm, tidal heating and the ice on Europa. Sources are linked in the web notes. The banner is an in-app capture of the illustrative ring scene.
- Use the arrows or say “next stop” and “previous stop”. Select the dots on screen or Journey notes in space for the observation. Narrate journey uses an installed English device voice when available outside a conversation. Text stays available without speech support.
- “Pause journey” leaves the simulation alone. “Resume journey” keeps the current view if still at the stop. After a detour it restores the chapter’s scene, without restoring exact camera position. “End journey” leaves you in the last view. The bookmark lasts for the current page or XR session.
- The app handles recognized commands locally and sends contextual cues to Stella. These cues depend on scene state plus two animation frames, with a texture-ready signal for Saturn. They cannot guarantee exact spoken wording, asset completion or voice availability. No automatic flight, paid narration or changes to the hosted agent.

Run `node scripts/check-journey.mjs http://127.0.0.1:4324` for screen and mobile. On a dev server with the scripted Stella ID, use `XR_GUIDE=http://127.0.0.1:4324 XR_JOURNEY=1 node scripts/check-headset.mjs` with and without `ROOM_GUIDE=1`. Test comfort, readability and natural speech on a worn headset.

## Room windows into Titan, Saturn and Europa

In the room overview, select **Window to Kraken Mare**. From Saturn, the same icon opens the ring ice. From Jupiter or Europa it opens Europa’s surface. Ask Stella to “open a window to Europa”, “open a window to Saturn’s rings” or “open a window to Kraken Mare”. Use the chevrons or “next window” and “previous window” to change destinations in place.

The opening is 1.1 m across, 1.22 m ahead. Stay in place and look around. Select the star to enter the displayed world, or Back to close it. A voice request to enter keeps the room visible until the visitor selects the star. Leaving the preview spot closes the window. The normal room return stays available throughout immersion.

Titan clips its own shore shaders. The other two views use a shared mask in room coordinates, after the sky, bodies and terrain and before the controls and controller ray. Each eye projects the same opening. Entering retains the scene instance and its motion. No room scan, physical occlusion, persistent anchors or actual walking are involved. The sea, terrain, ring particle arrangement and some scales are illustrative.

On screens and in headsets, Outer Worlds keeps that coast live briefly as Saturn’s rings open through it. The opening is a storytelling effect. Reduced motion skips expansion. Watch for dropped frames on hardware during the short double render.

With a scripted dev server run `XR_GUIDE=http://127.0.0.1:4324 ROOM_GUIDE=1 XR_SPACE=1 XR_WINDOW=1 node scripts/check-headset.mjs`. The check reads both eye buffers before and after a 24 cm lateral lean, checks turning away, verifies that the original mesh survives entry for each world, and checks close and step-away behavior. Verify tracking, performance and passthrough separately in a worn headset. Run the screen and stereo journey checks above for the crossing and `BASE_URL=http://127.0.0.1:4324 node scripts/check-kraken.mjs` for water stability.

### Dragonfly in Outer Worlds

From [Kraken Mare](https://spaceexplorer.tech/?scene=kraken&journey=outer-worlds), use the amber action or ask Stella to “show me this step” once per discovery. In immersive mode the action is in Journey notes. Start rain, visit the equatorial dunes, follow a sample from the skid and launch a scouting loop. Toggle the trail to see distance above the sand. Next always continues to Saturn. Pause and resume keep the current site. A fresh web visit to the dunes starts with the vehicle parked.

The landing area follows [NASA’s description of Ahmakiq Undae](https://science.nasa.gov/blogs/dragonfly/2026/09/02/nasas-dragonfly-gets-wired-up-while-titan-landing-area-is-named/). The weather, descent, local terrain, glowing sample path and flight are illustrations. The headset observer remains stationary. Check the flow with `node scripts/check-titan-journey.mjs http://localhost:4324` and add `TITAN_JOURNEY=1` to both XR_JOURNEY checks. Physical controller reach, frame pacing and live Stella remain headset checks.

### Cassini radar at Selk

On the [landing map](https://spaceexplorer.tech/?observation=dragonfly), enlarge the inset, select Selk and tap the crater again. On Quest, find Selk Crater and use the radar icon. Ask Stella “Why Selk?”, “Show me Selk on radar”, “Show me the dunes” and “What are those lines?” Return with “Back to the landing map”.

[Figures 7 and 8 of Lorenz et al.](https://doi.org/10.3847/PSJ/abd08f) supply the mosaic and the terrain classification. The [original image](../public/scenes/selk-radar.jpg) is the unmodified JPEG stream from page 6 of the [NASA copy](https://ntrs.nasa.gov/citations/20210011126). Keep the [attribution and license](../public/scenes/selk-credit.txt) with it. The markers frame examples. A tap never sets a landing coordinate.

Run `DRAGONFLY=1 node scripts/check-dunes.mjs http://localhost:4326` on a build. With the local scripted guide, run `RADAR=1 node scripts/check-guide.mjs` and `XR_GUIDE=http://localhost:4324 CASSINI=1 node scripts/check-headset.mjs http://localhost:4324`. Repeat with `ROOM_GUIDE=1` for passthrough emulation. Physical controller comfort and live microphone recognition still need a headset pass.

### Walking around Dragonfly

On the Titan dunes in VR, inspect the vehicle and use either chevron or say “step right” or “step left”. Each step moves to a stationary view 45° around the parked model. Back restores the original ground position. A selected assembly and viewing side survive a handoff to a browser. Highlighting the rotors shows the eight blade paths in VR, on the room model and on screens.

[NASA’s specifications](https://science.nasa.gov/mission/dragonfly/spacecraft-and-instruments/) give a rotor diameter of 1.35 m and vehicle dimensions of 3.85 × 3.85 × 1.75 m. Our [printable model](https://science.nasa.gov/3d-resources/dragonfly/) spans about 4.48 × 3.81 × 1.58 m including protrusions. Its proportions, finish and hub placements are approximate. Preserve the blade and skid geometry instead of stretching it to the bounding box. The paths show swept diameters with separate colors for the upper and lower rotors. The chassis stays still during the rotor inspection.

[Inspect the rotors](https://spaceexplorer.tech/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1). Tap empty sky for controls, then select the rotorcraft icon. On Quest inspect Dragonfly on the room model or beside the vehicle in VR. Ask Stella to “spin the rotors” or “stop the rotors”. Enable the speaker separately for illustrative sound. Leaving inspection ends the demonstration. Shared views retain the selected part and start still and silent.

[NASA’s interview with Elizabeth Turtle](https://www.nasa.gov/podcasts/small-steps-giant-leaps/episode-168-dragonfly-mission-to-titan/) describes the four counter-rotating pairs with three blades per rotor. Speed, handedness, spin-up, mechanical noise and the sound of air passing the blades are illustrative. This is a slow demonstration on the printable model. The slow demonstration uses the parked shadow.

### A sand experiment on Titan

[Stand beside the rotors](https://spaceexplorer.tech/?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1). On the dunes, spin the rotors or ask Stella “Test the sand”. Use the wind icon while the parked vehicle is running, or say “Less rotor wash” and “More rotor wash”. Watch the fine veil settle as the blades slow. Stop the rotors to let the grains settle. The tabletop miniature has no ground.

After the test, tap the same wind icon to compare the original ground with the marks. Try “What made those marks in the sand?”, “Show the original sand” and “Show the sand marks”. The ground darkens at grain launch sites and brightens at landing sites. This is a local shading effect based on the illustrated grain paths. It changes neither terrain height nor vehicle clearance. Airborne haze contributes no deposits. The comparison lasts for the current visit and leaves the camera and clock alone.

The inspection camera now estimates motion blur from consecutive camera positions. Previously the height difference between the standing observer and the camera blurred the ground even at rest. Run `SCOUT=1 SCOUT_PATH=1 node scripts/check-titan-sound.mjs http://localhost:4326` with and without `TOUCH=1` to check zero vertical blur at rest, lighter and darker pixels after settling, restoration, then scouting and landing.

A [Johns Hopkins APL mission concept, page 10](https://www.jhuapl.edu/sites/default/files/2024-09/34-03-Lorenz.pdf#page=10) discusses testing when surface particles start moving by varying the airflow beneath the rotors. This demonstration illustrates the question. The particles, response thresholds, magnification and apparent blade speeds are artistic choices. No test result or confirmed mission sequence is implied.

Use the scouting checks below to compare the rendered ground with and without the wash at both speeds. With the local scripted guide run `PARTS=1 SCOUT=1 node scripts/check-guide.mjs` and `XR_GUIDE=http://localhost:4324 DRAGONFLY=1 SCOUT=1 node scripts/check-headset.mjs`. These exercise the local commands, pause, stereo flight and return.

### Outer Worlds · fly with Dragonfly

Start [Outer Worlds](https://spaceexplorer.tech/?scene=kraken&journey=outer-worlds). Use the gold journey action or ask Stella “Show me this step” to make it rain, land on the dunes, follow a grain, fly Dragonfly and trace the route. During the climb, choose Pause at the highest point to watch the flight continue to the top. Select the same action again before arrival to cancel. “Show me the highest point” still jumps straight there. Selecting another point on the path replaces the planned stop.

At the top of this imagined flight the middle of the skids is 6.24 m above the dunes. Compare the vertical meter ticks with a two-meter-wide circle projected onto the sand. The follow camera eases back to include the circle. Headset and fixed observers stay still. Resume the flight to watch the landing. The next chapter starts at Saturn only on request. Journey narration, when enabled, follows the aircraft clock through the turn, approach and touchdown. Pausing the guide leaves the flight clock alone.

Run the Titan journey checks below for desktop, reduced-motion touch, room and VR. Verify the delayed hold, cancellation, replay without a hold, and both ends of the ruler in frame. These measurements belong to the simulation.

### Measuring Dragonfly’s scouting loop

During the loop, choose the arc above a dotted vertical line or ask Stella to “show the flight path”. The solid gold line follows the completed flight. Pale dashes trace the remaining path. The marks below the middle of the skids are one metre apart, starting at the simulated sand. Hide the guide with the same icon or say “hide the flight path”. Landing clears the guide. It stays off until requested on another flight.

Tap or click a visible point on the line, or aim and squeeze the trigger in VR, to pause Dragonfly there. Gold marks divide the loop into quarters. The middle mark is the highest point above the sand. Dragging away from the path changes the viewing angle on screen. The headset viewpoint stays on the dunes. A foreground aircraft can hide part of the line.

Ask Stella “show me liftoff”, “show me the highest point”, “jump to 10 seconds” or “show the landing” during flight. These open the guide and pause at that moment. The landing cue starts on final approach. Say “resume flight” to watch the rest. Seeking rebuilds blade motion and airborne dust while keeping sand traces from the visit.

Try “pause flight”, “how high is Dragonfly?”, “how fast is it flying?”, “how far has it flown?” and “how far is it from takeoff?”. A paused speed describes the replay at that instant. Distance travelled follows the curved route in three dimensions. Distance from the pad is horizontal. All readings describe the illustration. They are unrelated to actual spacecraft telemetry or visitor tracking.

Use SCOUT_PATH=1 with the SCOUT=1 desktop and touch checks below. Compare the guide position and time against the vehicle in each rendered frame. Run the two scripted Stella scouting checks for voice, stereo alignment, pause and dismissal.

### Watching Dragonfly fly

From inspection on Titan’s surface, select the flight arrow or say “Fly Dragonfly”. The 28-second demonstration lifts off, travels 18 metres from the pad and settles onto the original skid marks. The route, banking, dust, moving shadow, blade blur and audio are artistic interpretations. This is a choreographed path over generated dunes, without mission telemetry or aerodynamic prediction.

On screen, drag to orbit, or switch between “Watch from the dunes” and “Follow Dragonfly”. Reduced motion starts in the stationary view. In VR stand beside the vehicle, look down for flight controls and turn to follow the vehicle. The visitor never rides along in VR. The tabletop model supports the rotor demonstration only. “Pause flight” and “Resume flight” hold and release the loop. Back ends inspection. The link reopens the parked vehicle.

SCOUT=1 in scripts/check-titan-sound.mjs verifies framing, pause and landing. Add TOUCH=1 to switch cameras during playback or STILL=1 for a stationary camera. For headset simulation add SCOUT=1 to the DRAGONFLY inspection check below. Check real headset comfort, overhead clearance and sound direction with a wearer.

Use ROTORS=1 in the Titan sound check, with TOUCH=1 for mobile. Add XR_SOUND=1 to the two inspection checks below to verify the four head-relative audio sources and voice mute. Check loudness, localization and control discovery with a wearer.

Run the scripted dev server checks with `XR_GUIDE=http://localhost:4324 DRAGONFLY=1 node scripts/check-headset.mjs http://localhost:4324` and replace `DRAGONFLY=1` with `MINIATURE=1 ROOM_GUIDE=1` for the tabletop. Stereo simulation verified the circuit, eye separation, highlight and return. Check whether the step size feels comfortable and the controls are discoverable in a worn Quest.

### Earth beside the Great Red Spot

[Open the comparison over Europa](https://spaceexplorer.tech/?scene=europa&compare=red-spot) or select **Compare with Earth** in Jupiter’s Hubble map. Drag horizontally, tap, or say “slide Earth over the storm” and “move Earth back”. Keyboard users can use the slider’s arrow keys, Home and End. Back restores the scene. The comparison uses a fixed latitude and keeps the camera still. The comparison link is for the web. In the headset ask Stella to put Earth beside the Great Red Spot.

The [June 2019 Hubble OPAL map](https://science.nasa.gov/asset/hubble/jupiter-global-map-2019/) is credited to NASA, ESA, A. Simon (GSFC) and M.H. Wong (UC Berkeley), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The composite crops the mosaic and rescales its axes locally. The [Apollo 17 Blue Marble](https://science.nasa.gov/svs/the-blue-marble-from-apollo-17-101/) is NASA’s 7 December 1972 photograph, frame AS17-148-22727. The original 1024 px JPEG is masked to its disk at display time. See the source URL in stormScale.ts. SHA-256 is 07695c189b2e7c07677533c2f1ebde269c564ee5c7beae3f82ab11ceca47b6fa.

Using [JPL mean radii](https://ssd.jpl.nasa.gov/planets/phys_par.html) and a local spherical approximation at 22.8° south, one Earth diameter spans about 113.3 horizontal and 104.4 vertical pixels in the 3600 × 1800 plate. Compare the width of the oval. Jupiter’s oblateness and distortion away from the center limit the precision. The two photographs were taken decades apart and this comparison cannot establish today’s storm size.

Regression checks include `scripts/check-jupiter-photo.mjs` on desktop and touch, and the OPAL branches of `scripts/check-guide.mjs` and `scripts/check-headset.mjs` on the scripted dev server. Verify the paired-image load, drag, tap, Stella instructions, original map and return position. Worn-headset legibility and hand comfort still need assessment.

### Jupiter’s winds

[See the Great Red Spot winds](https://spaceexplorer.tech/?scene=europa&compare=red-spot&wind=1) or say “show the winds around the Great Red Spot”. The wind icon in the Earth comparison switches the paths on and off. “Pause winds” and “resume winds” hold the paths independently of the Earth slider. Reduced motion keeps them still. The unmodified Hubble image is still available from the whole-map control. The caption sits above the comparison in the headset to clear the expanded dock.

The [GRS-WFC3 archive](https://archive.stsci.edu/hlsp/grs-wfc3/) supplies the June 26, 2019 grs19opal-d12 field. Credit Michael H. Wong and collaborators, HST/WFC3, STScI/MAST, [data DOI](https://doi.org/10.17909/t9-jfs3-p240), [Wong et al. 2021](https://doi.org/10.1029/2021GL093982). The v2 analysis report places the circulation center at 286.8374° W, 22.94196° S planetographic and estimates a smoothed peak of about 134 ± 6 m/s along the ring. The reported correlation uncertainty is about 4 m/s. These measurements describe that observation. They do not predict today’s winds.

The [conversion script](../scripts/assets/jupiter_wind.py) checks the v1 HDF5 grid, averages to quarter-degree sampling and packs east and north angular velocities into 56,682 bytes. The fitted center is registered to the visible oval in the June color map. Displacements in the surrounding field are approximate. The bright tips follow short midpoint-integrated paths through fixed velocities, with five simulated hours per second. Paths fade and reseed within ten modeled hours. Tracer appearance, speedup and the globe’s extra wisps are illustrative. The globe uses the same data to carry fine texture over the historical belts, with no displacement of the source map, geometry or shadows. Explore advances this effect by one hour per second. The Orrery samples its simulation clock.

Run the wind unit tests, `scripts/check-jupiter-winds.mjs`, `scripts/check-jupiter-lens.mjs`, `scripts/check-jupiter-clouds.mjs` and OPAL web and headset checks. Desktop, portrait touch, missing data, reduced motion, stereo simulation, pause and return were checked. Physical headset frame pacing and the legibility of the finest trails need wearer feedback.

### Beneath Saturn’s rings in VR

In space, focus Saturn and choose the wind icon under More, or ask Stella “Fly through Saturn’s clouds”. The visit opens in a stationary hover at 30° south facing the equator. Ask “What is that dark gap?” to identify the Cassini Division. Start flying to see the arc rise as you approach the equator. Turn toward the Sun without steering, hover to choose another course, or go back to Saturn. Entering space from a room still requires the visitor’s choice.

Both eyes intersect the planet’s equatorial plane using the same [PDS ring radii](https://pds-rings.seti.org/saturn/saturn_rings_table.html) and band texture as the orbital model. Saturn is spherical here. Cloud shapes, lighting, opacity, atmospheric extinction, speed and illustrated sound are artistic. The Sun has a fixed direction. Ask for the ring shadows to move to the opposite hemisphere.

For the stereo and scripted guide checks use `XR_CLOUD=1 WORLD=Saturn XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with the guide test server. Add `ROOM_GUIDE=1 XR_SOUND=1` to check room consent and wind. These runs simulate the headset and voice transport.

### The ice giants in VR

Choose Go to space, focus Neptune or Uranus and select the wind icon. Or ask Stella “Fly through Neptune’s clouds”. Each visit begins in a stationary hover. Face the horizon and start flying, then look around without changing course. Hover to pick a different direction. Back returns to the selected planet. The room boundary still applies. In the browser, open [Neptune](https://spaceexplorer.tech/planets/neptune?scene=orbit&clouds=1) or [Uranus](https://spaceexplorer.tech/planets/uranus?scene=orbit&clouds=1).

Look above the blue banks for Neptune’s streaks, then below for their shadows. The two passes sample the same moving layer, inspired by [Voyager 2 image PIA02220](https://science.nasa.gov/photojournal/neptune-shadows/). Uranus has softer green haze and reversed wind shear. These are illustrations. Sun glint, cloud heights, colors and speeds are exaggerated. No live weather, real audio or solid ground is implied.

Run the XR_CLOUD check below with WORLD=Neptune and WORLD=Uranus. Add XR_SOUND=1 to test stereo wind, and ROOM_GUIDE=1 for the room boundary. Neptune in VR also checks a direct transfer to Uranus. Compare both eyes through entry and exit. Physical Quest performance under casting still needs measurement.

### Flying among Jupiter’s clouds

[Open the flight](https://spaceexplorer.tech/planets/jupiter?scene=orbit&clouds=1) or ask Stella to fly through Jupiter’s clouds. In the headset, choose **Go to space** first. The wind icon at Jupiter opens a hover. Face a direction and select **Start flying**. Look around independently, hover to change course, rise or descend and return to Jupiter. Pausing also freezes the cloud drift. Resuming leaves the visitor stationary. Stepping away from the marked spot in mixed reality ends the visit.

[Juno’s view of a high cloud](https://science.nasa.gov/photojournal/high-flying-cloud-in-jupiters-atmosphere/) inspired the separation between pale plumes and lower belts. This is an artist’s impression with exaggerated heights, speed, color and night fill. The close view uses procedural clouds independent of the historical wind measurements. On screen the lighting follows the simulation. The headset visit uses a fixed illustrative Sun and a 512 × 512 atmosphere pass per eye. Controls stay at headset resolution.

Run `WORLD=Jupiter node scripts/check-cloud-flight.mjs` against a preview with BASE_URL set and repeat with TOUCH=1. For simulated stereo, use XR_CLOUD=1 with the scripted XR_GUIDE headset check and repeat with ROOM_GUIDE=1 XR_SPACE=1. Compare motion, paused frames, orbital return, controller entry, hover and the room boundary. Measure sustained GPU time, thermal load, perceived sharpness and comfort on a worn Quest before treating this as store-ready.

### Lightning inside Jupiter’s clouds

In [Jupiter cloud flight](https://spaceexplorer.tech/planets/jupiter?scene=orbit&clouds=1) choose the bolt under More or ask Stella to “show lightning”. In the headset enter space first and look down for the dock. “Is the lightning real?” explains [Juno’s observation](https://science.nasa.gov/photojournal/nasas-juno-mission-captures-lightning-on-jupiter/). The slow illumination, timing, placement and colors are artistic. The effect starts off on every visit. Reduced motion gives a steady source. Hide lightning clears it.

The source moves with the simulated wind during each glow. Cloud density, distance and foreground extinction affect visibility. Hover and pause to inspect a point in time. On web the clock and forward motion have separate controls.

Run `node scripts/check-lightning.mjs http://localhost:4326` for a same-view comparison with the emission removed and restored. With the scripted guide, set LIGHTNING=1 with NAMED_FLIGHT=1 for web and XR_LIGHTNING=1 with XR_CLOUD=1 for headset checks. Check the stereo views, pause, return to orbit and consent to enter from the room. Assess comfort and frame timing on hardware separately.

### Spatial wind in the giant atmospheres

During cloud flight on Jupiter, Saturn, Uranus or Neptune, open More and select the speaker. In the Quest Jupiter visit, look down to reveal the controls. Cycle between soft, louder and off. Ask Stella “What am I hearing?” or “Mute Jupiter sounds”. The audio starts off each visit, ducks during conversation, falls silent on pause and closes on departure. Enabling it requires visitor input. No microphone, network request or downloaded sample is needed for the effects.

These are illustrative filtered noise layers. The directional gust uses the local wind tangent and binaural filtering relative to camera or head orientation. Its strength depends on altitude and travel. On Jupiter the stronger gusts sample the same moving broad plumes as the visible clouds. The profile differences are artistic choices. A sourced recording mode and persistent sound preferences remain open.

Run `node scripts/check-titan-sound.mjs` for Titan and repeat with SOUND_WORLD set to each capitalized giant name. With the scripted guide use XR_SOUND=1 XR_SPACE=1 ROOM_GUIDE=1 in the headset check, then add XR_CLOUD=1. Browser meters confirmed two channels and pause silence on all five worlds. In stereo simulation a half-turn reversed the dominant ear of the Jupiter gust. Check perceived loudness, direction and fatigue with a wearer.

### Could a moon become a ring?

Choose **Follow two pieces** to see the distance between the gold and blue blocks on each orbit. Ask Stella “How far apart are they?” for a reading without changing the scene. “Show me when they’re a kilometer apart” seeks to the first crossing. During playback, “Pause when they’re two kilometers apart” waits for the next crossing. In comparison mode the closer orbit sets the stop time for both. Scrubbing, replaying, pausing, switching orbits or hiding the trails cancels a pending stop.

The readout uses the straight-line distance between the centers of simulated blocks 591 and 394. Each position is interpolated between the stored one-minute samples. At three hours the pair is 7,281 m apart on the inner run and 624 m on the outer run. The length of the stream projected along the orbit is a separate measurement. Run `ICE_MEASURE=1 node scripts/check-guide.mjs` with the scripted voice client and the stereo checks below to verify the spoken requests and the rendered readouts.

[Compare both orbits](https://spaceexplorer.tech/planets/saturn?breakup=both) or choose the double arc in the ice moon experiment. Ask Stella “Show both orbits”. Both runs use the same clock and magnification. Select a pile or a piece of the stream to inspect that orbit. Back restores the previous camera. The comparison keeps both local frames aligned, with the same orbital phase for illustration. The circular paths preserve the ratio of orbital radii. Saturn is reduced and the ice enlarged relative to those paths to keep the inner stream clear of the globe.

For a pile of a given size the [linear tidal force varies with inverse distance cubed](https://physics.uwyo.edu/~chip/Classes/ASTR4610/Lec_Gravity.pdf#page=17). At the start the ratio is (215 / 83)³, about 17.4. The experiment compares two distances and does not determine an exact Roche limit or the origin of Saturn’s rings. The stereo regression points at the leading end of the stream and the intact pile in room and space modes. A wearer still needs to assess comfort and controller reach.

[Open the ice moon experiment](https://spaceexplorer.tech/planets/saturn?breakup=1) or choose Moon breakup in Saturn’s scenes. At Saturn on Quest, ask Stella “Show me a moon breaking apart”. Try “Follow two pieces”, “Show me the end”, “Move farther from Saturn”, “Move closer to Saturn” and “Replay”. The two runs share elapsed time and the same 603 ice blocks. Tap the pile to compare. Drag to rotate, pinch or scroll to zoom and scrub to pause on screen. Optional gold and blue tracks show the previous 48 simulated minutes of two blocks that start on the inner and outer sides.

[NASA’s Cassini FAQ](https://science.nasa.gov/mission/cassini/faq/) describes tidal disruption among several possible origins. This hypothetical loose moon is unrelated to Pan. No real moon is being destroyed. Three simulated hours cover only the initial spreading. The camera fits each distribution separately. Block shapes, illumination, color and scale are illustrative. In the tabletop view Saturn is a miniature direction marker.

Run `node scripts/assets/ice-moon.mjs` to regenerate the 1.75 MB lazy-loaded data. The calculation uses the [JPL SAT441 Saturn GM](https://ssd.jpl.nasa.gov/sats/phys_par/), local linear tides and Coriolis acceleration in a rotating frame. Each initially synchronous pile has self-gravity, frictionless dissipative contacts and no cohesion. The assumed solid density is 900 kg/m³ with voids between blocks. Neither other moons nor existing rings are included. At 83,000 km from center the along-orbit span of block centers grows from 683 m to 6,956 m. At 215,000 km it stays near 680 m. Halving the orbital integration step from six seconds to three gave 6,952 m and 676 m respectively. This checks numerical sensitivity for one packing, without predicting a universal threshold.

Run `node scripts/check-breakup.mjs` for desktop and touch comparison, failed download recovery and Back. Enable BREAKUP=1 in the scripted XR_RING_ICE check for stereo room and immersive comparisons. Verify reach, pointing and detail on a worn headset.

### Pan and Saturn’s A ring

[Find Daphnis](https://spaceexplorer.tech/planets/saturn?pan=1&ringPhoto=daphnis) · [Inspect the shadows](https://spaceexplorer.tech/planets/saturn?pan=1&ringPhoto=shadows)

At Saturn or in the ring model, ask “Show me Daphnis” and “Show me the wave shadows”. From Pan’s photograph, swipe or use the arrow keys or chevrons. Tap or pinch to magnify. Back returns to the Pan experiment with its existing gravity and playback settings. A photo link restores the selected exposure at full frame. In VR and the room use the photo controls or Stella.

Cassini’s [PIA21056](https://science.nasa.gov/resource/daphnis-up-close/) shows Daphnis in the Keeler Gap. At low Sun, the shadows in [PIA11654](https://science.nasa.gov/resource/rippling-shadows/) reveal the vertical component of the waves. These are different observations from 2017 and 2009. The planar Pan experiment represents the Encke Gap. The web requests the original JPEGs as needed and the Quest room caches both for offline use.

[Open Pan’s wakes](https://spaceexplorer.tech/planets/saturn?pan=1) or choose the gravity icon from the ring ice. Tap the moon to compare streams with and without its gravitational pull. Pause for a matched comparison. Drag to rotate and tilt, pinch or scroll to zoom. In Quest at Saturn, ask Stella “Show me Pan” to put the model in the room. In full space, enter from the ice or ask directly. Aim and pinch or press the trigger on Pan. Ask “Turn off Pan’s gravity”, “Turn it back on” or “Go back”.

[Cassini observed wakes](https://science.nasa.gov/resource/revealing-pans-influence/) ahead of Pan on the inner edge and behind on the outer edge. The streams start on opposing sides of the 322 km gap. A planar Hill model integrates a steady flow past the moon in a circular rotating frame. It uses the [JPL nominal GM](https://ssd.jpl.nasa.gov/sats/phys_par/) of 0.00028 km³/s² and [mean period](https://ssd.jpl.nasa.gov/sats/elem/) of 0.575051 days. At the modeled edge the radial oscillation is roughly 1.5 km downstream. The comparison retains Saturn’s shear and starts with the gap open in both cases. It demonstrates wakes, omitting gap formation, collisions, self-gravity and dust ringlets.

The illustrated moon takes its equatorial ridge from [Cassini’s close views](https://science.nasa.gov/saturn/moons/pan/). Pan is enlarged, radial excursions are enhanced up to 19× and along-track distances divided by six. Colored highlights distinguish the streams. One playback second advances about 1.85 modeled hours. Switching between solutions blends the geometry for clarity.

Run `node scripts/check-pan.mjs http://localhost:4326` and the existing ring ice check. With the local scripted guide use XR_RING_ICE=1 XR_PAN=1 in the headset check, also with ROOM_GUIDE=1 XR_SPACE=1 and PAN_HAND=1. Browser and touch checks compare actual held frames and round trips. Simulated stereo checks cover both input methods, voice, room and immersive use. Verify real headset alignment and wearer comprehension of the colored streams separately.

### Full-screen Titan maps

The web viewer keeps the main canvas mounted and draws it on demand behind the opaque dialog. This lets textures and shaders prepare for the return to orbit. The coast survey has its own animation loop. Automatic graphics quality ignores the map interval. The Quest photo panel leaves its surroundings visible and keeps continuous stereo rendering.

Run `node scripts/check-map-playback.mjs http://localhost:4326` against a build. It counts WebGL draws during the Selk and Kraken routes, verifies the survey keeps drawing, steps back with Escape and checks that the original canvas resumes. For a comparison against the previous build, set `BASELINE=1` to use the back buttons and report the old draw rate. Browser frame callbacks measure scheduling and can also reflect load elsewhere on the machine.

### Arriving on Titan

Direct links to [Kraken Mare](https://spaceexplorer.tech/?scene=kraken) and [Dragonfly](https://spaceexplorer.tech/?scene=titan) hold a capture of the illustrated starting view over the deferred orbits until the first opaque terrain render. Portrait and landscape have separate captures. Reduced motion starts on the ground at Dragonfly. Saved viewpoints, alternate routes and unusual aspect ratios can still differ. The headset uses its own renderer.

Cold web links for `?scene=eclipse` and `?scene=tide-lineup` now use the opening camera while the pilot loads. The still represents the default opening, so a saved viewpoint or eclipse time can differ on handoff. The live scene takes over after its first render. For the lineup, wait up to 1.8 seconds for all three moon textures after mounting the portraits. If one fails, the interactive color fallback remains usable. Run the same first-frame check above to exercise both orientations and delayed Ganymede textures. To refresh these four WebP captures run `FLIGHT_ENTRY=1 BASE_URL=http://localhost:4326 node scripts/capture-titan-arrivals.mjs`.

After camera or shader changes, use `BASE_URL=http://localhost:4326 node scripts/capture-titan-arrivals.mjs` to refresh the six WebP files from a built preview. Rebuild to include the new captures.

Run `BASE_URL=http://localhost:4326 node scripts/check-titan-first-frame.mjs` against the built preview. It delays the pilot module, checks for stray labels and measures the largest change in mean absolute RGB levels between consecutive Chrome compositor frames through the handoff. The same run keeps recording through the methane shower, the Dragonfly landing, the sample demonstration, Saturn’s rings and the return to sea. Dark frames are indexed by journey action. The separate `check-titan-entry.mjs` covers touch navigation, saved views and texture budgets.

Run `TITAN_FRAMES=1 TITAN_ONLY=1 node scripts/check-headset.mjs http://localhost:4326` to check the center row of each simulated eye for 180 consecutive renders as the Kraken flight begins. The synchronous pixel reads affect timing. A clean browser recording cannot rule out dropped frames on a headset or cast.

### Methane showers over Kraken Mare

[Open the rainy flight](https://spaceexplorer.tech/?scene=kraken&rain=1) or at Kraken Mare say “Make it rain”. On screen or in the immersive Quest visit, the rain cloud in More switches the weather. Hover, look down toward the liquid and watch for spreading rings. Ask “Does it rain on Titan?” or “Stop the rain”. The speaker adds soft patter to the wind and shoreline. The clear visit stays dry by default. Shared viewpoints carry the chosen weather and sea clock. The brief weather transition itself is not saved. The installed Quest link opens a Cassini map in the room. Choose Go to space and then Hover over Kraken Mare to enter the shared view. Back to map restores the original plate. Check with `RAIN_LINK=1 XR_JOURNEY=1 XR_SPACE=1 ROOM_GUIDE=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs`.

[Cassini found evidence for methane precipitation](https://science.nasa.gov/missions/cassini/cassini-prepares-to-say-goodbye-to-a-true-titan/). This local shower is an artist’s impression. Drop sizes, speed, timing, lighting and sound are illustrative. Impacts perturb the reflected light, leaving the flight path and underlying wave geometry intact. The falling drops and contact rings share a world-space time and position function. Drop heights approximate the three largest swells. Smaller wavelets and shelves can shift the apparent contact.

Look across the sea during a shower and ask “What are those curtains?” Wind tilts the illustrated rain above the waves. Two sets of soft bands move with the sea clock. Nearby hills interrupt them. Reflections use the broad swell direction and omit fine streaks to limit shimmer. The bands approximate a rain field, with softer transitions where the sheets meet land. They do not reconstruct observed weather.

Compare `BASE_URL=http://localhost:4326 RAIN=1 node scripts/check-kraken.mjs` with the default run. The fixed-clock check measures moving and paused frames, isolates streaks, ripples, reflected light and drifting rain, and compares the restored frame. For stereo simulation run the XR_SPACE room test with XR_SOUND=1 and XR_RAIN=1. Controller, scripted speech, both eyes, pause, mute, travel and return were exercised. Check actual Quest GPU load and perceived stereo depth and rain balance with a wearer.

### Saturn eclipses the Sun

[Fly into the rings](https://spaceexplorer.tech/planets/saturn?rings=1). After arrival select the crescent or ask Stella “Enter Saturn’s shadow”. Watch the Sun slip behind the upper left limb. Descend for a view between the ice particles. Ask “Why did the ice go dark?” or “Restore sunlight”. This comparison also works in immersive Quest. Pause holds both the lighting and drift. A new lighting choice while paused or with reduced motion switches directly. Replaying the approach restores daylight.

The comparison uses the Encke Gap radius and the same oblate Saturn as the ring rain model. The direction of sunlight turns in the local frame at constant elevation. The two orbital positions are illustrative, independent of the Orrery date. Solar size, atmospheric scattering, indirect light, timing and the width of the shadow transition are embellished. [Cassini’s view from the shadow](https://science.nasa.gov/image-article/apod-2012-december-22-saturn-at-night/) was farther away and below the rings.

The ring checks below measure ice and planet pixels, time, reversal, headset commands and return. Run `RING_SHADOW=1 node scripts/check-guide.mjs` for browser speech with the scripted voice server. Verify brightness and comfort with a wearer.

### From Saturn to the Encke Gap

[Visit the ring ice](https://spaceexplorer.tech/planets/saturn?rings=1) on screen. In the room open the Saturn window or ask Stella “Fly through Saturn’s rings”. The window holds the oblique view until you choose Enter. Pause to hold a band in view, skip to the ice or replay the approach. Descend to settle among the ice. Back returns to Saturn. Reduced motion opens on the local field. The existing guided cut from Titan and the ring experiments retain their own entrances.

The approach reuses the ring texture and the [PDS ring dimensions](https://pds-rings.seti.org/saturn/saturn_rings_table.html). The camera faces inward as the distance to the inner edge shrinks. The flight time, illumination, grain, final blend to nearby pieces and relative drift are illustrative. The globe retains the apparent size appropriate to the inner edge on arrival. Zooming the ring plane separately near the end limits stereo depth changes. Head pose stays under the visitor’s control.

Run `node scripts/check-ring-ice.mjs http://localhost:4326` and `RINGS_LINK=1 XR_WINDOW=1 ROOM_GUIDE=1 XR_SPACE=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` with the scripted voice server. Checked rendered desktop, touch, both simulated eyes, entry, voice hold, replay, skip and return. The scaled XR origin could cull the globe in a cold window even while it projected inside both eyes. The globe now clips per eye. Check comfort with a wearer, particularly the apparent acceleration and the change of scale near arrival.

### Quest launch recovery

A production browser received a cached 404 for the hashed room entry while the identical filename with a fresh query served JavaScript. The scene loader cannot recover until that entry executes. A small independent script now retries that same-origin entry once with a different cache key, keeping the URL and linked destination in place. After eight seconds without startup the HTML offers a manual reload. This does not fix missing deployments or guarantee recovery of every dependency.

Exercise the first-request failure in XR_BOOT and the sustained outage with a delayed helper in check-explorer. Check a single session, the linked destination, the room security policy and the manual return after service recovers.

### Kraken Mare stereo sky

The headset draws sky patches that can reach either eye. Each patch encloses its original triangles. A small margin absorbs changes in viewing direction before the index list needs another upload. Translation has no effect because the sky follows the viewer. If stereo tracking is unavailable the entire dome is submitted. The cloud, rain and water shaders are unchanged.

Run the stereo terrain visibility command below with a production build. It also restores the full sky and compares both RGB buffers through four turns and two upward views. With the simulated headset at the shore, the sky fell from 25,056 to 4,480 triangles per eye, bringing the whole landscape from 86,648 to 66,072. Looking almost straight up used 8,688 sky triangles. Measure sustained headset performance and casting separately.

### Above and below the Kraken horizon

When every corner ray in one eye points upward or every ray points downward, the shallowest ray bounds how far the view can reach at each height. The two eyes share a conservative mesh. Near banks use the maximum coast height around each tile with room for the spline and surface chips. The outer terrain uses the full possible height range. Keep these limits aligned with marineTerrain, bankStone and waveVertex.

Add `TITAN_TURNS=1` to the command below to turn through 360 frames of flight. Check that the water leaves both eyes while looking overhead and returns on approach to the horizon. The test samples RGB on three rows per eye because the dark water below can fall under the brightness cutoff used for the horizon. In a separate simulated rainy run with two steep sweeps we measured about 46% fewer landscape triangles on average. This excludes the raindrops. Level views submit the same geometry. The test measures geometry and sampled pixels only.

### Titan terrain transfers in WebXR

During a head turn the visible dune, shore and sea tiles keep their existing slots where possible. Only displaced or newly visible tiles move. Each grid uses at most two index uploads per frame and one draw per eye. A skipped draw leaves its pending changes intact. The next update refreshes the visible range if those changes are still waiting.

Run `STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_TURNS=1 TITAN_ONLY=1 node scripts/check-headset.mjs http://localhost:4331` against a built preview. The 360-frame turn measures WebGL index transfers for the shore and water. Keep the total under 24 MB and check the two rendered eyes against the full meshes. Use device traces for frame pacing, since stereo pixel readback itself stalls the test renderer.

### Titan stereo terrain visibility

Before submitting Titan’s stones, project each tracked eye’s view onto the ground. Keep a shared list that includes cells visible to either eye and allows for each stone’s footprint. Preserve the full angular range when looking vertically. The browser landscape, rock shapes, terrain, rain and simulation speed are unchanged.

The same two views select 8 × 8 patches of the dune, seabed and wave grids. Keep an extra strip around the view to absorb head jitter. The CPU copies visible indices only when a needed patch is missing or enough unused patches accumulate. A stationary view reuses its last list. Losing stereo restores the entire grid. Keep the horizontal bounds in titanVisibility.ts synchronized with the three vertex shaders.

Run `STONE_VISIBILITY=1 TITAN_FRAMES=1 TITAN_ONLY=1 SHOTS=1 node scripts/check-headset.mjs http://localhost:4326` against a build. The test rebuilds the full plane indices, compares RGB at the dunes, a lean, the shore and four yaw angles, and samples the horizon through 180 frames of flight. Compare both eye buffers with every stone submitted, then with none to check sensitivity. Hold the landscape clock fixed and exclude independent controller animations. The local stereo run matched every terrain RGB pixel. Stone triangles per eye fell from 55,000 to 16,120 facing the dunes and 19,600 leaning forward. On the shore they fell from 76,100 to 22,680. These are geometry counts at three poses. Measure app frame pacing and thermal behavior on a worn Quest 3 with and without casting before claiming a speedup.

### Quest 3 dune flight

The installed app reached about 118 fps in the room but only 20 fps standing on Titan, even without starting a cast. At 72 Hz the original terrain still delivered about 20 fps. Separately, the same headset confirmed a cached startup script 404 and a successful retry. After launch recovery shipped, Leave and relaunch worked with the original APK.

Keep the web and Kraken treatments. For stereo dunes, use a lighter sand shader, a world-fixed grid with fewer outer cells, shorter transitions between stone detail levels and a 72 Hz target where supported. The local launch log samples ground and flight separately. Test with TITAN_ONLY=1 and SHOTS=1 in check-headset, then repeat on USB hardware. Check casting and sustained thermals with a wearer. Fine gravel, sand shadows and windblown dust are less detailed in stereo.

### Installed room without a network connection

After an online installed launch, record "Offline room saved" in the local launch log only once the room worker installs. The worker is scoped to /ar?launch=app and retains a build-specific set of public assets (about 37 MB uncompressed in the initial version). It checks content hashes and reuses unchanged files. A failed install leaves the previous version active. Room navigation prefers the live document, with a one-second fallback for a stalled request. The main site and standalone browser room keep their usual network behavior. The offline document retains the room script policy.

A first visit needs connectivity. Voice and current news require connectivity. The microphone for a new call disappears when the browser reports offline. Storage eviction, a device shell that refuses to open a page offline, uncached destinations and network interruptions during an update to a newer online page remain limitations. No service worker can recover if the operating system never opens the URL. Only public assets on the build list are saved. The room worker stores no visitor links, location or conversation.

Run npm run test:explorer to exercise a corrupt candidate, network loss, a shared Titan launch, controller input, both eyes, Dragonfly, takeoff, room return and exit. For a focused check run XR_BOOT=1 XR_OFFLINE=1 node scripts/check-headset.mjs http://localhost:4326 against a production preview. Verify the active registration and a second launch on the device separately. To retire the worker, ship an unregistering worker at the same URL before removing the registration.

### From a grain of Titan to Dragonfly’s lab

[Open the sampling view](https://spaceexplorer.tech/?scene=titan&part=skids&viewpoint=1,0,0,1,0,0,4.516324,9,0,0,1,1.210796,0.12,0.94). In a Dragonfly inspection, select a landing skid, or ask Stella “Show me how Dragonfly collects samples”. Ask “What are those glowing grains?” or “Hide the sample path”. Tap the same assembly again to clear. Pausing on screen holds the grains in place. Reduced motion shows the path with grains already in the tube. On the physical-scale model and room miniature the route stays with one skid when you change your viewing angle. There is no automatic camera flight on selection.

[NASA’s description of DrACO and DraMS](https://science.nasa.gov/mission/dragonfly/spacecraft-and-instruments/) and the [instrument team's sample transfer design](https://ntrs.nasa.gov/citations/20210011122) inform the demonstration. A stream of Titan’s atmosphere carries the drill cuttings into a cup. The printable exterior does not resolve the interior. The gold path through the hull, drill, cup, timing and size of grains are artistic illustrations. No chemistry results are simulated.

Check with PARTS=1 in check-dragonfly and check-guide, and XR_LESSON=craft in check-headset with XR_GUIDE set to the scripted conversation server, with and without ROOM_GUIDE=1. Inspect stereo placement, the moving sample, highlight removal, return to the original site and transitions to rotor inspection. Voice transport and headset poses in these checks are simulated.

### Quest startup while tracking settles

Room mode can show a provisional scene after a second of visible orientation samples. A tracked position still needs 20 consecutive frames for placement or realignment. Hidden sessions reset the initial wait. With no pose, or in native VR without room realignment, the longer fallback stays in place.

Run `XR_BOOT=1 LATE_TRACKING=1 node scripts/check-headset.mjs http://localhost:4422` against a preview on that port. On USB, use `node scripts/read-quest-log.mjs` to compare handoff, first visible XR callback and placement. Callback gaps of five seconds or more are recorded separately. Check headset sleep and visibility before attributing a gap to rendering.

### Quest launch after the worker sleeps

After an idle interval on Quest 3, the first installed navigation waited more than 65 seconds before workerStart. A second attempt at the library start URL showed the old worker stuck starting with no controlled windows and a replacement waiting. Stopping the stalled worker released the pending launch. The JS timeout in openRoom covers only the subsequent network request.

Where Chromium supports static routing, race the room navigation against the network and let the browser read named cache entries without running worker JS. When no room has opened, a verified replacement may activate past a pending launch. Keep fetch handling for browsers without static routing. The explorer test stalls the worker handler deliberately, verifies the room entry comes from Cache Storage and repeats the disconnected Titan flight. Recheck with Leave, at least 38 seconds of inactivity, then launch from the library and a shared link. Check both the navigation timings and the running session. An offline operating system or a browser that fails to start its worker at all can still limit offline launch.

### Kraken Mare on Quest

Keep the photographic web treatment. In stereo, draw the opaque sea before the submerged bed, evaluate broad clouds and reflected shore cover per vertex, filter unresolved swells and restrict individual raindrops and stones to the foreground. Keep both eyes on the same tide, coast, and rain clock. The tradeoff is softer reflections, cloud structure and distant relief. The mixed reality window keeps its depth reset and drawing order. Request 72 Hz while on Titan where available and restore the previous target on leaving.

On a USB Quest 3 the previous flight ran at about 20–34 fps, with much lower readings at the shore. With the candidate meshes and shaders temporarily loaded in that session, the rainy flight settled at 72 fps after a slower wake-up. The clear stereo test submits 216,356 landscape triangles per eye. Check the installed release after Leave, including interrupted flight, fresh shore entry, both weather states and return to the room. Casting and sustained thermal performance need a separate worn-headset run.

### First visit to the sea

A Quest 3 trace showed 572 ms in the first landing action, 1 ms when the field was already resident, and a separate shader linking stall. Generate the same shore field in a worker during the XR session, transfer its buffer and retain whichever map became available first. Queue the five opaque materials across separate frames. Decode rock imagery on demand. This spends 16 MiB of CPU memory on the field even during other headset visits. Direct Kraken links now wait for the inline worker before validating height, including web, XR and the installed map. The headset can start drawing and leave while waiting. If the worker fails or stalls for four seconds, the same generator yields between batches on the main thread. Early window and surface requests keep the current view until the shared field is ready. Back cancels. A new destination replaces a pending visit. The journal prepares the terrain before validating stored Kraken viewpoints, outside its storage transaction. Check the first landing from a fresh room, including the slowest frame, and check the room offline. The automated stereo test checks readiness and restored horizon pixels.

Check a cold link using XR_GUIDE=http://localhost:4324 ROOM_GUIDE=1 XR_SPACE=1 XR_JOURNEY=1 RAIN_LINK=1 node scripts/check-headset.mjs on the scripted Vite server. Repeat with XR_COLD_COAST=stalled. For direct VR use XR_GUIDE=http://localhost:4324 XR_LESSON=titan XR_COLD_COAST=blocked. Compare the restored position, paused rain clock and return to the map. HEADLAND=1 BASE_URL=http://localhost:4326 node scripts/check-kraken-route.mjs checks the web worker and rock clearance. On desktop stereo emulation the worker and blocked-worker paths produced identical paused frames. Measure launch times and sustained casting separately on Quest.

Hold a real worker response with XR_EARLY_COAST=open XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs on the scripted dev server. Add ROOM_GUIDE=1 XR_SPACE=1 for a room window. Try back, cancel, interrupt, leave and (in the room) switch instead of open. Each action must prevent late arrival. EARLY_COAST=1 BASE_URL=http://localhost:4326 node scripts/check-passages.mjs checks touch and keyboard cancellation followed by a fresh move. Run check-journal.mjs after a cold reload. Physical Quest performance and comfort remain unverified.

### Compare tides in both directions

[Start at maximum separation](https://spaceexplorer.tech/?scene=io-flex&pull=tides&tideSource=europa&lap=0&viewpoint=1,0,0,1,1,16,0,0,0). On the orbit map, tap cyan Europa to reverse the view. Drag a dot to change the spacing or ask Stella “Show the strongest tide” and “What do those mint arcs mean?”

The longer arc surrounds the moon that feels the larger change in pull per kilometer from its partner. Both gradients scale as the inverse cube of the same distance. The ratio therefore depends only on the two [JPL gravitational parameters](https://ssd.jpl.nasa.gov/sats/phys_par/). Europa’s arc stays 1.86 times as long as Io’s while their link brightens as they approach. The arrows magnify each field separately. The arcs do not quantify surface displacement or heat.

Run HOLD_SOURCE=1 with check-io-guide.mjs and DIRECT_TIDE=1 with check-guide.mjs and check-headset.mjs on the scripted guide server. Add ROOM_GUIDE=1 for the room view.

### Equal forces, different accelerations

[Compare Io and Europa](https://spaceexplorer.tech/?scene=resonance&pull=io-europa&quantity=acceleration). With the gravity guide open, use More on the web or the unequal arrows in the headset. Ask Stella “Compare their accelerations”, “Which moon accelerates more?” or “Show equal forces”. Pause anywhere, switch pairs or ask for the strongest and weakest pull. At either stop ask “How much are they accelerating?” Follow either moon to examine tides.

The pink arcs show the ratio of the two accelerations due to mutual gravity. The larger one spans 270 degrees. Brightness varies with separation. The ratio uses [JPL gravitational parameters](https://ssd.jpl.nasa.gov/sats/phys_par/) and the instantaneous estimate uses the displayed angle and [JPL mean orbital radii](https://ssd.jpl.nasa.gov/sats/elem/). It excludes Jupiter and other bodies. The resonance illustration prescribes the paths and magnifies the moons. It does not integrate these accelerations or infer tidal heating from them.

Use the gravity browser check and the PACE branches of the web and headset guide checks. Verify angle preservation, order of the masses, live estimates at both extrema, shared links, and the return to equal forces.

### How Juno probed Io

[Open the archive story](https://spaceexplorer.tech/?story=juno-io) or ask “Open the Juno story”. A current search for Juno or Io can offer the dated story if no recent report matches. “How did Juno measure that?” and “Could there be a deeper ocean?” leave the scene untouched. “Show me inside Io” opens the illustrative cutaway. Try “Turn off resonant tugs”, then “Back to the story”. In Quest, Stella rereads the report while the model stays in place.

The [NASA JPL release](https://www.jpl.nasa.gov/news/nasas-juno-mission-uncovers-heart-of-jovian-moons-volcanic-rage/) and [Nature study](https://www.nature.com/articles/s41586-024-08442-5) were published on December 12, 2024. The inference comes from radio tracking and orbital observations. The cutaway exaggerates deformation and illustrates the heating mechanism. It does not reproduce measured deformation or map individual chambers.

Run the guide checks with JUNO_STORY=1 on web and XR. Rebuild the silent poster and four-second preview with BASE_URL=http://localhost:4326 node scripts/capture-scene-previews.mjs inside-io.

### Following a tide in Quest

Open [Io’s cutaway in Quest](https://spaceexplorer.tech/ar?launch=app&link=%2F%3Fscene%3Dio-flex%26section%3Dio). The orbit map sits beside the moon in the room and in space. Amber, cyan and violet mark Io, Europa and Ganymede. The map shares the web diagram’s illustrative spacing, enlarged eccentricities and deformation. It follows the staged resonance clock, including slow motion, scrubbing, and the loss of orbital eccentricity when tugs are disabled.

Hold the cyan dot for half a second to see Europa’s tide on Io. The mint line identifies the source. The gold links show neighboring alignments. Select the cyan dot briefly to follow Europa with Io as the source. Select Jupiter at the center to return to the overview. Ask Stella to explain, hide or show the orbit map. The IO_SECTION XR check tests pointing, a hold during playback, a paused role swap and return. Add HAND=1 for a pinch in full VR. Check reach, comfort and legibility in both eyes with a wearer.

### Where Io flexes fastest

Open [Inside Io](https://spaceexplorer.tech/?scene=io-flex&section=io) or [the room model](https://spaceexplorer.tech/ar?scene=io-flex&section=io). Follow the amber moon through the two copper bands. The cutaway seams brighten twice per illustrated orbit. Select the upper diamond for the outbound peak or the lower one for inbound. Try F with the map focused, or ask Stella “Show me the next flex peak”. Resume and compare circular orbits. Turning off resonant tugs gradually thins the bands as the illustrated eccentricity falls.

This diagram isolates the changing distance to Jupiter. The diamonds mark the fastest changes of the illustrated inverse-cube field along the current oval, holding its eccentricity fixed. The bands use the squared rate with the same brightness limit as the seams. The field is strongest at closest approach, where its rate of change passes through zero. These cues show neither mantle temperatures nor predicted eruptions.

Run the Io section checks below. The browser test selects both diamonds with mouse and touch, checks the rendered moon and seam cue, and switches to circular orbits. The stereo check uses a controller in the room. Add HAND=1 to try the pinch in space. Check physical reach and target size with a wearer.

### Io without resonant tugs

[Open Io’s interior](https://spaceexplorer.tech/?scene=io-flex&section=io). Ask Stella “Turn off resonant tugs”, “How much eccentricity is left?” and “Restore resonant tugs”. The broken chain in More or the headset controls starts the same comparison. Resume if paused. The inset, the body and the gold seams use one changing eccentricity. Pause, speed and copied snapshots include the experiment. A scrub or a seek lets visitors examine other phases at the current eccentricity. Closing the section or choosing circular orbits clears the experiment.

[NASA’s discussion of the resonance](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/) motivates this qualitative comparison. We isolate the role of eccentricity maintenance while retaining prescribed mean motions. A constant source balances linear damping at the illustrated eccentricity. Switching it off removes that source. The offset from equilibrium falls by a factor of e every four model seconds, an arbitrary animation timescale. The seam glow shows changing strain qualitatively. Real internal heat persists. No change to the Orrery, prediction of eruptions or integration of long-term orbital feedback is implied.

Repeat the Io section browser check, IO_SECTION web guide check and XR room-to-space check described above. Confirm the orbit continues while its shape rounds out, the steady tidal bulge remains, and the original rhythm returns. Compare a paused snapshot across desktop, touch and Quest. The snapshot reader also preserves the previous acceleration lesson’s quantity field.

## Orion across wavelengths

From either Orion photo, use the split-circle control or ask Stella to compare Hubble and Roman. Drag across the image seam on web or grab the divider in the headset. The web slider also accepts arrow keys, Home and End. “Roman only”, “Hubble only” and “center the divider” keep the framing. Previous and next open the original mosaics. Map sources shares the web crop and split. [Alignment and limits](assets/roman-orion.md) explain the differing resolution.

Run `BASE_URL=http://localhost:4326 node scripts/check-orion.mjs` against a preview for touch, mouse, keyboard, link restoration and missing imagery. Use `ARCHIVE=1 node scripts/check-headset.mjs http://localhost:4326` for stereo drag and paging. The scripted Stella checks use `ORION=1` in check-guide and `ARCHIVE=1 ROOM_GUIDE=1` in check-headset with a local scripted session.

### Two pieces of ice at the Encke Gap

[See the encounter](https://spaceexplorer.tech/planets/saturn?rings=1&collision=1). From the ring visit, descend toward the plane while looking at Saturn. The descent control becomes replay. On screen the down arrow, wheel and pinch can also reach the plane. Ask Stella “Pause at contact”, “Why did they bounce?” or “Replay the collision”. With reduced motion the direct link opens still at contact.

Only the foreground pair exchanges momentum. The larger piece recoils less because mass scales with the cube of radius at equal density. The centers move in straight lines in a local frame over a short interval, with a frictionless impulse along their common axis. The rebounding normal relative speed is 45% of the incoming normal relative speed. [Heißelmann and colleagues](https://arxiv.org/abs/0908.3424) measured that mean in 41 near-central collisions of small ice spheres, with substantial scatter. Extrapolating this to two large irregular pieces is illustrative. The shapes, speeds and placement are staged. Spin continues around the contact axis. The surrounding sheet uses shear alone. Replay leaves the surrounding drift and Sun in place.

Run check-ring-ice.mjs against the build with SHOTS=1 to inspect approach, meeting and separation on phone and desktop. Run check-headset.mjs with XR_RING_ICE=1 and XR_GUIDE pointing to the scripted local guide to check pause at contact and replay. Exercise the room transition with ROOM_GUIDE=1 XR_SPACE=1 as well.

### Outer Worlds from the room

At the room overview, the route icon or “Start Outer Worlds” opens a window onto Kraken Mare. Stay in place. Select the star to enter the scene already running in the window. Back closes the preview without committing a new chapter. Browsing to another window before entering starts at that world’s chapter. A regular window opened outside a journey still works independently.

The web address follows each chapter. The installed headset app accepts the same links when the system forwards the complete address. It waits for placement. Titan, Saturn’s ice and Europa open in a window. Jupiter’s two demonstrations appear on the room model. Entering an immersive chapter still needs a visitor gesture. A link shares a chapter, without the original visitor’s pose, playback or conversation.

| Chapter | Link | In the room |
| --- | --- | --- |
| 1 | [Kraken Mare](https://spaceexplorer.tech/?scene=kraken&journey=outer-worlds) | Window |
| 2 | [Saturn’s rings](https://spaceexplorer.tech/planets/saturn?rings=1&journey=outer-worlds&stop=ice) | Window |
| 3 | [Jupiter’s rhythm](https://spaceexplorer.tech/planets/jupiter?scene=resonance&journey=outer-worlds) | Tabletop |
| 4 | [A tide in solid rock](https://spaceexplorer.tech/planets/jupiter?scene=tide-lineup&journey=outer-worlds) | Tabletop |
| 5 | [A hidden ocean](https://spaceexplorer.tech/planets/jupiter?scene=europa&journey=outer-worlds) | Window |

Run the screen and headset checks under Outer Worlds. Add `ROOM_GUIDE=1 XR_SPACE=1 OUTER_SILENT=1` to XR_JOURNEY for a controller-only traversal. Replace OUTER_SILENT with `OUTER_LINK='/planets/jupiter?scene=resonance&journey=outer-worlds'` or another path from the table to check installed entry. Verify that closing the next preview restores the current chapter and the same session is kept on entry.

### How big is Jupiter from the ice?

At the final [Outer Worlds stop](https://spaceexplorer.tech/planets/jupiter?scene=europa&journey=outer-worlds), use the small disk between two arcs beside the journey dots or in Quest Journey notes. On Io, Europa, Ganymede or Callisto find the same comparison in the surface controls under More. Try “How big would Jupiter look from here?”, “Show Jupiter at actual size” and “Enlarge Jupiter”. The default view favors visibility. The same button reverses the transition. Copy view link retains the selected scale. The staged Io transit and Europa eclipse keep their own geometry.

From a stationary site facing Jupiter, ask “Show our shadow on Jupiter” or use the striped planet with a dot under More. This pauses at an illustrated alignment with the Sun behind the observer’s moon. On the web the camera turns once and frames Jupiter. In VR, turn your head to find Jupiter. Resume to see the shadow travel. The same icon or “Restore the previous sky” returns to the earlier phases, scale and playback state. The web view also restores the framing when stationary. The shortcut stays out of transit, eclipse and resonance demonstrations.

The alignment uses the moon’s existing orbital plane and changes the illustrated orbital phases. It places the three companions clear of the beam. It does not preserve the Laplace resonance or represent an observed event. The paired web transcript test and Outer Worlds headset test cover staging, reading and returning. Under JUPITER_SIZE=1 the surface check uses both touch and keyboard.

From any of those four surfaces ask “Which moon is casting that shadow on Jupiter?” or “What’s that dark spot on Jupiter?” Stella checks the simulated shadows at the instant of the question. Clock positions assume the local horizon is level. The reading locates shadow centers on the near and far sides. It cannot identify storms, guarantee that a shadow is in frame or detect a grazing penumbra. Run `JUPITER_SHADOW=1 node scripts/check-guide.mjs http://localhost:4393` on the scripted Stella server for a paired alignment and miss.

The reference width is twice the arcsine of Jupiter’s [equatorial radius](https://ssd.jpl.nasa.gov/planets/phys_par.html) divided by each moon’s [JUP365 mean semimajor axis](https://ssd.jpl.nasa.gov/sats/elem/). From Io outward the results are 19.52°, 12.23°, 7.66° and 4.35°. At Europa that is about 24 full Moons across using the Moon’s [mean radius](https://ssd.jpl.nasa.gov/sats/phys_par/) and 384,400 km as a reference distance.

This is a scale comparison. Jupiter stays spherical. It uses moon-center reference distances, ignoring local altitude, oblateness and orbital distance variations. The local horizon, camera, lens and clock stay in place while the sky changes. The other satellites move to reference distances along their current orbital directions and shrink proportionally. Visibility checks and shadows follow the displayed geometry. The moon beneath the visitor casts a shadow at the selected scale while its terrain stays fixed. Parallel light and softened shadow edges approximate the footprint. Run `JUPITER_SIZE=1 node scripts/check-europa-sky.mjs http://localhost:4331` to check all four shadow radii on each moon. The model uses illustrative orbital phases and terrain. It cannot predict the sky for a particular date.

Use JUPITER_SIZE=1 with check-europa-sky.mjs for all four hosts, touch, command entry and a snapshot round trip. Run the Outer Worlds Europa link in check-headset.mjs for per-eye widths, the guided demonstration and restoration. Check flight stability separately with check-europa-ice.mjs.

### Entering Europa

A short-lived worker prepares the four ice tiles around the default site during the XR session. Their coarse and fine arrays occupy under 10 MiB. The room bundle embeds the worker for offline startup. The stream uses matching tile keys and radius and builds everything else as usual. A missed or unavailable worker never gates entry. Desktop cloud decks belong to pilot flights. The headset has a separate Jupiter flight renderer.

With the scripted guide, run `XR_GUIDE=http://localhost:4324 XR_WINDOW=1 ROOM_GUIDE=1 XR_SPACE=1 node scripts/check-headset.mjs` to visit the ice twice and inspect the prepared meshes. Repeat with `XR_COLD_ICE=1` to exercise direct generation. Check the cloud flight separately with `XR_GUIDE=http://localhost:4324 XR_CLOUD=1 ROOM_GUIDE=1 node scripts/check-headset.mjs`.

### Europa frame pacing on Quest

On Quest 3 with build 9b70934, the room ran at 120 Hz. The Europa surface often delivered 36–37 frames per second with roughly 26 ms of application GPU time. Temporarily omitting the ice recovered 120 FPS. Keeping the same geometry with a flat fragment shader also recovered 120 FPS. Removing the nearest-plate calculation alone reached roughly 66 FPS. These were short off-head measurements using the installed app and VrApi. Startup texture uploads and interruptions around headset sleep produced additional stalls.

The headset now uses a deterministic 32³ four-channel texture at Europa. Two competing channels meet at a fracture. Both eyes share the same field. Ridge positions, steering, ground clearance, shadow calculations and the desktop shader are unchanged. The fine fissures are illustrative and differ between the headset and desktop. On devices supporting the rate, Europa and Titan request 72 Hz during a visit and restore the original target on exit.

From the installed app open [Europa](https://spaceexplorer.tech/planets/jupiter?scene=europa&journey=outer-worlds). Wait at the window, enter, fly and hover. In each view stay active for at least ten seconds. Compare delivery with the target, including the worst frame and the count over 50 ms. Read the local record with `node scripts/read-quest-log.mjs`. Focus changes discard partial samples. A long frame while continuously visible counts in full. Application callbacks alone cannot tell whether the compositor used every frame. For device profiling correlate with VrApi and power state. Check startup separately. Test a worn headset with and without casting before drawing conclusions about long sessions.

With the local scripted guide run `XR_GUIDE=http://localhost:4324 XR_JOURNEY=1 XR_SPACE=1 ROOM_GUIDE=1 OUTER_LINK='/planets/jupiter?scene=europa&journey=outer-worlds' node scripts/check-headset.mjs`. This reads rendered stereo pixels, checks the texture binding, sky comparison and return to the room. Emulated session rates test requests only.

### Light and distance at the Encke Gap

The ring visit now shades the foreground ice and Saturn’s limb using the direction to each eye. Compare the view ten metres above the ice with the view during the rebound. The soft blue edges suggest light scattering through rough ice. The contrast pass uses the existing Saturn map. The distant layer recedes toward the ring plane and samples fine clusters with the same accelerated shear as the individual pieces. It fades out under the observer during descent so the plane stays thin. This is an artistic approximation of unresolved ice and light transport. It adds no texture downloads, geometry or draw calls.

Run `SHOTS=1 node scripts/check-ring-ice.mjs http://localhost:4326` and inspect the sunlit, shadow and contact frames. Check for gaps through to Saturn at grazing angles, a solid floor below the collision and flicker during descent. Use the existing XR_RING_ICE and RINGS_LINK stereo checks for entry from space and from the room.

### Quest control swaps during flight

A repeat descent at Encke could miss hundreds of milliseconds immediately after changing the action pair. Moving the same ice without rebuilding the controls was smooth. In short USB Quest 3 trials, requesting a readback-friendly 2D canvas for just the icon or just its label still left stalls above 250 ms. Requesting it for both reduced most repeated gaps to 13–22 ms. First changes and wake can still be slower. This is a browser hint, with no changes to the WebGL scene or animated posters.

The XR_RING_ICE headset check inspects the actual icon and hint before and after descent. For hardware verification, enter from the ring window, wait for arrival, then compare the longest XR frame intervals around repeated rise and descent commands. Record the first transition separately from warmed playback. These short scripted checks do not establish sustained performance while wearing the headset or casting.

### Choosing NASA headlines by voice

Ask Stella to “read me the NASA headlines”. Pick a number or say “the one about” followed by words from a title. A shared subject prompts a choice using the original numbers. “What about Mars?” searches all loaded headlines and summaries, keeping the requested UTC publication window. “All headlines” clears the filters. Visiting a model or opening a photograph still takes a separate request.

Run `HEADLINES=names node scripts/check-guide.mjs` and `HEADLINES=names XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with the scripted guide. Add `ROOM_GUIDE=1` for the room. These checks use dated fixtures and one feed request. Use `HEADLINES=live-names` only while the first page includes both Hubble stories and the exploding star release. The test checks clarification, topic changes, the telescope landmark and return to the story. The headset title sits above the photo, clear of the controls. Verify speech recognition and readability on hardware.

### From Cassini’s sunglint to Kraken Mare

Open `/?story=cassini-glint` on the web or ask Stella to “open the Cassini story” on web or Quest. Ask to see the reflection, find the glint and fly over Kraken Mare. In the headset, entering immersion needs a deliberate choice. “Back to the image” restores the close view. “Back to the story” returns to the archive. A search for current Cassini or Kraken Mare news can suggest this historical report separately.

[NASA PIA18432](https://science.nasa.gov/resource/specular-spectacular/) is a near-infrared mosaic acquired August 21, 2014 and published October 30. The flight uses an imagined sea surface and different light. Ask “Why is it so bright?” or “Can we see the waves?” while looking at the image.

Run GLINT_STORY=1 with check-guide.mjs and check-headset.mjs using the local scripted Stella setup. Include ROOM_GUIDE=1 for the room handoff. Run check-story-archive.mjs with BASE_URL pointing to the production preview to visit each archive entry with touch and mouse. This last check simulates feed failure and local recovery.

### Expedition journal · saved viewpoints and discoveries

In Explore scenes, the book opens a local journal. During a Titan or Galilean surface visit or a Jupiter resonance study, open More and use the bookmark. The Tycho eclipse clock and curated NASA stories have the same bookmark. Ask Stella to “save this view”, “save this story”, “open my journal” or “close the journal”. The preview requires explicit confirmation to write. Each saved simulation links to its held view. Ongoing flight and descent do not restart. Reopening navigates to that scene, which ends a current voice session.

The browser keeps a simulation link, a canvas-only JPEG preview for 3D views, and a save time in IndexedDB. For an archive entry it keeps only the dated story identifier and save time. No account, automatic history, voice transcript, visitor location or head pose. The journal is visible to other users of the same browser profile and can be lost with browser data. Individual delete actions require confirmation. The journal does not give Stella the saved collection or personalize suggestions. Supported browsers can hand compatible entries to the XR room, with tracking controlling the view. There is no sync between browser profiles. The immersive journal below shares compatible local records when the browser profile and origin match.

Run `BASE_URL=http://localhost:4326 node scripts/check-journal.mjs` for desktop, touch, local storage denial, opt-in, deletion, camera and simulation restoration. The desktop run advertises WebXR capability to inspect the room transfer link. Run `JOURNAL=1 node scripts/check-guide.mjs` with the scripted guide to test the voice flow. Check shared views, archive navigation and the eclipse layout alongside these tests.

### Still camera for saved views

On the web, select the camera on a saved simulation in the expedition journal. This opens the held viewpoint in a new page load, ending any active voice session. Pick 16:9, 1:1, 4:5 or 9:16. Check the composition and let fine terrain finish loading. Download a PNG or use the cross or Escape to fly from the saved pose. To change the angle, move in flight and save another view.

The existing scene renders at the requested dimensions. The export includes the rendered world and any in-scene guides. HTML controls, labels and dialogs stay out. The info button shows the illustration credit and links back to the interactive view. PNG metadata includes these details, which social platforms may strip. Retain the credits separately when publishing. Archive photos and XR passthrough are outside this tool. Multi-shot sequencing and synchronized narration remain open.

Run `BASE_URL=http://localhost:4326 node scripts/check-photo.mjs` for a desktop Kraken Mare and emulated touch Europa round trip. Set `SHOTS` to a local directory to keep the PNGs and browser previews. Check a physical phone for memory pressure and download handling before promising mobile support.

### Motion from the same saved shot

Choose the frame in the web camera, then the video icon. Choose 6, 15 or 30 seconds. Leave the observer in place for changing light, waves or orbital motion. The paper plane starts forward travel on supported surfaces. Select the triangle to render, review the clip and download the MP4. Cancel or reset reloads the original saved pose. After a render, closing the camera reloads that pose in flight. Controls and microphone audio stay out of the file. A comment records the viewpoint link, illustration credit and movement setting.

A browser with WebCodecs and H.264 encoding is required. The encoder loads on request. Rendering uses the existing canvas at 30 fixed simulation steps per second of output. Keep the tab visible. The elapsed wait varies with device speed. The lunar replay advances at up to 600×, easing the rate down for a clip that would exceed its end. A counted orbital lap can still stop at its scheduled end. Allow textures to settle before starting. Local video export has no voice or headset recording path.

Run `BASE_URL=http://localhost:4326 node scripts/check-clip.mjs` with Chrome, ffmpeg and ffprobe. Set `SCENE=kraken CLIP_SECONDS=30` to check the full-length flight. Use `SHOTS` for a directory to retain MP4s. Check frame timestamps, visual continuity, pose and wave clock, MP4 credits, playback and exit. Desktop Chrome and touch emulation cover the current checks. Verify native phone file handling separately.

### Rise from Europa

[Open the web journey](https://spaceexplorer.tech/?scene=resonance&rise=europa) or choose the up arrow in More from Europa or the resonance overview. Ask Stella “Rise from Europa” there. The shot starts at the illustrated ice site with a staged orbital phase and half-speed resonance clock. It leaves Europa in view as the ice gives way to the orbital mosaic. The tracks and exaggerated flexing appear together. The final seconds use the ordinary interactive overview. The live camera releases to user input when dragged or zoomed. Reduced motion holds a shared journey at the start until Resume. During ascent, Copy view links to a replay from the beginning. Saving an individual viewpoint resumes after the handoff.

For a 30-second movie, open the camera on a journal entry for the standard Europa surface or resonance overview. Choose the format and video icon, then select the up arrow for Rise from Europa. The preset uses its own site, framing and clock. The angle of sunlight and background can vary with the starting session. On Quest a separate ascent scales the model around the tracked visitor. The orbit shapes, deformation, speeds, terrain and sizes are illustrative. The model uses the same 4:2:1 motion and JPL references as the interactive resonance scene.

Check `node scripts/check-europa-rise.mjs`, `EUROPA_RISE=1 node scripts/check-guide.mjs` with the scripted local session, and `RISE=1 CLIP_SECONDS=30 node scripts/check-clip.mjs` for both orientations. Inspect the ice boundary, the first frame, the passage over the limb and the return to direct control.

### From a moon to the 4:2:1 model on Quest

In VR on Io, Europa or Ganymede, choose the orbital resonance icon or ask Stella “Rise from Europa” using your current moon’s name. This is separate from the immediate Back to model shortcut. The launch site recedes and the orbit tracks appear around the floating miniature. The headset continues to control both eyes. Say “pause ascent” or “resume ascent” to control travel. “Pause the moons” is separate. A tap on empty space or losing session visibility holds the ascent. Reduced motion goes straight to the model.

The existing resonance clock, including a held conjunction or circular comparison, carries through. From an ordinary site, the presentation switches to the illustrated orbits at half speed, matching the launch moon’s longitude. Other moons are staged and an apparent-size comparison returns to enhanced scale. The Europa eclipse and room preview retain their own controls. “Back to my spot” during ascent or at the Jupiter overview returns to a hover at the launch coordinates. This is an in-session shortcut and leaves the teaching clock in use.

Run `XR_GUIDE=http://localhost:4324 CYCLE_SITE=europa MOON_LIFT=moving node scripts/check-headset.mjs http://localhost:4326` with the scripted local voice transport. Use `MOON_LIFT=held` for a paused conjunction or `MOON_LIFT=direct LIFT_WORLD=Io` or `LIFT_WORLD=Ganymede` for an ordinary site. Check headset comfort, real hand input and sustained frame times on a physical device separately.

### Expedition journal in the headset

On Titan, over Kraken Mare or on Io, Europa, Ganymede or Callisto, reveal More and select the book. “Save this spot” prepares a bookmark and stops artificial travel. The simulated clock keeps its prior state. Confirm with the gold bookmark. “Open my journal” browses saved sites from the model or a supported surface. Use arrows or say “next entry”. Only selecting the star can enter a saved site from the journal. The bin asks before removal. Back dismisses the card. It also closes on loss of XR visibility or when its controls fade.

A save records the simulated site link and save time in the existing local IndexedDB store. Covers are illustrative scene posters. The app does not capture passthrough, eye imagery, physical head pose or room layout. A user of the same profile can see the sites. Stella receives generic interaction guidance without a list of entries. Returning starts stationary, holds the saved clock and aligns with current tracking. A saved place represents the simulated rig, so walking around a stationary rig does not move the bookmark. The headset journal includes supported surface entries and guided chapters from the main model. Archive reading and the other web bookmarks remain separate.

Use SITE_JOURNAL=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 with scripts/check-headset.mjs. For VR add XR_LESSON=titan. For room entry add ROOM_GUIDE=1 XR_SPACE=1 RAIN_LINK=1 HAND=1. Check both eye centers and sea time, the moon-relative position and forward direction, consent, cancellation, removal and preservation of the session and scripted guide. The hand variant pinches the first save and uses a controller for the remaining actions.

### Returning to a journey chapter

In any of the nine journeys, open the stop notes (the information icon for A Pale Blue Dot) and select the bookmark. In XR, expand More if needed. “Stella, save this chapter” opens the same proposal. Confirm by hand. The local journal stores only a catalogue link and save time for a chapter. It never records progress automatically. On a shared device, other visitors using that browser profile can see the entries.

Reopen Expedition journal in Explore scenes or from the headset’s main solar system. Choose a card on the web or the star in XR. Return visits start the selected chapter afresh. Voyager pauses at the chapter start. Room previews still require an explicit choice to enter space. Covers use existing scene or journey artwork. A bookmark does not download a journey for offline use.

Run scripts/check-journal.mjs and add XR_CHAPTER_JOURNAL=1 to the headset journey gallery check. Exercise HAND=1 in the room and XR_BROWSE_VOICE=1 with a scripted local controller session in VR. Verify Venus in a fresh session after saving the second stop on The Impossible Worlds.

### The Long Way Home

On desktop and touch, flights between settled stops pull back to show the orbits, cross between the two moving worlds and close in again. Dragging interrupts the camera move. Reduced motion bypasses the arc. Immersive views keep their head-tracked camera.

Run `node scripts/check-home-flights.mjs` against the 4326 preview. It samples both planet centers after rendering six routes in landscape and portrait. The previous camera lost both centers for 0.2–1.2 seconds. The new route kept at least one in frame on all twelve runs. Use `CHECK_UPLOADS=1` on a local standard-quality run to trace GPU transfers. Saturn’s eight 2048-pixel moon maps should upload on separate frames during the pullback. The descent should reuse Earth’s orbital maps. This measures uploads under local conditions. A late network response, a slow frame or a map already visible at departure can still put work on the first draw. Large maps and first-use shaders can still cause hitches.

The web journey uses the existing texture store and stages one destination map every other frame when the renderer has time. The shared store waits until the end of the current task before evicting released maps so the next scene can claim them. Idle memory and entry budgets are unchanged. XR retains its existing Jupiter preparation cadence.

At any of the five planet stops choose the Sun icon (inside Journey notes in a headset) or ask Stella “Send a flash from the Sun”. Follow one pulse for about 25 seconds. Ask “Where is the flash?” during playback. Select another planet on the strip to jump to that chapter. Select the current planet to replay, or to close the static comparison with reduced motion.

The strip compares radii, not a planetary alignment. It uses the app’s representative orbital distances, [JPL’s light time per AU](https://ssd.jpl.nasa.gov/astro_par.html) and ten minutes per playback second. Planet icons are enlarged and arrival times rounded to minutes. The pulse is independent of the scene clock. Shared chapter links open without it.

Run `node scripts/check-sunlight.mjs` on the 4326 preview for painted arrival times, replay, touch, reduced motion and travel to the Earth sky. The scripted `HOME_JOURNEY=1` checks cover Stella on the web and controller selection in both headset modes.

[Start at Neptune](https://spaceexplorer.tech/planets/neptune?stop=home-neptune&journey=long-way-home), choose Explore scenes or ask Stella to “start The Long Way Home”. On Quest the journey icon is available at Neptune. Follow the decreasing travel time of sunlight through Uranus, Saturn and Jupiter to Earth. Each stop waits for its camera to settle. Open the dots for the short observation, source, share link and optional installed English voice. In the headset use Journey notes. Use Next stop when ready. Pause journey leaves the sky clock alone. Resume journey returns from a detour.

At Earth, tap the globe to mark a site and continue. The browser uses the current observer if there is no mark. Quest uses a marked site from the session or Greenwich. A shared chapter link contains no coordinates and cannot enable narration. A [shared last stop](https://spaceexplorer.tech/?stop=home-sky&journey=long-way-home) uses the recipient’s sky. When needed the clock advances to the next crossing of −12° solar altitude within a day. If there is no crossing, keep the current time. Ask to “show me this step” or select the connected stars to trace constellation figures.

The distances and sizes in the overview are compressed. The change to an overhead view is a cut followed by an illustrated descent. The horizon and clouds are illustrative. Quest keeps the room visible with a sky window unless the visitor has entered full space. Reduced motion skips the descent. This journey adds no location or microphone request.

Run `node scripts/check-home.mjs` against a build preview on 4326. The desktop test compares the globe pin with the rendered descent axis. Use `NATIVE=1` for full local readings on a machine with an installed English voice. On the scripted dev server use `HOME_JOURNEY=1 node scripts/check-guide.mjs` and `HOME_JOURNEY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1 XR_SPACE=1`. Verify live conversation, readability and comfort with a wearer separately.

### Planet close-ups

Web and Quest now adjust distant disk sizes in the ordinary focused views. The planet and its moons keep their framing. The heliocentric curves return on the web as the visitor pulls out, and the local lunar path clears a selected Earth site. Surface flights, the phases lesson, mission views and Sky retain their own scales. The headset uses one head-centered radius per globe for both eyes. Touch and ray targets retain padding. Credits and Stella explain that apparent disk sizes are illustrated.

Run `BASE_URL=http://localhost:4326 SHOTS=after node scripts/check-background.mjs` to check the Earth pin in portrait and landscape, the pullback and return at Saturn and Uranus, and picking distant Mars. Check Earth illumination, moon selection and the Long Way Home separately. Verify comfort on hardware.

### The Human Footprint

[Start with the wheel tracks on Mars](https://spaceexplorer.tech/?observation=perseverance&journey=human-footprint) or ask Stella to “start The Human Footprint”. In the room or in space, the journey is available at Mars. The five stops use the existing Perseverance and Curiosity panoramas, Huygens photograph and illustrative size comparison, Bennu shape model and Voyager signal simulation. Each has one optional discovery. The visitor controls progression and can use the dots for notes, sources and opt-in local narration when available. Ending the guide leaves the observation open.

Use `SHOTS=1 node scripts/check-footprint.mjs` on the production preview at 4326. Use `NATIVE=1` to time the installed English voice. On a scripted development server run `FOOTPRINT_JOURNEY=1 node scripts/check-guide.mjs` and `FOOTPRINT_JOURNEY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1 XR_SPACE=1`. Check the [headset chapter link](https://spaceexplorer.tech/ar?launch=app&link=%2F%3Fobservation%3Dperseverance%26journey%3Dhuman-footprint) with a wearer for readability, hand targeting and live voice.

### Turn Bennu as it loads

[Explore Bennu](https://spaceexplorer.tech/?observation=bennu) or ask Stella to show Bennu from the NASA report. Drag to turn it and reverse the light. The browser and headset request two simplifications of the same OSIRIS-REx OLA v21 surface together. The 42,466-byte mesh lets you explore while waiting for the higher resolution model. If only the small mesh loads, Stella describes the limited resolution. Nightingale requires the detailed geometry. The visual treatment and credits are under Info.

Run `node scripts/assets/prepare-bennu-preview.mjs` after regenerating the full mesh. Test the production preview with `node scripts/check-bennu.mjs http://localhost:4331`. On a scripted voice server run `BENNU=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1`. Both tests delay the large mesh while interacting with the preview.

### Offline robot exhibits on Quest

After an online installation of the current room has completed, all five Human Footprint stops can open without a connection. The verified cache includes the two Mars overviews and the Bennu and Voyager models, about 5.3 MiB extra. Fine panorama tiles still stream on demand. The view stays softer offline and requests full detail for the current crop when the browser reports a connection again.

Build and run `XR_BOOT=1 XR_OFFLINE=1 XR_OFFLINE_FOOTPRINT=1 node scripts/check-headset.mjs http://localhost:4326` against the production preview. This also exercises Titan, controller exit and reopening a shared chapter offline. Verify the first update, headset storage and network recovery on Quest separately.

### The Impossible Worlds

[Start at Mercury](https://spaceexplorer.tech/planets/mercury?dawn=1&journey=impossible-worlds) or ask Stella to “start The Impossible Worlds”. The journey is also on Mercury’s headset dock and [opens as a Quest chapter](https://spaceexplorer.tech/ar?launch=app&link=%2Fplanets%2Fmercury%3Fdawn%3D1%26journey%3Dimpossible-worlds). Each question invites a prediction. Use the highlighted icon, the action in Journey notes or “show me this step” to test it. Mercury returns to the first sunrise, Venus pauses near 1 bar, Jupiter reveals metallic hydrogen, Uranus stops at northern summer and Voyager faces Triton an hour before closest approach. Press play there to watch the crescent narrow. The ordinary closest approach control remains available.

The landing scenes use illustrative foregrounds and compressed clocks. Jupiter’s cutaway and magnetic field are schematic. Voyager’s approach uses bundled JPL Horizons vectors and a variable lens. The installed room adds about 3.4 MiB of elevation and trajectory data. Offline Jupiter uses the standard cloud texture.

Check with `IMPOSSIBLE_JOURNEY=1 SHOTS=1 node scripts/check-footprint.mjs` against the build on port 4326. Use `NATIVE=1` for end-to-end readings. On the scripted development server run `IMPOSSIBLE_JOURNEY=1 node scripts/check-guide.mjs` and `IMPOSSIBLE_JOURNEY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1 XR_SPACE=1`. Real-device comfort, pressure readout legibility, live voice and hand targeting need a wearer.

### Discovering journeys from the Quest overview

Look down and select the winding route icon, or ask Stella to “show me the journeys”. The same button is available from Nearby scenes. Nine covers include the eight launch journeys and Outer Worlds. Point to reveal one title below the pictures. Gold dots count stops. Pinch, trigger or say “open the second one”. Asking about a picture highlights it and leaves the current scene running. The gallery fades when idle. Opening Outer Worlds in the room still requires a separate selection to enter the shore. Individual destinations retain their contextual shortcuts.

The installed room adds about 6 MiB for covers, the Voyager photo and route, the ring breakup, Cassini polar imagery, Earth night lights and regional Tycho elevation. Run `XR_BOOT=1 XR_OFFLINE=1 XR_OFFLINE_JOURNEYS=1 node scripts/check-headset.mjs http://localhost:4326` against the production preview for all nine offline entries. This checks first stops only. Live voice, news and additional streamed content still require connectivity.

On a scripted server run `XR_JOURNEY_GALLERY=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324`. Try `HAND=1` or `XR_BROWSE_VOICE=1` with and without `ROOM_GUIDE=1 XR_SPACE=1`. On the physical headset check whether newcomers find the route icon, can reach the upper corners and can tell which trip they are about to start.

### Listening under the ice

Open Europa or Enceladus in The Ocean Worlds. In a dive, the speaker cycles through soft, louder and off. Turn toward the creaking seam, then descend. The creak fades into deeper water. Only Enceladus adds rushing water at the possible vents. These are synthesized stereo illustrations with local direction cues. The ocean notes and Stella explain their origin.

Each dive starts silent. Motion pause quiets the mix. Narration and conversation lower it. Ask “What am I hearing?” or “Mute ocean sounds”. Starting the audio takes a deliberate selection. In a room, choose Go to space before entering the water.

Run `node scripts/check-oceans.mjs http://localhost:4326` for stereo levels, pause and cleanup on desktop and touch. On the scripted server use `OCEANS=1 node scripts/check-guide.mjs http://localhost:4324` and `OCEANS=1 XR_JOURNEY=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1 XR_SPACE=1`. Check head turns and speech intelligibility with a wearer.

### From an ocean question to Europa’s tides

Ask Stella “Why does Europa have an ocean?” or “How do we know Europa has an ocean?” to hear about heating or Galileo’s indirect evidence without changing the view. “Show me why Europa has an ocean” requests The Dance of the Moons at Europa’s tides. From the dive, open the information panel and choose the tidal arrows for the same route. The arrows magnify Io’s smaller direct tide. Jupiter drives the illustrated bulge. Advance to the ice and then the ocean, with a separate visitor choice to enter immersive space when starting in a room.

[Source and limits from NASA](https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/). The illustration shows deformation and the possible ocean. It does not simulate heat transport or predict ice thickness. Run the Ocean Worlds browser, guide and headset checks above for the full loop.

### Europa ocean to orbit

On the web, opening the ocean notes or talking to Stella under Europa’s ice prepares the orbital camera module and spreads texture uploads across frames. With data saving, offline or a very slow connection, preparation waits for an explicit transition. The dive keeps rendering until the flight publishes its camera. The notes, sound and controls still close when leaving.

Run `node scripts/check-ocean-tides.mjs http://localhost:4326` against a production build. It checks actual Three.js renders, including a delayed pilot bundle under data saver. Use `BASELINE=1` to report measurements against the prior build. Measure on an idle machine, separately from recording. Repeat the voice, touch and room checks from the ocean guide.

### Callisto and the 4:2:1 rhythm

Open [a counted lap](https://spaceexplorer.tech/?scene=resonance&lap=0&compare=callisto&viewpoint=1,0,0,1,1,16,0,1,0) and resume. The hollow bead stays at the start of Callisto’s mint track. Watch where each moon ends up when Ganymede returns. In the resonance overview, ask Stella “Compare Callisto” or use the paired tracks in More during a count. Ask “How far has Callisto gone?” or “Hide Callisto”. Drag any of the four moons to scrub. Select a mint dot for each completed Io orbit. The hollow bead rewinds to the start. Selecting the last dot holds the completed lap. Elsewhere playback keeps its previous state. “Pause after two Io orbits” jumps to the second dot and holds. A shared overview preserves the comparison.

The circular scale uses [orbital periods](https://ssd.jpl.nasa.gov/sats/elem/) rounded in the moon catalog. Callisto’s starting direction is arbitrary and spacing is compressed. This reference does not participate in the inner moons’ illustrated tugs or predict positions for a date. The flat camera holds Jupiter’s solar bearing while measuring. Head tracking remains independent.

For mouse and touch, run `CALLISTO_LAP=1 BASE_URL=http://localhost:4331 node scripts/check-sweep.mjs` against the built preview. On the scripted server run `CALLISTO_LAP=1 ORBIT_COUNT=1 node scripts/check-guide.mjs http://localhost:4324` and `CALLISTO_LAP=1 ORBIT_COUNT=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs http://localhost:4324` with and without `ROOM_GUIDE=1`. Confirm the sightline and legibility on a physical headset.

### Sunset on Mars

Choose Sunset on Mars in the Mars gallery or ask Stella “Show me a sunset on Mars”. The [web view](https://spaceexplorer.tech/planets/mars?observation=gale-sunset) fills the screen around the glow. The [headset](https://spaceexplorer.tech/ar?observation=gale-sunset) shows the original frame proportions on a plate. Tap to play or pause, drag across the view to scrub, or use the lens for a closer look at the ridge. Reduced motion starts on the first photograph. Ask “Why is the sky blue?”, “Is this real time?” or “Show me the last frame”.

[Curiosity Mastcam PIA19401](https://science.nasa.gov/resource/sunset-at-mars-gale-crater-curiosity/), NASA/JPL-Caltech/MSSS/Texas A&M Univ. Four calibrated, white-balanced exposures span six minutes and 51 seconds. The app holds each for two seconds. The sequence is a fixed viewpoint, with no synthesized frames. The gallery thumbnail crops the first photograph. The 1344 × 1080 H.264 sequence loads on demand.

Run `GALE=1 SHOTS=1 BASE_URL=http://localhost:4331 node scripts/check-hexagon.mjs` on a production preview and repeat without GALE for Cassini. The scripted guide and headset checks with `CORONAGRAPH=1` exercise Mars, Saturn and Roman together. Check both room and VR modes.

### Titan browser rendering

When Titan’s local camera fills the screen, skip the hidden orbit render, bloom and multisample resolve. Keep the orbit transforms current and let the orbital effects draw during partial descent and the return. The headset uses its own stereo path.

Run `BASE_URL=http://localhost:4331 node scripts/check-titan-passes.mjs` against a production preview. It counts WebGL draws during flight and at the dunes and reports optional GPU timer samples. Use `BASELINE=1` with a base build to record its counts without enforcing the new limits. Run `check-titan-first-frame.mjs` and `check-graphics-recovery.mjs` with the same BASE_URL to check the actual compositor during handoffs and graphics interruptions.

### Sustained Quest flight and black-frame checks

In the installed app, try one uninterrupted minute in flight at Kraken Mare, then repeat with casting. Note the weather and when the glitch appeared. Read the on-device log with `node scripts/read-quest-log.mjs`. If other USB devices are connected, use `adb devices -l` and set `ANDROID_SERIAL` to the Quest serial for that command. The reader only connects to an open installed-app page and removes its temporary port forward.

Titan and Europa report twice in the opening ten seconds of each continuous view. Steady flight then reports every twenty seconds. A callback interval over 50 ms brings the next report forward, with at least five seconds per window. The log keeps the latest 24 pacing entries alongside the launch events. Focus, visibility and refresh changes discard partial windows. Counts over 1.5 refresh intervals describe late callbacks. They do not measure compositor drops, GPU time or black pixels.

On the scripted Vite server run `XR_GUIDE=http://localhost:4324 ROOM_GUIDE=1 XR_SPACE=1 XR_JOURNEY=1 RAIN_LINK=1 XR_PACE=1 node scripts/check-headset.mjs`. This checks sustained reporting in a rainy flight, then reads a strip near the center of each rendered eye for 360 frames. Add `STEREO_FRAMES=1800 SHOTS=1` for a longer pass and a stereo capture. Pixel reads run only in the emulator test and after timing. A continuously lit strip rules out a completely black eye at that render stage. Headset composition and TV output still need a worn-device check.

### Gale Crater from two viewpoints

[Odyssey](https://spaceexplorer.tech/?observation=odyssey) and [the XR view](https://spaceexplorer.tech/ar?observation=odyssey) use the original [NASA/JPL-Caltech/ASU triptych](https://www.nasa.gov/missions/odyssey/nasa-odysseys-final-images-of-mars-show-cratered-landscape/). The marker positions are visual guides. The middle strip shows Gale Crater. The separate [Curiosity panorama](https://www.jpl.nasa.gov/images/pia26807-curiositys-panorama-of-mishe-mokwa-butte/) shows an earlier ground view outside that strip. Back restores the orbital crop. Stella can open the photographs from the report and return to the same feed item.

Run the guide and headset checks with `ODYSSEY=1` on the scripted Stella server. For the installed link and controller round trip use `XR_BOOT=1 ODYSSEY=1 node scripts/check-headset.mjs http://localhost:4331` against a production preview. Physical headset and casting checks remain outstanding.

### Exploring Gale Crater from Mars

Select [Mars](https://spaceexplorer.tech/planets/mars), open the scene gallery and choose Gale Crater from orbit. Tap a detail, use the wheel or spread two fingers, then drag the photograph. Tap again to see all three strips. The arrow keys step between landmarks, plus and minus zoom, and Home restores the whole image. The rover thumbnail opens Curiosity. Back restores the custom framing and then returns to Mars. Starting from NASA news keeps the original report as the return destination.

Check desktop and touch with `node scripts/check-odyssey-navigation.mjs http://localhost:4331`. Check both headset galleries with `ODYSSEY=1 node scripts/check-headset.mjs http://localhost:4331`. In XR select a point or use Mount Sharp, drag the enlarged photo, and use Full image to reset. XR uses the existing fixed magnification.

### Check the ring shadows against Cassini

During the [Saturn crossing](https://spaceexplorer.tech/planets/saturn?scene=orbit&clouds=1&shot=ring-shadow), ask “How do we know?” or “Show me Cassini’s photo”. The photo icon is in More on the web and in the VR cloud controls. Ask “Find Mimas” or use the lens, then “Back to flight”. The illustrated winter flight demonstrates the lighting effect. Its location and time are independent of the photograph.

[PIA06142, Nature’s Canvas](https://science.nasa.gov/photojournal/natures-canvas/) is the original 1010 × 899 RGB composite from 7 November 2004, credited to NASA/JPL/Space Science Institute. The bright stripe near Mimas is sunlight through the Cassini Division. The right end is overexposed. The broad dark band below is the B ring’s shadow. The Mimas crop points to image pixels only.

The ring-shadow flight check covers photo entry and return in hover and in motion. The scripted guide and XR cloud checks above exercise the same observation and return. The stereo harness does not establish physical headset performance or microphone recognition.

### Measure a bounce in the A ring

[Inside the A ring](https://spaceexplorer.tech/planets/saturn?stop=ice&journey=life-of-rings) uses the same journey action for descent, contact, the rebound comparison and the incoming snapshot. In the ring ice, ask Stella “Two seconds before impact”, “Pause at contact” or “Two seconds after impact”. The other ice stays fixed while comparing. Replay restarts the encounter. On departure the next chapter resumes drift if the demonstration paused it. A visitor’s own pause is preserved.

The gold line spans the modeled gap projected onto the line of impact. Blue spans the gap for a perfectly elastic bounce. Both use the ideal contact radii, independent of the sculpted surface detail. At equal times either side of contact, the outgoing gold span is 45% of its incoming length. The chosen coefficient is the mean in [41 microgravity collisions of ice spheres](https://arxiv.org/abs/0908.3424). This is a staged illustration, not a measurement of the rings.

Run scripts/check-rings-journey.mjs and scripts/check-ring-ice.mjs with the preview URL. Run the scripted guide with RING_SHADOW=1 and simulated headset with XR_RING_ICE=1. Verify the lines and controller reach on a worn headset separately.

### MoonFall and three days of polar sunlight

While [NASA’s MoonFall report](https://www.nasa.gov/missions/moonfall/nasas-moonfall-lunar-drones-taking-shape-at-jpl/) is in the feed, ask Stella “Any news about MoonFall?”, “Why three days?” and “Show me Shackleton crater”. The [Shackleton model](https://spaceexplorer.tech/planets/earth/moons/moon?site=shackleton) also works independently. Ask “Show three days of sunlight” or choose the sunrise icon, then “Restore starting light”. Compare the crater rim against the floor. The fixed arrays on the proposed drones motivate the example. No particular landing site, battery endurance or flight plan is inferred.

The arc spans 360 × 3 / 29.53 degrees using the [mean lunar solar day](https://science.nasa.gov/svs/100-lunar-days-parts-i-and-ii-3/). Sun elevation remains fixed at 1.5°. The existing LRO terrain and 96 lighting samples are unchanged. Scrubbing or replay clears the arc. Reduced motion jumps straight to the endpoint.

With a scripted development server, run `MOONFALL=1 node scripts/check-guide.mjs http://localhost:4396` and `MOONFALL=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs`, repeating with `ROOM_GUIDE=1`. These exercise a fixed news fixture and simulated speech and poses. Physical controller reach and live conversation remain device checks. The intermittent preview blackout is still open.

### Polar terrain entry on Quest

The installed app opened the Shackleton link in passthrough. A USB command advanced the solar direction from −165.15° to −128.58° and restored −165.15°. This checked the live model and clock. Voice recognition, aim and comfort still need a wearer. Launch traces included gaps of 216 and 500 ms. One trace identified PlaneGeometry allocations, vertex access and garbage collection near scene entry. This does not establish the source of the reported black frames.

Both polar scenes now build the final buffers directly. Stereo preparation yields between blocks after a 3 ms target. Seven paired construction runs in the Quest 3 app gave a median 61.3 ms for the original Shackleton mesh and 32.6 ms elapsed for the new builder including yields. Median longest uninterrupted work fell to 3.2 ms. This isolates construction, excluding asset transfer and GPU upload. Cached arrays retain about 4.7 MiB per visited site for instant reuse. On Chrome, seven paired runs per site measured the interval from terrain decompression to the start of the index upload. Medians fell from 52.8 to 31.7 ms for Shackleton and 38.0 to 14.4 ms for Prokofiev.

Check all mesh values with `npx vitest run src/features/mercury/polarMesh.test.ts`. For the scripted headset checks use the MoonFall commands above, then `XR_GUIDE=http://localhost:4396 XR_JOURNEY=1 MERCURY_DAWN=1 node scripts/check-headset.mjs` for Mercury. Recheck the launch log separately from construction timing.

### First frame back from Kraken Mare

Back to my room used to replace opaque terrain with an almost opaque space dome and then fade the dome out over 1.5 seconds. When leaving an experience that hid the dome, resume the normal room tint immediately. The regular space view keeps its gradual fade. Skip drawing the galaxy once immersion reaches zero, avoiding a large first texture upload on the way back.

With the scripted development server, run `XR_GUIDE=http://localhost:4396 XR_WINDOW=1 ROOM_GUIDE=1 XR_SPACE=1 node scripts/check-headset.mjs`. It reads the center row of both eyes on the first frame without Titan. The test failed on main with zero passthrough samples. On the branch 84% of each row was below alpha 200/255. In three additional controller runs per build including flight and hover, the first-frame dome opacity changed from about 0.988 to 0.55 and the median interval including readback changed from 149 to 79 ms. This explains a dark return to passthrough. It does not reproduce an all-black frame during flight. Physical full immersion and casting remain open checks.

### Io’s heating at half eccentricity

In Inside Io, use More or ask Stella to halve Io’s eccentricity. Four arcs track relative orbit-averaged power from eccentricity alone. [Wisdom 2008, equation 1](https://web.mit.edu/wisdom/www/dissipation.pdf) gives the small-eccentricity scaling for synchronous rotation with fixed orbital size and interior response. We square the relative eccentricity, never the exaggerated display ellipse. Gold seams illustrate flexing. Neither channel measures temperature.

Run the Inside Io browser, guide and simulated headset checks above. The half setting survives a shared snapshot. Resume to keep orbiting, restore tugs to watch recovery, or restore the original orbit to reset. Check readability and voice recognition with a wearer.

### Following a reflection across Kraken Mare

Start over the [Narrows](https://spaceexplorer.tech/?scene=kraken&coast=2&viewpoint=1,0.269849,-0.146285,1,0,-2810,3.8,3.8,18,0,0). Ask “Why can’t I see the glint?” Say “Show me the basin” and “Look at the reflection”. The [Basin snapshot](https://spaceexplorer.tech/?scene=kraken&coast=2&viewpoint=1,0.269849,-0.146285,1,0,-1500,3.8,3.8,18,0,0) matches the angle and height. Both start hovering. On a headset the wearer turns. On the web the camera can turn independently of the course. “Show me Cassini’s glint” opens the observation.

On request Stella checks both legs of a mirror reflection at mean sea level against the illustrated coast. She uses the shader’s solar direction and the current eye position. A bank can obscure the liquid, a ridge can shade it, or the reflection point can lie on land. This estimates a light path, not pixel visibility. Wave slopes, cloud, mist, shoreline details and stereo rendering can change the appearance. No surveyed location is implied.

Run the web and headset checks with TITAN_READINGS=1 on the scripted server. GLINT_SHOTS on the web accepts an existing output directory. Confirm the head turn, timing and recognition with a wearer before claiming live headset verification.

### Ice at arm’s length in the Encke Gap

Open [the collision](https://spaceexplorer.tech/planets/saturn?rings=1&collision=1). In the ring plane, scroll inward, spread two fingers or use + to magnify the ice up to 3×. Reverse to widen before rising. Arrow Up returns above the ring. Ask Stella to pause at contact, zoom in on the ice, or explain whether those cracks are real. The elastic comparison restores the wide view. XR keeps the tracked field of view.

The illustrated shards have cut faces around fixed impact poles. A short refracted path samples internal fractures beneath the frost. Both eyes use the same object coordinates. The cracks predate the demonstration. Their shapes and color are artistic choices. There is no full optical transmission or fracture simulation. The simplified collision and its timescale are unchanged.

Run the ring ice, RING_SHADOW and XR_RING_ICE checks above. Repeat XR_RING_ICE with ROOM_GUIDE=1. Use the same paused instant for visual comparisons. Inspect for sparkle, discomfort and frame pacing on a physical headset.

### Europa’s ice ceiling

[Enter the ocean](https://spaceexplorer.tech/planets/jupiter/moons/europa?ocean=1), look up and follow the dark cleft across the ceiling. Descend to the seafloor, then return to the ice. The probe lights an imagined recess with layers fixed in the ice. It ends within the shell. The shape, bands and colors are artistic choices. Stella gets this context at the ceiling.

Repeat the Ocean Worlds checks above. Check both eyes for stable layers during head turns, lamp extinction and return from the floor. Use lamp-on frames for blackout checks. Turning the lamp off intentionally makes the scene nearly black.

### Pause in open water

In [Europa’s ocean](https://spaceexplorer.tech/planets/jupiter/moons/europa?ocean=1), choose the depth arrow and tap pause during the crossing. Pan to inspect the streams of particles in the beam. Play continues the crossing. Selecting a depth while paused jumps directly there. Enceladus follows the same pause rules. Reduced motion and tracked headsets always change depth instantly.

The streams illustrate imagined currents. Their shape and speed convey relative motion through compressed depths. They share the existing particle pass. Run the Ocean Worlds desktop, touch and scripted headset checks above. On device, look down along the beam and check frame pacing with the extra particles in both eyes.

### A cryobot reaches Europa’s ocean

[Watch the breakthrough](https://spaceexplorer.tech/planets/jupiter/moons/europa?ocean=1&cryobot=1). On Europa’s surface, open More and choose the down arrow. In the ocean, open About the ocean or ask Stella “Show me the cryobot”. Look up toward the bright patch of ice. Select pause to inspect the head. Resume to watch the tether appear. Changing depth exits the demonstration. The ordinary ocean link keeps the uninterrupted ice ceiling.

[NASA’s cryobot concept](https://science.nasa.gov/science-research/science-enabling-technology/digging-deeper-to-find-life-on-ocean-worlds/) uses heat to melt ice. The view cuts from the surface to an observer below the shell for the last seconds of an imagined arrival. The probe, colors, flecks, lamp and timing are illustrative. The shader changes the local lighting and darkens the passage as the nose reaches the ice. There is no thermal simulation or continuous traversal of the shell.

Run the Ocean Worlds checks above. The scripted guide exercises the spoken command and the simulated headset tests use both voice and the notes action. The headset observer stays in place. Reduced motion shows the end pose immediately. Check visibility with tracked head turns and real device performance separately.

### Share a dive between the browser and Quest

Open About the ocean to copy a link to the ice ceiling, the floor, or the Europa cryobot replay. A compatible browser also offers the headset icon here. The link shares the selected endpoint, including while travelling. It leaves out head position, tracking, microphone, lamp state and elapsed time. A shared cryobot starts from the beginning unless reduced motion is active.

In passthrough, the installed app focuses on the moon. Select the gold star to enter the requested dive. Asking Stella to show the cryobot from the room can also prepare this action. Selecting Back to my room leaves the ocean. Choosing VR at launch opens the dive directly. Guided chapter links keep their journey.

Run the Ocean Worlds browser checks above. For simulated stereo on the local scripted guide use
`XR_GUIDE=http://localhost:4396 XR_JOURNEY=1 ROOM_GUIDE=1 XR_SPACE=1 OCEAN_ENTRY=1 OUTER_LINK='/planets/jupiter/moons/europa?ocean=1&cryobot=1' node scripts/check-headset.mjs http://localhost:4396`.
Repeat with `OUTER_LINK='/planets/saturn/moons/enceladus?ocean=1&depth=floor'`. For a direct VR transfer use the Europa command without ROOM_GUIDE or XR_SPACE and with `OCEAN_BROWSER='/ar?ocean=1&moon=europa&cryobot=1'`. Check headset visibility, the first frame back and returning to a different moon on device.

### Visit Dragonfly from Kraken Mare

On the sea, open More and choose the rotor, or ask Stella to inspect Dragonfly. “Show me Dragonfly’s drill” opens the sampling assembly directly. The parked vehicle is at a separate illustrated dune site. Back or “Back to my spot” returns to a hover at the saved sea coordinates. This is a scene change, not a continuous flight or a claim about the mission landing site.

With a scripted local guide, run `COAST_CRAFT=1 node scripts/check-guide.mjs http://localhost:4396` and `COAST_CRAFT=1 TITAN_READINGS=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs http://localhost:4396`. On Quest, repeat from a moving flyover and check the first model load, head orientation, voice recognition and return while casting.

### Moonrise above Jupiter’s clouds in VR

In full space, ask Stella to fly through Jupiter’s clouds. Look slightly up and right for Io. Ask “Which moons are up?” or “Where is Ganymede?” for directions relative to your current heading. Pause stops the sky along with the weather. Turning your head still works.

The entry looks 68° east of north from 24° south. This illustrated sky uses circular equatorial orbits at catalog distances, with disk radii enlarged 14 times and one rotation every eight minutes. The inner three repeat the Explore resonance demonstration. Callisto keeps its own period. The shadow uses a softened cylinder. Angles refer to the geometric horizon and a bank can hide a moon above it. For calendar dates use the Orrery.

Run `XR_CLOUD=1 XR_LIGHTNING=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs http://localhost:4396` with the scripted guide, then repeat with `ROOM_GUIDE=1 XR_SPACE=1 XR_SOUND=1`. Check stereo sharpness, wind direction and sustained performance on a worn headset.

### Select a moon from Jupiter’s cloud tops

In VR point a controller or hand at a moon. A gold ring marks the target. Pull the trigger or pinch to focus in orbit. The surface remains a separate choice. Back from that orbit returns to the saved cloud flight in a hover. The cloud flight and orbital close-up share one eight-minute rotation. Pause holds both. The close-up switches to compressed Explore tracks and inclined orbits, so the apparent separations change.

Try “Focus on Europa” and “Back to the clouds”. The guide can also focus a named moon below the horizon. Direct selection checks cloud transmission at the disk center on press. A partially visible limb with a hidden center may not respond.

Run the scripted XR cloud test above with `XR_CLOUD_MOON=1` to select Io and check cloud occlusion. Repeat with `HAND=1 ROOM_GUIDE=1 XR_SPACE=1` for a pinch on Europa after leaving the room. Both routes include a voice visit to Ganymede. Check the targeting margin and return comfort on hardware.

### Jupiter moonrise on the web

Open `/planets/jupiter?scene=orbit&clouds=1`. Select Io or Europa above the clouds. Use Back to hover where you left. Jupiter and the moons keep moving through the orbit visit. Try “Which moons are up?”, “Where is Ganymede?”, “Focus on Europa” and “Back to the clouds”.

The default flight uses an illustrated starting alignment, enlarged moons and compressed Explore tracks. Jupiter rotates once per eight minutes at normal flight speed. Directions use the rendered positions and local horizon. Clouds may hide a moon. Explicit site picks and dated Orrery positions are independent. VR starts from a different staged alignment.

Run `CLOUD_MOONS=1 node scripts/check-guide.mjs http://localhost:4396` against the scripted guide preview. Check a portrait round trip as well. Europa should stay in frame as the camera rises and descends.

### From Jupiter’s sky to mutual gravity

Start in Jupiter’s staged cloud flight. In More, choose the inward arrows for Io and Europa or ask Stella “Show the pull between Europa and Ganymede”. The overhead model opens paused. Compare the strongest and weakest pulls, switch pairs, or play the 4:2:1 cycle. Back from this comparison restores a hover at the original cloud location. An ordinary moon visit still runs on flight time.

Ask “How hard are Io and Europa pulling on each other?” or “Which moon raises the strongest tide on Io?” in the clouds. The calculation uses the mean longitudes of the staged inner trio at the time of the question. The overhead illustration takes its own snapshot when requested. It removes the observer’s perspective, tilt and eccentricity and uses the existing JPL mean distances for force ratios. Teal marks compare mutual force. The planets and moons do not respond dynamically to those marks. Callisto is outside this three-moon comparison.

Use the scripted CLOUD_MOONS and XR_CLOUD_MOON checks above for the questions, paused markers and return. Check the inward-arrow icon in More on touch and with a controller. On a worn headset check overhead framing, legibility and comfort on return.

### Accompany Dragonfly over the dunes in VR

At the parked aircraft on Titan, “Fly Dragonfly” leaves you standing on the sand. During the loop, choose the flight icon or say “Follow Dragonfly”. To travel from takeoff, say “Fly with Dragonfly” beside the parked aircraft. Back or “Watch from the dunes” returns to the same spot without restarting the loop. Reduced motion keeps the observer on the ground.

This is an illustrated scout flight. The viewpoint rises with the aircraft but leaves head orientation to the visitor. Select a point on the path to pause there. Drag through time from the stationary view. Run the SCOUT and DRAGONFLY headset check together for stereo pose, timing and return. Check comfort, casting and pausing in a worn headset before drawing conclusions about performance.

### Choose a stop directly

Open the progress dots on a guided route. The pictures appear only in the notes. Hover or focus to identify a stop, select a picture to travel there, or select the current one to close the notes. The 34 small JPEGs in public/scenes/chapters are browser captures of the app’s own chapter links at dd23b834. They preview a scene and do not represent the current clock, observer, or experiment state. The destination retains its observation credits and illustration notes. The separate Pale Blue Dot player keeps its timeline.

On screen or in an XR session ask Stella “List the stops”, “What’s next?” or “Take me to stop three”. Only an explicit destination moves the active route. A paused journey must be resumed before jumping. Room entry and immersive transitions still need the visitor’s own action. No new headset panel.

Use scripts/check-chapter-links.mjs on Vite with BASE_URL and again with TOUCH=1. Set CHAPTERS=1 in the OCEANS checks above on web, VR and room to include itinerary questions, paused attempts, invalid numbers and direct selection. The speech transport and headset poses in those checks are simulated.

In Quest, look down and select Journey notes. Point at a picture for its title, then trigger or pinch to choose it. The gold ring marks the current stop and closes the notes. Back dismisses the current prompt first. When a destination needs full immersion, the room stays visible until the visitor selects the star. The arrow cancels. Notes disappear when the controls fade.

With the scripted guide server running, use `XR_CHAPTERS=1 XR_GUIDE=$BASE_URL node scripts/check-headset.mjs "$BASE_URL"`. Repeat with HAND=1 for pinch or ROOM_GUIDE=1 XR_SPACE=1 to cancel then confirm Kraken Mare. Use XR_CHAPTERS=dance instead for the seven-picture layout and a round trip from resonance to Europa’s ocean. The stereo simulation checks both eyes. Physical reach, casting and sustained headset performance still need a wearer.

### Look up at the rings from Uranus

In Quest VR, select Uranus and the wind icon (under More if needed) or ask Stella “Fly through the clouds of Uranus”. Look above the Sun for the arc of Epsilon. Start flying toward it and watch the strands rise. Turn away and ask “Where are the rings?” for the current direction. Saturn’s cloud flight can give directions to the outer edge of the A ring too.

This staged arrival faces the equator from 30° south. The illustrated bands share the orbit view’s circularized [PDS ring radii](https://pds-rings.seti.org/uranus/uranus_tables.html). Their widths and brightness are exaggerated. The faint outer dust rings are omitted. Cloud height, lighting and speed are artistic. This sky does not show the current season.

Run `WORLD=Uranus XR_CLOUD=1 XR_GUIDE=$BASE_URL node scripts/check-headset.mjs "$BASE_URL"` on the scripted guide server. Repeat with ROOM_GUIDE=1 XR_SPACE=1. The check projects Epsilon into each eye, reads pixel contrast and verifies Stella’s bearing after a head turn. Check headset clarity, thin-line shimmer and voice recognition with a wearer.

### Find the rings again from a browser flight

[Fly through the clouds of Uranus](https://spaceexplorer.tech/planets/uranus?scene=orbit&clouds=1). Look over the cloud tops toward the equator. The default departure shares the staged light and latitude of Quest. With reduced motion the browser opens in a hover. Picking a specific site retains that site. Sun size, ring widths and brightness are enhanced. The source and illustration notes are in the information panel.

Drag away and choose the arc icon under More. “Where are the rings?” gives directions. “Look at the rings” turns the web camera without steering the flight. Both requests also work from Saturn’s clouds. If the rings are nearly edge-on or below the horizon, Stella explains how to reposition. In a headset the visitor always makes the turn.

Run `BASE_URL=http://localhost:4463 node scripts/check-ring-sky.mjs` to sample the projected Epsilon arc before and after changing direction, and check an uninterrupted course on desktop and a stationary reduced-motion touch view. Use `URANUS_SKY=1 node scripts/check-guide.mjs http://localhost:4396` on the scripted guide server. Repeat the Uranus headset test above, the Saturn shadow flight and the Uranus cloud flight checks for mouse and touch.

### Saturn’s shadows above the tiger stripes

Open [Enceladus plumes](https://spaceexplorer.tech/planets/saturn/moons/enceladus?plumes=1) and fly through the jets. Look for the thin line across Saturn and the broader dark bands below it in this south-up view. Tap Saturn or say “Show me the ring shadows”. Tap again, use Back or say “Back to the wide view”. The saved framing returns while the flight keeps its place in time. In VR, turn toward the bright crescent yourself. The tabletop stays a moon model.

Sunlight is staged, not tied to today's date. The shader traces toward the Sun using the shared [Saturn ring radii](https://pds-rings.seti.org/saturn/saturn_rings_table.html) and illustrated opacity. For comparison see [Cassini near equinox](https://science.nasa.gov/photojournal/narrow-band/), when the Sun was much closer to the ring plane, and [Cassini’s ice jets](https://science.nasa.gov/resource/bursting-at-the-seams/). The spray and camera path are artistic reconstructions.

Run `SHOTS=1 node scripts/check-enceladus.mjs http://localhost:4465` against a build. The check enters the detail on desktop and touch, removes only the ring shadow from a paused frame, restores it, compares pixels and returns to the original zoom. Repeat the PLUMES scripted guide and headset checks above. Inspect the shadow contrast and thin rings in a worn headset.

### Stand at the tip of Europa’s sightline

Open the [Io transit](https://spaceexplorer.tech/ar?scene=io-transit) in VR and say “Pause at full transit”, then “Watch from Europa”. In a room choose Go to space first. The land icon enters the view from the tip of the gold cone. Look up from the reddish fractures to find Io against Jupiter’s bands. The moon is in front of Jupiter. The dark patch on the clouds is cast by blocked sunlight and moves separately. Ask “Why are there two shadows?” for a reading of both shadow centers. Say “Resume”, then “Back to the model” or use the up arrow. Changing perspective preserves playback. Replay and pause at full transit deliberately starts again.

The viewpoint is a stationary observation site, with head tracking and no automatic flight. Contact is calculated at the starting position, even if you lean. The sky uses the same two enlarged moons, compressed distances, staged illumination and accelerated time as the model. It does not predict a dated event. The browser version opens on the ice and still includes all four Galilean moons.

Run `IO_CONTACT=1 SHOTS=1 XR_GUIDE=http://localhost:4396 node scripts/check-headset.mjs http://localhost:4396` with a scripted guide server and repeat with ROOM_GUIDE=1. Check both eye directions against the model, the actual ice contrast, the shadow caster during motion and a return with the clock held. Verify comfort, clarity and speech separately on hardware.

### Two shadows from Europa

Open [the crossing on the ice](https://spaceexplorer.tech/?scene=io-transit) or [the model in Quest](https://spaceexplorer.tech/ar?scene=io-transit). In VR ask to watch from Europa. Say “Show me both shadows” during this scene. On the web you can also press V and type it. The replay pauses just after Io clears the edge of Jupiter. The larger shadow belongs to the moon under your feet in this scaled illustration. Ask “Why are there two shadows?” to compare the sightline with incoming sunlight. “Back to the model” and “Watch from Europa” change perspectives without resetting the clock. Resume to see the shadows continue.

Without voice, use the replay-and-pause icon under More to hold Io fully in front of Jupiter. Use the same icon again while held to replay to the two shadows. Both stops use geometry from the observing site. The staging holds the Sun’s direction steady over the crossing, exaggerates sizes and speeds, and starts Ganymede clear of the two shadows. It makes no prediction for a particular date. Turning away or moving from the site can change what is in view.

Run `PAIR=1 BASE_URL=http://localhost:4469 node scripts/check-io-pass.mjs` and repeat with `REDUCED=1` for touch. This removes the two shadow casters in turn from one paused frame and measures which pixels brighten. With the scripted guide, run `IO_CONTACT=1 node scripts/check-guide.mjs http://localhost:4396` and the VR and room checks above.

### Follow a shadow back to its moon

From the [ice](https://spaceexplorer.tech/?scene=io-transit), ask “Show me both shadows”. Tap either dark spot on Jupiter. The view pulls back with the selected path brighter. The narrow blue path goes to Io, the wide one to Europa. The gold cone shows the observer’s view of Jupiter. Use Back or ↓ to return. The selection preserves a pause or ongoing motion. During playback a path disappears when its center ray misses the planet, even while the edge can still graze it. Cinema hides the guides.

In the [Quest model](https://spaceexplorer.tech/ar?scene=io-transit), say “Watch from Europa” in VR, then “Show me both shadows” and “Trace both shadows”. The last request returns to the model at the same instant. The headset can also turn the model with “Show the orbits from above”. The tilt changes the model, never the tracking pose. From the ice in VR, point at a dark patch until a blue ring appears. Squeeze the trigger or pinch to follow that shadow to its moon. “Watch from Europa” clears the highlight and returns to the ice. The room model requires “Go to space” before visiting the ice.

The PAIR checks above tap the two measured pixel centroids and verify the correct light path, exact return and hidden guides. The IO_CONTACT headset checks measure the endpoints and widths against both rendered spheres and check that both footprints face both eyes from the starting pose. The VR simulation checks a miss, trigger and pinch selections, a held position and continued motion. Aim comfort and path visibility still need a physical Quest check.

### Two shadows on Jupiter from Earth

In Sky, say “Show me two shadows on Jupiter”, or find Jupiter and reopen the finder for **Two shadows**. Say “Pause on both shadows” to hear which is which. The same two-dot symbol in the finder holds the pair on screen. “Restore my sky” restores the previous time and speed. Reduced motion starts at the hold.

The telescope searches up to 730 days from the simulation clock for a 100-minute replay from the selected site. It samples Io and Europa near solar alignment and checks the apparent, light-time corrected shadow positions on Jupiter’s oblate cloud surface. The search favors separated shadows well inside the limb, rejects obscuration by a foreground moon and checks solar and Jovian altitudes. It can skip brief or grazing opportunities. Weather, local obstructions, actual cloud detail and telescope optics are outside the model. This is separate from the illustrated view from Europa and from the moons entering Jupiter’s shadow.

The Chicago test checks the [December 15, 2026 overlap reported by Sky & Telescope](https://skyandtelescope.org/astronomy-news/explore-the-shadows-of-jupiters-moons/). For the Greenwich example run `TWINS=1 BASE_URL=http://localhost:4475 node scripts/check-sky-shadow.mjs` on a production build. It measures moving patches and removes each caster separately in a paused phone frame. Run `SKY_SHADOW=1 node scripts/check-guide.mjs http://localhost:4396` with the scripted guide to check identification and restore.

### Share a telescope replay

[Open the two shadows at Greenwich](https://spaceexplorer.tech/?sky=twins&at=2026-12-19T00:19Z). The telescope starts paused. Use the play icon beside Jupiter to watch the whole crossing, pause or resume. At the end, play starts it again. “Which shadow is which?” gives the relative positions when they are distinguishable and paused. “Pause on both shadows” returns to the chosen midpoint.

In the finder, use the chain icon during a two-shadow replay. The link carries only the event’s UTC minute and the type of event. It opens from Greenwich when that view qualifies, otherwise from a fixed grid point on Earth with a nighttime view. The orientation can differ from the original. The finder shows the link’s site and time. The link does not encode personal coordinates, current camera pose, journal entries or tracking tags. If there is no qualifying common viewpoint the copy action is absent. “Restore my sky” leaves the shared replay. The Sky album remains private to the tab.

Run `BASE_URL=http://localhost:4476 node scripts/check-shared-shadows.mjs`. This opens a tagged link, tests the clipboard and the selectable fallback, passes the clean link to a separate mobile context, checks playback and restore, and tries a [second event during Greenwich daylight](https://spaceexplorer.tech/?sky=twins&at=2026-12-15T11:00Z). This is a browser Sky link. The immersive Quest model still stages the view from Europa independently.
