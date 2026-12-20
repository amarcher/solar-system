import { expect, it } from 'vitest';
import { eclipseSideRequest, returnSkyRequest, cloudRequest, createTurnGuard, earthRequest, guideRequest, keepView, nearbyRequest, titanRequest } from './guideRequests';
it.each([
  ['Show me the eclipse from the Moon', 'eclipse'],
  ['Can we watch a lunar eclipse from Tycho crater?', 'eclipse'],
  ['Show me Jupiter from Europa', 'europa'],
  ['Can we land on Europa?', 'europa'],
  ['Take us to Europa’s ice', 'europa'],
  ['Show me Io’s volcanic plume', 'io-plains'],
  ['Show me the plume on Io', 'io-plains'],
  ['Fly over Io', 'io-plains'],
  ['Show me Io’s lava flows', 'io-plains'],
  ['Stella, can we fly across Ganymede?', 'ganymede-grooves'],
  ['Show us the grooves on Ganymede', 'ganymede-grooves'],
  ['Fly over Callisto’s craters', 'callisto-basin'],
  ['Show me the surface of Callisto', 'callisto-basin'],
  ['Show me Io’s volcanoes', 'io-heat'],
  ['Can we see the hot spots on Io?', 'io-heat'],
  ['Land on Titan', 'titan'],
  ['Land beside Dragonfly', 'titan'],
  ['Stella, could we land next to Dragonfly on Titan?', 'titan'],
  ['Fly over Kraken Mare', 'kraken'],
  ['Can we skim Titan’s methane sea?', 'kraken'],
  ['Fly us across the liquid methane waves on Titan', 'kraken'],
  ['Compare tides', 'tide-lineup'],
  ['Moons in resonance', 'resonance'],
  ['Show us Jupiter’s moons in resonance', 'resonance'],
  ['Stella, can you show me the methane seas on Titan?', 'kraken'],
  ['I’d love to see Kraken Mare', 'kraken'],
  ['Show me how Jupiter’s moons influence one another', 'resonance'],
  ['Stella, could we see how Ganymede and Europa affect each other?', 'resonance'],
  ['Show the gravitational pull between Io and Ganymede', 'resonance'],
  ['Show me the resonance of Io and Europa', 'resonance'],
  ['What’s new in space?', 'news'],
])('recognizes %s', (phrase, result) => expect(guideRequest(phrase, false)).toBe(result));
it.each([
  'How do Jupiter’s moons influence one another?',
  'Tell me how Io and Europa affect each other',
  'Don’t show me the gravity between Io and Europa',
  'Show me how the moons affect each other',
  'Show me the gravity between Io and Callisto',
  'Don’t land on Titan',
  'Don’t fly over Kraken Mare',
  'Could Dragonfly fly over Kraken Mare?',
  'Tell me about moons in resonance',
  'Are the moons in resonance?',
  'Fly over the sea',
  'Land beside Dragonfly then fly over Kraken Mare',
  'Do not fly over Io',
  'What are the grooves on Ganymede?',
  'Look at Callisto',
  'Fly over Io then Callisto',
  'Show me Io',
  'What is a lunar eclipse?',
  'Show me a solar eclipse from Earth',
  'Show me the next lunar eclipse in 2030',
  'Show me the next lunar eclipse',
  'Show me Europa',
  'How thick is Europa’s ice?',
  'Did Huygens land on Titan?',
  'Show me Jupiter then land on Titan',
  'If we land on Titan what would we see?',
  'Tell me about Kraken Mare',
  'Start flying',
])('keeps position for %s', (text) => expect(guideRequest(text, false)).toBeUndefined());
it('ignores the redundant remote flight during a locally handled request only', () => {
  const turn = createTurnGuard();
  turn.begin(guideRequest('land on Titan', true));
  expect(turn.duplicate('navigate_to_moon')).toBe(true);
  turn.begin(guideRequest('take me to Europa', true));
  expect(turn.duplicate('navigate_to_moon')).toBe(false);
});

