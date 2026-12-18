# Stella scene controls

The app implements three explicit, idempotent client tools: `set_earth_tides(enabled)`, `set_constellation_lines(enabled)`, and `set_display_quality(preference)` (`auto`, `smooth`, `detailed`). Tides enabling focuses Earth in Explore/Orrery; Sky and mission replay return an explanation without changing the view. The layer remains the single combined Sun-and-Moon effect. Constellation lines require Orrery/Sky. Display quality cannot reconstruct missing terrain or guarantee frame rate.

Scene context follows manual and voice changes, including partial Voyager coverage, enhanced sky brightness, focused illustrative spacing, current toggles, and compact-screen limitations. Session startup includes the current mode, date/rate, and Sky observer location; snapshots refresh every ten seconds while connected in a realistic mode, and immediately for mode/rate/location changes. Context is descriptive, not pixel inspection. The tide model does not depict friction, lunar recession, or coastal predictions.

Existing time tools now reject Explore and invalid/non-finite rates. Sun peeling reports unavailable in compact/cinema views and Sky. Orrery mission requests invoke the actual replay path; unsupported names are rejected, and voice wording no longer calls the procedural path live telemetry.

## Readback on December 16, 2026

The Solar System Explorer Guide had 15 attached client tools. The agent’s ID list and prompt matched the tracked configuration before the local prompt edits on this date. Reading each tool by ID confirmed the four navigation actions, mission tracking, Sun layers, view mode, time and speed, Earth tides, constellation lines, display quality, both Rubin actions and Earth’s companion. This supersedes the September 12-tool rollout notes.

The account tool list had no additional pages and contained neither `explore_scene` nor `get_astronomy_news`. Both were added on December 18. The browser and headset can also recognize supported requests directly from user transcripts and send Stella scene updates. The headset supplies one dated report at a time without opening a panel. A subsequent turn or disconnect suppresses a late report. Direct transcript handling depends on receiving the transcript and cannot guarantee the timing of a live spoken response.

## Sharing a telescope detail on screen

Open Orion or the Galactic center from Explore scenes, or say “open the telescope archive”. Use the fading side arrows, Page Up and Page Down, or “next photo” and “previous photo” to browse all four images. At minimum zoom, a horizontal swipe at the edge moves to the next image. Zoomed gestures pan the current image. The archive remembers each framing during a visit. Each photo has its own source and sky map, independent of an opening news story.

Run `node scripts/check-photo-browser.mjs` for the rendered archive round trip, including a deliberately delayed download.

Zoom the image with the wheel or a pinch, then open Map sources and choose the link icon. The image permalink and copy button include the frame center and magnification. A different screen shape can crop the edges or zoom in further to keep the subject centered. Links omit the surrounding news and session state. Back preserves the photo frame while showing the chart. Reopen with the ring or “back to the image”. Home resets the active view.

Run `node scripts/check-atlas-detail.mjs` against the preview for mouse and touch frame comparisons. Run `ATLAS_DETAIL=1 node scripts/check-guide.mjs` with the scripted Stella server for the spoken round trip.

## Telescope photos in AR and VR

From the overview, select the camera icon or say “open the telescope archive”. This also works when reports have aged out or the feed is unavailable. Browse with the chevrons or ask for “next photo”. A direct request such as “show me the Hubble image of the Orion Nebula” must match the instrument and subject. Select any detail for 3× magnification, hold and drag across the print, then select again to zoom out. The crosshair highlights a landmark where available. The info icon shows the full credit. Back returns to the model.

Run `ARCHIVE=1 node scripts/check-headset.mjs` against the built preview for controller navigation in stereo AR and VR without the feed or a conversation. Add `XR_GUIDE=http://localhost:4324` for direct requests with scripted Stella.

Ask “What’s new in space today?”, “Yesterday’s Hubble news” or “Any news about Mars this week?” The reader and headset use NASA publication days in UTC, independently of simulation time. This week begins Monday. The last seven days include today. “What about yesterday?” keeps the same subject and searches the same feed snapshot. “All stories” clears both filters. Distinguish an unavailable feed from a search with no matches. The feeds cover a limited selection of NASA reports.

Ask for “news about supernovae”, “news about the Northern Coalsack” or “Roman news”. Only a matching NASA release in the current feed can offer its telescope photograph. Say “show me the image”. The image floats in front of the viewer at a comfortable reading distance, with a title underneath and credits in the info icon. It is a flat enlargement. Select any detail to magnify it three times, then select again to return. Flight stops in a hover when opening a photograph.

