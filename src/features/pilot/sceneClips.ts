import { passages } from './flightControls';

// Silent WebGL captures from scripts/capture-scene-previews.mjs. Never
// download a clip just because somebody opened the picker or swiped by.
const clips = new Set([
  'earth-night',
  'earth-day',
  ...Object.keys(passages).map((key) => 'kraken-' + key),
  'io-plains',
  'ganymede-grooves',
  'callisto-basin',
  'voyager',
  'bennu',
  'survey',
  'kraken',
  'titan',
  'resonance',
  'io-transit',
  'europa-eclipse',
  'io-flex',
  'inside-io',
  'ring-ice',
  'tide-lineup',
  'europa-flex',
  'ganymede-flex',
  'io-heat',
  'europa',
]);

export function canPreviewScene(id: string) {
  const connection = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection;
  return (
    clips.has(id) &&
    !document.hidden &&
    !connection?.saveData &&
    !matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