it('treats a comparison as an explicit action inside the experience', () => {
  expect(guideRequest('Stella, can you make the orbits circular?', true)).toBe('circular');
  expect(guideRequest('Compare circular orbits', false)).toBeUndefined();
  expect(guideRequest('What would happen if the orbits were circular?', true)).toBeUndefined();
  expect(guideRequest('Restore eccentric orbits.', true)).toBe('eccentric');
});

it('only treats a deliberate local landing request as touchdown', () => {
  expect(guideRequest('Land here', true)).toBe('touchdown');
  expect(guideRequest('Please set us down here', true)).toBe('touchdown');
  expect(guideRequest('Land here', false)).toBeUndefined();
  expect(guideRequest('Could Dragonfly land here?', true)).toBeUndefined();
});

it.each([
  ['Stella, can we get closer on that?', 'closer'],
  ['Zoom out please', 'farther'],
  ['Show me the landscape', 'wide'],
  ['Use the natural lens', 'natural'],
  ['Can we see this telescoped?', 'telescope'],
  ['Switch to telephoto', 'telephoto'],
])('adjusts framing only during exploration for %s', (phrase, request) => {
  expect(guideRequest(phrase, true)).toBe(request);
  expect(guideRequest(phrase, false)).toBeUndefined();
});
it.each([
  'Do not zoom in',
  'Why is Io closer?',
  'Tell me about the telescope',
  'Should I use the telephoto lens?',
  'Go back',
  'Take me closer to Io',
  'Zoom out then show me Titan',
])('leaves framing alone for %s', (text) => expect(guideRequest(text, true)).toBeUndefined());
it('requires a deliberate request for a shoreline approach', () => {
  for (const request of [
    'Take me to the shore',
    'Can we approach the bank?',
    'Stella, show us the waterline.',
  ]) {
    expect(guideRequest(request, true)).toBe('shore');
    expect(guideRequest(request, false)).toBeUndefined();
  }
  for (const phrase of ['Is that a shore?', 'Never take me to the shore', 'Show me the bank and fly away'])
    expect(guideRequest(phrase, true)).toBeUndefined();
});

it('turns only on a direct request for the parent from its moon', () => {
  expect(guideRequest('Stella, can we look at Jupiter?', true, 'jupiter')).toBe('look-parent');
  expect(guideRequest('Face Earth', true, 'earth')).toBe('look-parent');
  expect(guideRequest('Show me Earth from here', true, 'earth')).toBe('look-parent');
  for (const text of ['Why look at Jupiter?', 'Don’t look at Jupiter', 'Look at Earth', 'Look at Jupiter then fly'])
    expect(guideRequest(text, true, 'jupiter')).toBeUndefined();
  expect(guideRequest('Look at Jupiter', true)).toBeUndefined();
  expect(guideRequest('Look at Jupiter', false, 'jupiter')).toBeUndefined();
  expect(guideRequest('Show me Jupiter from Europa', true, 'jupiter')).toBe('europa');
});

it.each([
  ['Stella, can we look to the left?', 'look-left'],
  ['Look right', 'look-right'],
  ['Look behind us', 'look-behind'],
  ['Look straight ahead', 'look-ahead'],
  ['Fly a little lower', 'lower'],
  ['Go higher', 'higher'],
  ['Speed us up', 'faster'],
  ['Slow down', 'slower'],
])('recognizes flight control %s in immersive scenes', (text, control) => {
  expect(guideRequest(text, true)).toBe(control);
  expect(guideRequest(text, false)).toBeUndefined();
});

it.each(['Go back', 'Turn right', 'Speed up time', 'Why fly lower?', 'Never look behind us', 'Look left then land'])(
  'does not infer flight changes for %s', (text) => expect(guideRequest(text, true)).toBeUndefined(),
);