Ask “where is the supernova?”, “show me the first globule” or “where is Sagittarius A star?” in the matching image. The ring marks a direction or visual landmark. Roman shows surrounding stars and dust. Say “back to the story” for the same report, or “back to the model” to dismiss the photo.

The December 2026 live-feed integration check is `PHOTOS=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` with the local scripted conversation server. Add `ROOM_GUIDE=1` for AR. The three reports age out of the 30-day feed, so the live check needs those releases present. The exact-match and unsupported-release unit tests use local fixtures.

## Checking the guide before release

Run `node --env-file=.env.local scripts/voice/check-stella.mjs` with the agent read key in `ELEVENLABS_AGENTS_API_KEY` and the intended `VITE_ELEVENLABS_AGENT_ID`. It only reads the agent, registry and individual tool definitions. It compares the staged prompt, attachments and client contracts. A nonzero exit reports mismatches or a failed read. An unattached definition and an absent definition require different follow-up. Keep private exports and credentials out of the repository.

On December 18, 2026 the live main branch received the reviewed prompt, `explore_scene` and `get_astronomy_news`. Readback confirmed all 17 attached tools matched their tracked definitions. The original 15 attachments and unrelated settings were preserved. The new scene choices include Earth's day and night sides, Sky from a marked point, inspecting Dragonfly and returning to it.

Run `STELLA_TOOLS=1 node scripts/check-guide.mjs` with the scripted agent dev server to exercise these client actions directly. This checks the rendered app without transcript shortcuts. The check does not establish whether the live agent chooses the tool or speaks the expected answer.

### Filtered NASA tool calls

`get_astronomy_news` accepts optional `topic`, `period` and `headlines`. For example, use `{"topic":"Mars","period":"yesterday","headlines":true}` to offer the matching stories in publication order. Periods use the current UTC calendar even in a historical Orrery. Topics are matched locally against known astronomy subjects. The feed request carries no topic or transcript. Unknown subjects require clarification. An empty result means no matching item in the available feed.

Run `NEWS_TOOL=1 node scripts/check-guide.mjs` with the scripted server. In the combined headset checkout run `NEWS_TOOL=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` and repeat with `ROOM_GUIDE=1`. The fixture mixes topics and dates. The tests invoke the tool directly and check the selected article or spoken choices. Verify both clients before enabling the new schema.

## Scoped deployment

1. Release and verify the browser and headset handlers before attaching new tools. Use the shared space-content playbook.
2. Read the live agent again, verify the individual tool definitions, and reconcile any intervening changes. Only add canonical IDs to the tracked list after verifying the new definitions on the server. Do not attach unrelated account tools.
3. Rehearse with `node --env-file=.env.local scripts/voice/check-stella.mjs --candidate`. This reads the live settings, merges the reviewed prompt and attachments in memory and checks the result against the registry. It makes no writes. It reports the planned changes and fails if a required definition is missing, mismatched or unattached in the candidate. Recheck the live state separately without the flag. A successful rehearsal does not confirm that the update was deployed.
4. Run `node scripts/voice/prepare-stella-update.mjs FRESH_BASELINE.local CANDIDATE.local` with a fresh private agent export and an unused output path. Compare the candidate with the export. Only the intended prompt text and reviewed attachments should change. The minimal tracked configuration omits private settings and is unsuitable for upload.
5. After an authorized scoped update, read back the agent and tools and compare the preserved settings, prompt, names, schemas and IDs. Verify live speech separately from the scripted browser and headset checks.

## Local commands and live conversations

Press V in immersive exploration to type a request or choose Listen once where the browser supports dictation. The command box and Stella use the same flight actions for site selection, lenses, alignment, pause, resume, and flight. Short names such as “Kraken Mare” work in the command box. In conversation, use an explicit request such as “Show me Kraken Mare”. A question such as “How deep is Kraken Mare?” leaves the camera in place. Browser dictation only supplies text. It does not answer questions.

Run `node scripts/check-pilot-commands.mjs` against the built preview on port 4318 for the typed and simulated dictation paths. Run `node scripts/check-guide.mjs` against a local Vite dev server on port 4324 with `VITE_ELEVENLABS_AGENT_ID=local-scripted-session` for the simulated conversation path. Neither check exercises microphone permissions, live transcription or the hosted agent.

## Named stops in the Jupiter illustration

“Show me Io and Europa lining up” can start from the overview or another scene. From inside the model, the same request advances the existing phase to the next matching event. The buttons for next alignment and replay remain local to the model.

