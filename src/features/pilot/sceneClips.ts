import { passages } from './flightControls';

const covers:Record<string,string> = {
  'mercury-dawn':'mercury-dawn.jpg',
  prokofiev:'prokofiev.jpg',
  'venus-descent':'venus-descent.jpg',
  'uranus-year':'uranus-year.jpg',
  'neptune-pass':'neptune-pass.jpg',
  'earth-year':'apollo17-earth.jpg',
  'saturn-year':'ring-rain.jpg',
  apollo11:'apollo11-preview.webp',
  terra:'terra/preview.jpg',
  'gale-sunset':'gale-sunset.jpg',
  odyssey:'odyssey.jpg',
  pale:'pale.jpg',
  ocean:'ocean-worlds.jpg',
  plumes:'enceladus.jpg',
};
export const coverPath=(id:string)=>covers[id]??id+'.webp';

export const sceneIdForPoster=(path?:string)=>path === covers.apollo11 ? 'apollo11' : path?.replace(/\.(webp|jpg)$/,'')??'';

// Silent WebGL captures from scripts/capture-scene-previews.mjs. Never
// download a clip just because somebody opened the picker or swiped by.
const clips = new Set([
  'orion-flyby',
  'mercury-dawn',
  'prokofiev',
  'venus-descent',
  'uranus-year',
  'neptune-pass',
  'io-footprint',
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
  'europa-rise',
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