it('distinguishes a change of viewpoint from lens, history and transit requests', () => {
  for (const text of ['Show me this from orbit', 'Can we see it from above?', 'Take us back up to orbit']) {
    expect(guideRequest(text, true)).toBe('orbit');
    expect(guideRequest(text, false)).toBeUndefined();
  }
  for (const text of ['Take me back to my spot', 'Back to where I was standing', 'Return to the surface']) {
    expect(guideRequest(text, true)).toBe('return-site');
    expect(guideRequest(text, false)).toBeUndefined();
  }
  for (const text of ['Go back', 'Why go to orbit?', 'Don’t take me back to my spot', 'Return to orbit then land'])
    expect(guideRequest(text, true)).toBeUndefined();
  expect(guideRequest('Show me this from orbit', true, undefined, true)).toBe('transit-above');
  expect(guideRequest('Zoom out', true)).toBe('farther');
  const turn = createTurnGuard();
  for (const request of ['orbit', 'return-site'] as const) {
    turn.begin(request);
    expect(turn.duplicate('go_back')).toBe(true);
    expect(turn.duplicate('explore_scene')).toBe(true);
  }
  turn.begin();
  expect(turn.duplicate('go_back')).toBe(false);
});

it('keeps fact questions and refusals separate from directions', () => {
  for (const request of ['Why is Io volcanic?', 'How far is Saturn?', 'Tell me about the Sun',
    'Stella, please don’t take me to Mars.', 'Did Huygens land on Titan?']) {
    expect(keepView(request)).toBe(true);
  }
  for (const request of ['Show me Saturn', 'Go back', 'Take me to Io', 'What is Europa and can you show me it?'])
    expect(keepView(request)).toBe(false);
  const guard = createTurnGuard();
  guard.begin('stay');
  for (const name of ['navigate_to_sun', 'navigate_to_moon', 'explore_scene', 'go_back', 'switch_view_mode'])
    expect(guard.duplicate(name)).toBe(true);
  guard.begin();
  expect(guard.duplicate('navigate_to_sun')).toBe(false);
});

it('only interprets unqualified wavelengths in the Titan close-up', () => {
  expect(titanRequest('Stella, could we see Titan in infrared?', false)).toBe('titan-infrared');
  expect(titanRequest('Show me Titan’s surface in infrared', false)).toBe('titan-infrared');
  expect(titanRequest('Switch back to visible light', true)).toBe('titan-haze');
  expect(titanRequest('Look beneath the haze', true)).toBe('titan-infrared');
  expect(titanRequest("Show me what's under Titan's haze", false)).toBe('titan-infrared');
  expect(titanRequest("What's under Titan's haze?", true)).toBeUndefined();
  expect(titanRequest('Bring the haze back', true)).toBe('titan-haze');
  expect(titanRequest('Show me Titan’s haze', false)).toBe('titan-haze');
  expect(titanRequest('Switch to infrared', false)).toBeUndefined();
  for (const text of ['How does Titan look in infrared?', 'Don’t show me Titan in infrared',
    'Show me Io in infrared', 'Show me Titan in infrared then land', 'Why is Titan orange?'])
    expect(titanRequest(text, true)).toBeUndefined();
});

it('opens choices only on a direct request and ignores a second navigation for that turn', () => {
  expect(nearbyRequest('Stella, can we see the nearby scenes?')).toBe(true);
  expect(nearbyRequest('Open scene choices')).toBe(true);
  expect(nearbyRequest('Show me those choices')).toBe(true);
  for (const text of ['Don’t show me nearby scenes', 'What are nearby scenes?', 'Open nearby scenes then land'])
    expect(nearbyRequest(text)).toBe(false);
  const turn = createTurnGuard();
  turn.begin('nearby');
  expect(turn.duplicate('navigate_to_moon')).toBe(true);
  expect(turn.duplicate('go_back')).toBe(true);
  turn.begin();
  expect(turn.duplicate('go_back')).toBe(false);
});