On screen, “Compare the moons’ tides” opens [Io, Europa and Ganymede together](http://localhost:4318/?scene=tide-lineup). Ask “Which moons are stretching right now?” for a snapshot of all three. Follow the colored dots through one violet lap. In this model Io flexes four times, Europa twice and Ganymede once. Compare the rhythm only. The portraits use equal reference sizes, fixed lighting and independently magnified deformation. “Compare circular orbits” keeps the dots moving during playback while each shape holds steady. Drag sideways to scrub, hold a portrait to identify it, or tap to follow it in orbit. Back returns to the comparison. In AR and VR, ask for the same comparison or use the three-circle icon in Jupiter’s resonance view. Aim at a globe and hold the trigger while sweeping sideways to scrub. Select a globe to follow, then use Back to return to the three moons. Another Back shows their orbits. The dashed guides use the reference sphere’s apparent limb for each eye.

For a moving comparison, ask Stella to show [Io’s tides](http://localhost:4318/?scene=io-flex), [Europa’s tides](http://localhost:4318/?scene=europa-flex) or [Ganymede’s tides](http://localhost:4318/?scene=ganymede-flex). Tap the inset moons to switch focus. Drag violet Ganymede through a lap. On the oval tracks the model shows four cycles of flexing on Io, two on Europa and one on Ganymede. The dashed sphere has the same volume as the selected moon. Each shape change has its own magnification, so compare timing only. Switch to circles to see what happens when each moon stays the same distance from Jupiter.

These local links stage an approach and hold the scene. Reduced motion opens directly at the stop. The angles and time are illustrative and independent of the Orrery date.

- [Europa opposite Io and Ganymede](http://localhost:4318/?scene=resonance&alignment=opposite-sides)
- [Io with Europa](http://localhost:4318/?scene=resonance&alignment=io-europa)
- [Europa with Ganymede](http://localhost:4318/?scene=resonance&alignment=europa-ganymede)
- [Io closest to Jupiter](http://localhost:4318/?scene=io-flex&alignment=io-near)
- [Io farthest from Jupiter](http://localhost:4318/?scene=io-flex&alignment=io-far)


## Comparing the moons’ mutual pull

On screen, [focus Europa at a held conjunction](http://localhost:4318/?scene=resonance&follow=europa&pace=0.5&viewpoint=1,0,0,1,1,8,0,0,0), then choose Land on Europa in More. Landing from the resonance scene on Io, Europa or Ganymede keeps the same cycle, orbit shape, pause and rate. Compare “Which moons are lining up?” with “Which moons are up?” The first checks orbital geometry around Jupiter. The second checks the site's horizon and intervening disks. Topography can still hide a moon. Pull back to see the exaggerated tidal distortion. The terrain stays rigid. Ordinary Explore landings and the separate Io transit keep their own sky models.

Try “Slow the moons down” during flight to change the orbital rate independently of travel. More → Copy view link opens a stationary, paused view with the same cycle and resume speed. Run `CYCLE=1 node scripts/check-shared-sky.mjs` against the preview to compare the descent, shared sky, resume and return to orbit.

Ask “Show me Io and Europa on opposite sides of Jupiter”, then “How hard does Europa pull on Io?” Ask “Align Io and Europa” and repeat the question. Visitors can also open More in the resonance overview and choose the icon with a moon on each side of Jupiter. Next alignment brings Io and Europa together.

Stella samples the drawn angle at the time of the question. The estimate puts the two moons on circles at [JPL JUP365 mean orbital radii](https://ssd.jpl.nasa.gov/sats/elem/) and compares their mutual force to the same pair on opposite sides using [Newton’s inverse-square law](https://science.nasa.gov/learn/basics-of-space-flight/chapter3-3/). For Io and Europa the same-side estimate is about 19 times as strong. The model exaggerates eccentricity and compresses distances on screen. The ratio does not predict heating, deformation or the force at a particular date.

## Look around from the Galilean moons

In [the ice view](http://localhost:4318/?scene=europa) or [the Io transit](http://localhost:4318/?scene=io-transit), ask “Where is Io?” or “Which moons are above the horizon?” Use the command field with V for the same local reading. “Look at Ganymede” turns once from the current site. “Look at Jupiter” turns back. Dragging takes over the camera.

From [Io](http://localhost:4318/planets/jupiter/moons/io?scene=orbit), [Ganymede](http://localhost:4318/planets/jupiter/moons/ganymede?scene=orbit) or [Callisto](http://localhost:4318/planets/jupiter/moons/callisto?scene=orbit), tap the globe, choose Land, and ask “Where is Europa?” or “Look back at Jupiter.” Fly and hover work from the same site. More → Copy view link saves the local orientation, height and lens. A flight opens in hover. The other moons and sunlight can have different phases on arrival. The staged Io transit has its own link.

Readings use the illustrated disks of the other three large moons and the horizontal plane at the observer. They account for Jupiter or another large moon covering a disk. Ridges and lighting can still obscure it. Bearings are relative to the current heading. These accelerated, enlarged views are independent of the Orrery date.

The terrain is generated, with heightened relief and reflected light for legibility. The visual references are NASA’s [volcanic plains of Io](https://science.nasa.gov/photojournal/volcanic-plains-of-io-near-galai-patera/), [Ganymede’s contrasting terrains](https://science.nasa.gov/jupiter/jupiter-moons/ganymede/facts/) and [Callisto’s impact landscape](https://science.nasa.gov/jupiter/jupiter-moons/callisto/facts/). Io’s glowing fissures have no measured coordinates. Juno infrared observations are available separately in the heat map.

## Galilean moon flights on screen

“Fly over Io”, “show me the grooves on Ganymede” and “fly across Callisto” open `?scene=io-plains`, `?scene=ganymede-grooves` and `?scene=callisto-basin`. Each link starts at a chosen viewpoint. Reduced motion starts in hover. Wait for the flight status before describing movement. “Hover” and “start flying” change movement at the current site. “Look at Io” from another moon turns the camera locally.

These are artist’s impressions. From Io, “show me Io’s hot spots” switches to historical Juno observations in orbit. Never identify an illustrated fissure with a measured site. In VR, the four Galilean landscapes open in hover, including when requested through “another scene”. “Start flying” captures the current horizontal heading. Turn your head freely, hover, then start again to set a new bearing. “Where is Jupiter?” uses the tracked head and current model geometry. “Go back to orbit” returns to the floating model. Room AR keeps the tabletop view.

In VR, focus Io, Europa or Ganymede in the 4:2:1 illustration. Choose the landing icon or ask “Land on Europa”. The same orbital clock drives the sky. “Pause the moons” holds that clock and “hover” stops flight. Return to the model to see stretching and the orbit guides. “Take me back to my spot” restores the last hover. Choose an arbitrary point in ordinary orbit view. In the resonance model, selecting a light on Io still inspects Juno data. AR keeps the model on the tabletop.

For a controller round trip run `IO_ONLY=1 CYCLE_SITE=europa node scripts/check-headset.mjs` against the built preview. Repeat with `io` and `ganymede`. For the scripted Stella check run `CYCLE_SITE=europa XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs`. Both use an emulated stereo device.

Run `MOON_SITE=1 XR_GUIDE=http://localhost:4324 node scripts/check-headset.mjs` against the local scripted server for the four stereo views, head turns, controller selection, flight, hover and return.

Run `MOON_FLIGHTS=1 node scripts/check-guide.mjs` against the scripted local conversation server to check the requests, scene links, flight controls and return to the Juno map.

For the built preview, run `MOON_CONTROLLER=1 node scripts/check-headset.mjs`. It focuses Jupiter, picks the nearest of the four moons, opens the surface in VR, starts flight from the icon, stops on an empty trigger press, then returns to the model. Room AR must leave the surface action out. The simulation supplies two eye poses and controller input. Check comfort, ground stability and frame pacing separately on physical hardware.

### Choose a moon viewpoint in VR

Focus Europa, Io, Ganymede or Callisto in the ordinary floating model. Select a point on the focused globe to mark the rotating surface. The gold ring stays attached to that location. “Can I see Jupiter from there?” and “Which moons can we see from there?” sample the illustrated sky at the mark while the visitor remains in orbit. Local terrain may block a sightline. The moons continue moving.

Choose the highlighted land icon or say “land here” to hover over the mark. Returning to orbit saves the current position, clearance and horizontal bearing. “Take me back to my spot” restores the view in hover even after a flight or a change in the tracked head position. Picking a new location replaces the mark. Changing focus or leaving VR clears it. The up arrow on the globe returns to Jupiter. The Juno hot-spot overlay retains its own measurement selection.

The landscape illustrates the moon’s terrain types. A chosen point matches the rotating globe coordinates, without implying a surveyed reconstruction of the feature under the pointer.

### Find Jupiter on the horizon

Start from an ordinary orbit view of Io, Europa, Ganymede or Callisto on screen or in VR. “Find a spot with Jupiter on the horizon” marks a site and waits. Desktop and phone prefer the sunlit limb. VR favors the side facing the viewer. The calculation places Jupiter’s center in the observer’s horizontal plane using the illustrated orbit, terrain height and camera clearance. Ridges can obscure the lower part of the disk.

“Can we see Jupiter from there?” and “Which moons are visible from that spot?” work for manual picks as well. They sample the current model without changing the camera or stopping time. “Land here” is a separate instruction. On screen, More → Copy view link saves the camera, landing site, positions of the planets and Jupiter’s moons, and Jupiter’s rotation. Copying leaves the sender in motion. The recipient opens in hover with the illustrated sky paused. “Resume” advances the sky without launching the viewer. “Start flying” controls travel independently. This is a moment in Explore, without a date or a real observer location. Older links without orbital angles keep their original behavior.

Run `SHOTS=1 node scripts/check-shared-sky.mjs` to compare the WebGL image at the moment the app copies a link with the frame in a new page, then check pause and resume. The test intercepts clipboard writes locally.

Use `node scripts/check-horizon-sites.mjs` against the built local preview for desktop, touch, reduced motion and share-link checks. Use `HORIZON=1 node scripts/check-guide.mjs` for the local scripted conversation check.

### Dragonfly components

At [Titan’s dunes](http://localhost:4318/?scene=titan), wait for touchdown, then tap the vehicle or ask “Inspect Dragonfly”. Hold or right-click the round antenna, a rotor assembly or a landing skid. Hold the same assembly again to clear it. A tap returns to the observer. Copy view link preserves the highlighted part and camera angle.

On screen and while inspecting the vehicle or its miniature in a headset, try “Show the rotors”, “Highlight the antenna”, “What does that do?” and “Clear highlight”. These use the local transcript and the model’s actual assembly indices. The guide color is illustrative. Questions about flight and communications preserve the view. The antenna arm and rotors stay parked. The explanation draws on NASA’s [lander assembly update](https://science.nasa.gov/blogs/dragonfly/2026/07/09/nasas-dragonfly-clears-key-tests-as-titan-rotorcraft-takes-shape/) and [flight overview](https://science.nasa.gov/svs/nasa-science-live-nasas-next-new-frontiers-mission-special-edition/).

## Nearby scenes during a flight

In the on-screen Jupiter and Titan experiences, “Show me nearby scenes” opens a row of previews and a close button. At Kraken Mare the row offers four coastal passages. More shows the same choices alongside the flight controls. Hover or hold a thumbnail to identify it and preview available motion. Release after a hold to stay put, or tap to visit.

While the choices are visible, Stella can act on a transcript such as “open the second one” using the current left-to-right order. “Go back” closes the choices before leaving the scene. This uses the browser transcript handler and requires no new remote tool.

### Nearby scenes in a headset

On the Jupiter or Titan model, look down and select the folded map, or ask “Show me nearby scenes”. Point briefly to reveal a name. Select a preview or say “open the second one”. “Go back” dismisses an open preview row. A level gaze lets it fade. Session exit and the active microphone remain available. On the tide comparison the previews follow the same left-to-right order as on screen. A paused comparison stays at the same phase when you follow a moon and return.

Room AR keeps Titan exploration on the model, with Cassini radar, a wavelength switch and the Dragonfly miniature. Select the star icon **Go to space** to enable surface visits in the same call. The browser’s VR entry also supports those visits. On Kraken Mare the map shows four passages, and a jump opens a stationary view. Use Previous viewpoint to return.

Run `XR_NEARBY=1 node scripts/check-headset.mjs` against the local production preview for controller navigation in both modes. For scripted transcripts add `XR_GUIDE=http://localhost:4324` against a dev server using the local scripted session ID, and set `ROOM_GUIDE=1` for the AR run.

## Comparing mutual gravity in Jupiter’s 4:2:1 view

In the orbit overview say “show me gravity arrows” or “show me the pull between Europa and Ganymede”. The default pair is Io and Europa. “Hide gravity arrows” clears the markers. The same choices work via typed commands on screen. Use the inward arrows under More or on the headset toolbar to toggle the default pair. The overview’s Copy view link preserves the selected pair.

With the guide visible, ask “show me the weakest pull” and “show me the strongest pull”. The outward and inward arrow buttons do the same thing. Each command moves forward to the chosen geometry and holds there. Reduced motion jumps straight to it. At either stop ask “How hard are they pulling on each other?” or “How far apart are they?” An explicit pair of names takes priority. Hiding the arrows clears the reference for “they”.

Try the same experiment with Io and Ganymede. Their closest directions can fall between the regular gold alignments, which only mark neighboring pairs. The guide solves for the selected pair’s angle on the illustrated tracks. The two markers use equal force magnitudes. They brighten with increasing attraction and narrow to crescents at small apparent gaps. Compare one pair across angles. Each pair has its own maximum. The illustration uses the displayed angular separation and [JPL mean orbital radii](https://ssd.jpl.nasa.gov/sats/elem/) on circles. Its inverse-square estimate excludes tidal gradients, feedback on the staged orbits and internal heating.
