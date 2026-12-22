// Original Photojournal JPEGs. These are distinct observations, not two
// magnifications of the same exposure. Coordinates are fractional, from top left.
export const plates = {
  limb: {
    id: 'PIA14599',
    label: 'Backlit Enceladus',
    width: 958,
    height: 965,
    center: [0.505, 0.83],
    zoom: 3.1,
    source: 'https://science.nasa.gov/photojournal/dark-moon-dramatic-plume/',
    credit: 'NASA/JPL-Caltech/Space Science Institute',
    note: 'Cassini caught a thin crescent on February 20, 2012. Look below the dark disk. Sunlight shines through ice spraying from the south pole. North is up.',
  },
  jets: {
    id: 'PIA11688',
    label: 'Geyser mosaic',
    width: 1580,
    height: 977,
    center: [0.59, 0.61],
    zoom: 2.4,
    source: 'https://science.nasa.gov/resource/bursting-at-the-seams-the-geyser-basin-of-enceladus/',
    credit: 'NASA/JPL/Space Science Institute',
    note: 'Two Cassini images form this mosaic. Look along the bright rim for separate jets. The source fractures run from Alexandria on the left through Cairo and Baghdad to Damascus on the right.',
  },
} as const;
export type Exposure = keyof typeof plates;
export function linkedExposure(search: string) {
  const params = new URLSearchParams(search);
  if (params.get('plumes') !== '1' || params.has('journey')) return;
  return (['limb', 'jets'] as const).find((id) => plates[id].id === params.get('cassini'));
}
export const photoAction = 'Cassini’s photographs of Enceladus';
export const returnAction = 'Back to the plume model';

export class PlumePhoto {
  zoom = 1;
  x = 0.5;
  y = 0.5;
  ready = false;
  readonly exposure: Exposure;
  constructor(exposure: Exposure) {
    this.exposure = exposure;
  }
  get source() {
    return plates[this.exposure];
  }
  get other() {
    return this.exposure === 'jets' ? 'limb' : 'jets';
  }
  get detailLabel() {
    return this.zoom > 1
      ? 'Full image'
      : this.exposure === 'limb'
        ? 'Look below the crescent'
        : 'Inspect the jets';
  }
  crop(zoom: number, dx = 0, dy = 0) {
    if (this.zoom === 1) [this.x, this.y] = this.source.center;
    this.zoom = Math.min(5, Math.max(1, zoom));
    const half = 0.5 / this.zoom;
    this.x = Math.min(1 - half, Math.max(half, this.x - dx / this.zoom));
    this.y = Math.min(1 - half, Math.max(half, this.y - dy / this.zoom));
  }
}
export function photoRequest(q: string, local: boolean): Exposure | undefined {
  const ask = q.match(
    /^(?:show(?: me| us)?|see|open|look at|switch to) (?:the |a )?(?:real |actual )?(?:cassini(?:['’]s)? )?(?:photo(?:graph)?s?|images?|pictures?|mosaic)(?: (?:of|from) (?:the )?(enceladus(?:['’]s?)? )?(?:plumes|jets|geysers|enceladus))?(?: from cassini)?$/,
  );
  if (!ask && !/^(?:show(?: me| us)?|see) what cassini saw(?: at enceladus)?$/.test(q)) return;
  if (!local && !q.includes('enceladus')) return;
  return /mosaic|geysers/.test(q) ? 'jets' : 'limb';
}
