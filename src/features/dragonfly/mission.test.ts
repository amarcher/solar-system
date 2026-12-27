import { expect, it } from 'vitest';
import { mapPlate, parentMap, backToTitanMap, mapCommand, mapBrief } from './mission';

it('steps through two distinct DISR mosaics and the surface without hijacking flight commands', () => {
  expect(mapCommand('Stella, show me Huygens’ descent.')).toBe('huygens-descent');
  expect(mapCommand('Show me the Huygens descent images')).toBe('huygens-descent');
  expect(mapPlate('huygens-low')).not.toBe(mapPlate('huygens-descent'));
  expect(mapCommand('Follow the probe','huygens-descent')).toBe('huygens-low');
  expect(mapCommand('Go lower','huygens-low')).toBe('huygens');
  expect(parentMap('huygens-low')).toBe('huygens-descent');
  expect(mapBrief('huygens-low')).toContain('500 m');
  expect(mapBrief('huygens-descent')).toContain('North is up');
  for (const request of ['Go lower', 'Descend', 'How did Huygens descend?', 'Do not show me the Huygens descent'])
    expect(mapCommand(request)).toBeUndefined();
  expect(mapCommand('Land there','huygens-low')).toBeUndefined();
});

it('distinguishes showing the mission region from landing or asking a question', () => {
  expect(mapCommand('Stella, can you show me where Dragonfly will land?')).toBe('titan');
  expect(mapCommand('Show me Dragonfly’s landing map')).toBe('titan');
  expect(mapCommand('Show me the landing area', 'titan')).toBe('region');
  expect(mapCommand('Locate Selk Crater')).toBe('selk');
  expect(mapCommand('Land in the dunes', 'region')).toBe('land');
  for (const text of [
    'Land there',
    'Zoom in',
    'Close the map',
    'Could Dragonfly land here?',
    'Do not show me Selk',
    'What is Ahmakiq Undae?',
  ])
    expect(mapCommand(text)).toBeUndefined();
  expect(mapBrief('region')).toContain('No precise touchdown point');
});

it('keeps radar inspection distinct from starting an illustrative flight', () => {
  expect(mapCommand('Stella, can you show me Cassini’s radar map of Titan?')).toBe('polar');
  expect(mapCommand('Show me Kraken Mare')).toBeUndefined();
  expect(mapCommand('Show me Kraken Mare', 'polar')).toBe('kraken');
  expect(mapCommand('Show me Punga Mare', 'kraken')).toBe('punga');
  expect(mapCommand('Zoom in', 'polar')).toBe('kraken');
  expect(mapCommand('Land there', 'kraken')).toBeUndefined();
  expect(mapCommand('Fly over Kraken Mare', 'kraken')).toBe('flyover');
  expect(mapBrief('kraken')).toContain('no measured location');
  expect(mapBrief('polar')).toContain('False color');
});

it('distinguishes Cassini’s near-infrared glint from the radar and the modeled reflection', () => {
  expect(mapCommand('Show me Cassini’s glint')).toBe('vims');
  expect(mapCommand('Show me the real reflection', 'kraken')).toBe('vims');
  expect(mapCommand('Zoom in', 'vims')).toBe('glint');
  expect(mapCommand('Show me Kraken Mare on the map', 'glint')).toBe('kraken');
  expect(mapCommand('Fly over Kraken Mare', 'glint')).toBe('flyover');
  expect(mapCommand('Look at the reflection')).toBeUndefined();
  expect(mapCommand('Did Cassini see a glint?')).toBeUndefined();
  expect(mapBrief('glint')).toContain('saturated');
});

it('requires a deliberate request to restore the previous map', () => {
  expect(backToTitanMap('Stella, take me back to the map.')).toBe(true);
  expect(backToTitanMap('Return to the photo')).toBe(true);
  for (const q of ['Never return to the map', 'Can we go back to the model?', 'What is on the map?'])
    expect(backToTitanMap(q)).toBe(false);
});

