# Explore navigation pilot

Use `/planets/jupiter?pilot=1` for the first session. The flag selects an isolated screen with the existing Explore renderer. Remove the flag to use the normal product. The address describes the starting scene. Refresh restarts the trip.

## Five-minute observation guide

Start without demonstrating gestures. Read each task alone. Ask what the visitor expects before the first flight. Record first action, unassisted success, time to discovery, accidental actions and where help became necessary. The pilot adds no study telemetry.

1. Watch a moon, switch to another, then bring Jupiter back into view. Does the selected body stay easy to identify? Do visitors expect a second tap to take them closer?
2. Choose a landing site on Jupiter. Look straight overhead. Can visitors find their way out without using zoom?
3. Find out what a moon is called without leaving Jupiter. Can they inspect without accidentally flying?
4. Travel to another world, then get back to exactly where you were looking. Does the moving sky make the return feel right?
5. Get far enough away to see the whole planet, then the solar system. Watch for unintended departures during ordinary zoom.
6. Stop time and start it again. How did they find commands? Did the dock vanish too soon?
7. With an adult tester, try a spoken destination if desired. Ask which commands they expected to work and whether activation was apparent. Browser speech recognition may process audio remotely. Typing works without microphone access.

For focus on Europa use `/planets/jupiter?pilot=1&moon=europa`. Append `&land=1` to start on the surface. For a system start use `/planets/jupiter?pilot=1&system=1`. Compare mouse with touch separately. Keep first attempts separate from attempts after coaching.

## Facilitator reference

- Tap a planet or moon to focus. Drag to orbit it. Repeating a tap reveals its actions. Choose Land to descend onto the selected planet site or a preset moon site. Drag to look around, including straight up and down.
- Right-click or hold for 520 ms to inspect. Use the arrow to focus or the downward arrow to land.
- The dock appears briefly on arrival. Tap empty space or press M to recall controls. More includes the system, sunlight, cinema, instant camera changes and exit.
- Pull back with the up arrow, scroll out or pinch inward. From a moon the sequence is surface, moon focus, planet focus and system. Back retraces visits at the current time. Escape dismisses secondary panels first.
- Space toggles motion. C toggles cinema. L lands. V opens voice or typed commands. Try “follow Europa”, “land on Europa”, “focus on Io”, “go back”, “ascend”, “home”, “pause”, “resume” and “sunlight”. The Sun is inspection-only.
- Explore is illustrative. Distances, time, surface relief and apparent sizes are stylized.

## Comparing Jupiter’s moons with Stella

Open Jupiter → Compare tides. Ask “Which one is Europa?” The blue track brightens for five seconds, leaving the clock alone. Say “Follow that one” while it is highlighted, or “Follow the blue one” at any time during the comparison. Back restores the three portraits. Cinema mode keeps the guides hidden.

Ask “Show me one lap of stretching” to count a Ganymede orbit. Watch the gold, blue and violet tracks brighten as their moons widen, four times for Io, twice for Europa and once for Ganymede. Each track uses its moon’s own exaggerated range. Brightness cannot tell you how much heat a moon generates. Switch to circular orbits to see the markers move while the lights stay steady. The optional lighting is local to this lap and its replay. Copy view link shares the phase and count. Ask for the guide again on another device.

## Headset entry and exit

The screen pilot stays on screen. Open `/ar` in the headset browser to choose room AR or immersive VR when supported. The installed app starts at `/ar?launch=app` and requests room AR before the scene downloads. A shared scene such as `/ar?scene=europa-eclipse` keeps the mode choice. The room view shows the shadow on a miniature Europa. VR puts the viewer at the observer’s spot on the ice. Press play to move a shared eclipse.

The star icon **Go to space** enables the same surface visits during a room session. Stay on the marked spot. With Stella connected, select the star and ask “Take me to Kraken Mare”. The first view is stationary. Say “Fly over the waves” to move. **Back to my room** restores the model without ending the conversation. Stepping outside the 45 cm radius during a surface visit ends the visit and restores passthrough.