it('recognizes explicit playback requests within immersive scenes', () => {
  expect(guideRequest('Stella, show me this in slow motion', true)).toBe('half-speed');
  expect(guideRequest('Slow the moons down', true)).toBe('moons-slower');
  expect(guideRequest('Play it at double speed', true)).toBe('double-speed');
  expect(guideRequest('Back to normal speed', true)).toBe('normal-speed');
  expect(guideRequest('Do the moons move at normal speed?', true)).toBeUndefined();
  expect(guideRequest('Slow motion', false)).toBeUndefined();
});

it('turns to a hemisphere only for direct Earth requests', () => {
  expect(earthRequest('Stella, could we see Earth at night?', false)).toBe('earth-night');
  expect(earthRequest('Show me the city lights on Earth', false)).toBe('earth-night');
  expect(earthRequest('Show me Earth’s day side', false)).toBe('earth-day');
  expect(earthRequest('Take me back to the sunlit side.', true)).toBe('earth-day');
  expect(earthRequest('Switch back to the sunlit side', true)).toBe('earth-day');
  expect(earthRequest('Show me the night side', false)).toBeUndefined();
  for (const text of ['Why is Earth dark at night?', 'Don’t show me Earth at night',
    'Show me the dark side of the Moon', 'Show me Earth at night and land'])
    expect(earthRequest(text, true)).toBeUndefined();
  const turn = createTurnGuard();
  turn.begin('earth-night');
  expect(turn.duplicate('navigate_to_planet')).toBe(true);
  turn.begin();
  expect(turn.duplicate('navigate_to_planet')).toBe(false);
});

it('requires a focused giant and a deliberate request to fly through clouds', () => {
  expect(cloudRequest('Can we fly through the clouds?', 'uranus')).toBe('fly');
  expect(cloudRequest('Fly through Saturn’s clouds', 'saturn')).toBe('fly');
  expect(cloudRequest('Take me over the clouds on Neptune', 'neptune')).toBe('fly');
  expect(cloudRequest('Fly through the clouds', 'europa')).toBeUndefined();
  expect(cloudRequest('Fly through the clouds on Neptune', 'jupiter')).toBeUndefined();
  expect(cloudRequest('Do not fly through the clouds', 'jupiter')).toBeUndefined();
  expect(cloudRequest('What would it look like to fly through the clouds?', 'saturn')).toBeUndefined();
});

it('only interprets a direct marked-sky command on focused Earth',()=>{
  expect(earthRequest('Stella, show me the sky from there.',true)).toBe('earth-site');
  expect(earthRequest('Can we see the night sky from that spot?',true)).toBe('earth-site');
  expect(earthRequest('What would we see in the sky from there?',true)).toBeUndefined();
  expect(earthRequest('Show me the sky from there',false)).toBeUndefined();
  const turn=createTurnGuard();
  turn.begin('earth-site');
  expect(turn.duplicate('switch_view_mode')).toBe(true);
});

it('returns to the observing site only on a deliberate request', () => {
  for (const phrase of ['Take me home', 'Stella, can we go back to our sky?', 'Return to my observing site'])
    expect(returnSkyRequest(phrase)).toBe(true);
  for (const phrase of ['Go back', 'How do I get back to my sky?', 'Do not take me home', 'Fly to Earth'])
    expect(returnSkyRequest(phrase)).toBe(false);
});

it('switches eclipse sides on request without claiming ordinary lunar navigation', () => {
  for(const request of ['Show me this eclipse from Tycho','Can we see it from the Moon?', 'Take us to Tycho crater'])
    expect(eclipseSideRequest(request,'tycho')).toBe(true);
  for(const request of ['Fly to the Moon','Go back','Show me a lunar eclipse','Do not go to Tycho'])
    expect(eclipseSideRequest(request,'tycho')).toBe(false);
  expect(eclipseSideRequest('Back to Earth','earth')).toBe(true);
});