it('keeps free radar inspection separate from the simulated journey', () => {
  expect(mapCommand('Show me the coastline of Kraken Mare')).toBe('coast');
  expect(mapCommand('Hide the labels')).toBeUndefined();
  expect(mapCommand('Hide the labels','kraken')).toBe('coast');
  expect(mapCommand('Show the labels','coast')).toBe('kraken');
  expect(mapCommand('Show me Punga Mare','coast')).toBe('punga');
  expect(mapBrief('coast')).toContain('no measured location');
});

it('separates interpreting the mapped shoreline from taking the low flight', () => {
  expect(mapCommand('Tilt the map')).toBeUndefined();
  expect(mapCommand('Tilt the map','coast')).toBe('aerial');
  expect(mapCommand('Show me Kraken Mare from above')).toBe('aerial');
  expect(mapCommand('Show the radar','aerial')).toBe('coast');
  expect(mapCommand('Fly over Kraken Mare','aerial')).toBe('flyover');
  expect(mapBrief('aerial')).toContain('imagined');
});

it('keeps route playback contextual and separate from the low flyover', () => {
  expect(mapCommand('Follow the coastline')).toBeUndefined();
  expect(mapCommand('Follow the coastline of Kraken Mare')).toBe('survey');
  expect(mapCommand('Follow the coastline','aerial')).toBe('survey');
  expect(mapCommand('Pause here','survey')).toBe('aerial');
  expect(mapCommand('Show the radar','survey')).toBe('coast');
  expect(mapCommand('Fly over Kraken Mare','survey')).toBe('flyover');
});

it('opens the real landing photograph only on request and never promises a landing there', () => {
  expect(mapCommand('Stella, can we see what Huygens saw?')).toBe('huygens');
  expect(mapCommand('Show me Huygens’ surface photo')).toBe('huygens');
  expect(mapCommand('Did Huygens land on Titan?')).toBeUndefined();
  expect(mapCommand('Do not show me the Huygens photo')).toBeUndefined();
  expect(mapCommand('Zoom in', 'huygens')).toBe('pebbles');
  expect(mapCommand('Land here', 'pebbles')).toBeUndefined();
  expect(mapBrief('pebbles')).toContain('85 cm');
});

it('opens the canyon image on request and keeps questions in place', () => {
  expect(mapCommand('Stella, show me Vid Flumina')).toBe('canyons');
  expect(mapCommand('Show me Titan’s flooded canyons')).toBe('canyons');
  expect(mapCommand('Does Titan have canyons?')).toBeUndefined();
  expect(mapCommand('Don’t show me Vid Flumina')).toBeUndefined();
  expect(mapCommand('Zoom in', 'canyons')).toBe('branches');
  expect(mapCommand('Zoom out', 'branches')).toBe('back');
  expect(mapCommand('Land here', 'canyons')).toBeUndefined();
  expect(mapBrief('canyons')).toContain('240 to 570 metres');
});

it('keeps Selk radar requests explicit outside the mosaic and reversible inside', () => {
  expect(mapCommand('Show me Cassini radar of Selk Crater')).toBe('selkRadar');
  expect(mapCommand('Zoom in', 'selk')).toBe('selkRadar');
  expect(mapCommand('Find the crater', 'selkRadar')).toBe('crater');
  expect(mapCommand('Show me the dunes', 'crater')).toBe('dunes');
  expect(mapCommand('Show me the dunes', 'titan')).toBe('region');
  expect(mapCommand('Show me the dunes')).toBeUndefined();
  expect(mapCommand('Why Selk?', 'dunes')).toBeUndefined();
  expect(mapCommand('Back to the landing map', 'dunes')).toBe('selk');
  expect(mapBrief('dunes')).toContain('echo strength');
});

it('limits relative travel to the north polar map and its Kraken crop', () => {
  expect(mapCommand('Stella, take me there!', 'polar')).toBe('flyover');
  expect(mapCommand('Can you take us there?', 'kraken')).toBe('flyover');
  for (const view of ['punga', 'ligeia', 'coast', 'survey', 'selk', 'vims', undefined] as const)
    expect(mapCommand('Take me there', view)).toBeUndefined();
  expect(mapCommand('Do not take me there', 'kraken')).toBeUndefined();
});