Run `XR_SPACE=1 ROOM_GUIDE=1 XR_GUIDE=http://127.0.0.1:4324 node scripts/check-headset.mjs` with the scripted guide dev server to test this sequence from the installed app entry point.

For launch diagnostics, open Solar System on a USB-connected Quest with browser debugging available and run `node scripts/read-quest-log.mjs` from the project root. The command reads the latest installed-app launch from the headset, then closes its temporary ADB forward. Treat the output as private. The app keeps the current and three previous launches locally. Open `/ar?log` in the same browser profile to see that history. “Session handed to the scene” confirms WebXR startup. Look for “solar system placed in the room” separately when testing with the headset on. A provisional room placement means the app was still waiting for tracking. If the headset then finds its position before the first controller press, “room aligned to first tracked head pose” records the one-time correction.

For a simulated desk-to-head launch, run `XR_BOOT=1 LATE_TRACKING=1 node scripts/check-headset.mjs http://localhost:4318` against a production preview. This holds back positional tracking past the fallback, turns and shifts the headset, checks Titan in both eyes, steps sideways and exits with the controller.

**Sharing a scene with a headset**

In the screen view, use More → Copy view link. For Titan, Kraken Mare, Europa’s eclipse and Jupiter’s resonance and tide scenes, the copied URL carries the snapshot in its path. The installed app receives only that path. The browser resolves it to the usual query without adding a history step. Use the copy action again to send the view onward. Legacy query links still open on the web.

In the installed room view, a Kraken Mare snapshot opens a raised Cassini coastline with illustrated relief. Back returns to Titan. A Dragonfly inspection opens the model with the selected part. A regular Titan snapshot focuses the moon. Use the browser’s VR option to stand at the saved Titan site. Jupiter comparisons open paused at the shared phase. Back returns to the orbits. The headset always controls the viewing direction.

Try the following with a headset.

1. Launch from the library. Turn before tracking settles and check the system appears in front of you. If startup takes time, try Leave during loading. No new session should appear after exit.
2. Look down to recall controls. Select Jupiter, focus on a moon, then return to the model. Check controller aiming and hand selection separately.
3. Switch from the room to the star field. Let the controls fade, then use the room icon to return. Check that Leave stays within reach. Exit VR and enter room AR on the same page.
4. If testing voice, ask Stella to visit Titan. Leave while the microphone prompt is pending and verify the microphone is released. Voice is optional.

Open `/ar?log` on the same device to read local launch diagnostics. The frame rate request and the measured frame samples are separate. A supported rate does not guarantee the scene sustains it.

### Reproducing startup checks

Run `npm run build`, then `npm run preview -- --port 4318 --strictPort`. In a second terminal run the following checks against that build.

- `XR_BOOT=1 node scripts/check-headset.mjs` checks early launch, delayed tracking, exit, late grants, permission refusal, a failed scene download, retry, and isolation from the main entry and analytics.
- `CHECK_REENTRY=1 node scripts/check-headset.mjs` checks switching from VR to AR, including the room return control.
- `node scripts/check-headset.mjs` exercises the longer controller and hand journeys in both modes. The simulator supplies headset poses and input. Check physical comfort and sustained performance on a device.

Keep the production build in this test. With dynamic loading, sharing the main page’s root mount with the headset bundle can trigger a second app startup that a development server will miss.

## Low flight

On Europa, the Moon and Jupiter, tap the terrain or empty sky and choose Fly. Drag to steer. Pinch inward or scroll out to climb, spread or scroll in to descend. F toggles hover, W/S adjust speed and E/Q raise or lower clearance. Pull back returns to orbit. Time playback is independent. Voice commands include “fly”, “hover”, “higher”, “lower”, “faster” and “slower”.

Replace `land=1` with `fly=1` for a moving start. Reduced motion starts stationary. Europa and the Moon generate terrain along the flight path. A straight heading circles the moon in about 11 minutes 38 seconds at cruise speed, or 5 minutes 49 seconds at maximum speed, assuming steady rendering. Terrain is procedural, not a surveyed map. Jupiter has a moving weather layer with variable visibility.
