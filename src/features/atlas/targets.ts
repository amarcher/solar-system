import { angel, angelOffer, angelReport, angelSpots, angelRequest } from './snowAngel';
import { lmc, lmcOffset, lmcSpots, lmcRequest } from './lmc';
import { lmcReport } from '../../data/lmc';
import { spiral, spiralOffer, spiralSpots, spiralRequest } from './spiral';
import { spiralReport } from '../../data/ngc1365';
import { fornax, fornaxOffset, fornaxSpots, fornaxRequest } from './fornax';
import { romanOrion, orionReport } from './romanOrion';
import { abell, abellSpots, abellRequest } from './abell';
import { northernRelease } from '../../data/northernCoalsack';
import { northern, globules, supernova, orionPair, Plate, mosaicFor, exposureBrief, type Exposure, type Mosaic } from './mosaics';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { equatorialToCartesian } from '../../astronomy/celestialCoordinates';
// Both the ◎ button and Stella use the same ordered stops. After the last
// detail the camera returns to the full field.
const photoTours = [
  { image: angel, spots: angelSpots, request: angelRequest, zoom: [3.2, 3.2] },
  { image: lmc, spots: lmcSpots, request: lmcRequest, zoom: [10, 4.3] },
  { image: spiral, spots: spiralSpots, request: spiralRequest, zoom: [2.15, 2.15] },
  { image: fornax, spots: fornaxSpots, request: fornaxRequest, zoom: [11, 11] },
  { image: abell, spots: abellSpots, request: abellRequest, zoom: [52, 52] },
];

// ICRS positions in degrees from SIMBAD, TNS or ESA/Hubble. The markers indicate directions to
// extended objects, not the exact center of a particular telescope exposure.
export const fields = [
  {
    id: 'coalsack',
    name: 'Coalsack Nebula',
    ra: 187.829167,
    dec: -63.743333,
    sim: 'Coalsack',
    match: /\b(?:southern )?coal ?sack(?: nebula)?\b/i,
  },
  {
    id: 'orion',
    name: 'Orion Nebula',
    ra: 83.82,
    dec: -5.3875,
    sim: 'M42',
    match: /\b(?:orion nebula|M ?42)\b/i,
  },
  {
    id: 'galactic-center',
    name: 'Galactic center',
    ra: 266.416817,
    dec: -29.007825,
    sim: 'Sgr A*',
    match:
      /\b(?:galactic cent(?:er|re)|milky way(?:[’']s)? (?:heart|core|cent(?:er|re))|(?:heart|cent(?:er|re)) of (?:our |the )?milky way|sagittarius a\s*(?:\*|star\b))/i,
  },
  {
    id: 'lmc', name: 'Large Magellanic Cloud', ra: lmc.ra, dec: lmc.dec, sim: 'LMC',
    match: /\b(?:large magellanic cloud|lmc)\b/i,
  },
  {
    id: 'ngc1365', name: 'NGC 1365', ra: spiral.ra, dec: spiral.dec, sim: 'NGC 1365',
    match: /\b(?:ngc ?1365|great barred spiral galaxy)\b/i,
  },
  {
    id: 'sn2023ono',
    name: 'SN 2023ono',
    ra: 15 * (2 + 54 / 60 + 25.843 / 3600),
    dec: -(22 + 30 / 60 + 9.43 / 3600),
    sim: 'SN 2023ono',
    match: /\b(?:sn ?|supernova )?2023 ?ono\b/i,
  },
  {
    id: 'northern-coalsack',
    name: 'Northern Coalsack',
    ra: northern.ra,
    dec: northern.dec,
    sim: 'potm2612a',
    match: /\bnorthern coal ?sack(?: nebula)?\b/i,
  },
  {
    id: 'abell-3128',
    name: 'Abell 3128',
    ra: abell.ra,
    dec: abell.dec,
    sim: 'ACO 3128',
    match: /\b(?:abell ?3128(?: galaxy cluster)?|cosmic confetti)\b/i,
  },
  {
    id: 'roman-orion', name: 'Orion Nebula', ra: 83.82, dec: -5.3875, sim: 'M42',
    match: /\broman(?:[’']s)? (?:orion nebula|M ?42)\b/i,
  },
  {
    id: 'fornax-a', name:'Fornax A', ra:50.67383, dec:-37.20802, sim:'NGC 1316',
    match:/\b(?:fornax a|ngc ?1316)\b/i,
  },
  {
    id: 'orion-pair', name: 'Orion Nebula', ra: 83.82, dec: -5.3875, sim: 'M42',
    match: /\borion comparison\b/i,
  },
  {
    id: 's106', name: 'Celestial Snow Angel', ra: angel.ra, dec: angel.dec, sim: 'Sh 2-106',
    match: /\b(?:(?:celestial )?snow angel(?: nebula)?|s ?106|sh(?:arpless)? ?2-106)\b/i,
  },
];
export type Field = (typeof fields)[number];
// Only verified article/image pairs can offer the actual release photo.
// A matching subject alone can still lead to the chart and archival imagery.
export function reportImage(link: string) {
  if (link === lmcReport.link || link === lmc.source) return {id:'lmc',preview:'/scenes/lmc-preview.webp'};
  if (link === fornax.source) return {id:'fornax-a',preview:'/scenes/fornax-preview.webp'};
  if (link === orionReport.link) return { id:'roman-orion',preview:'/scenes/roman-orion-preview.jpg' };
  if (link === abell.source) return { id:'abell-3128',preview:'/scenes/abell/preview.webp' };
  // NASA's image-of-the-day page republishes the same Hubble observation.
  if (link === northernRelease || link === 'https://www.nasa.gov/image-article/northern-coalsack-nebula/')
    return { id: 'northern-coalsack', preview: '/scenes/northern-coalsack.jpg' };
  if (link === supernova.source) return { id: 'sn2023ono', preview: supernova.src };
  if (
    link ===
    'https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-reveals-milky-way-heart-home-of-monster-black-hole/'
  )
    return { id: 'galactic-center', preview: '/scenes/galactic-center.webp' };
}

// Keep a related observation distinct from an article's exact release frame.
export function storyPhoto(link: string) {
  if (link === angelReport.link) return {
    id: 's106', preview: '/scenes/s106-preview.jpg', related: true,
    caption: 'Hubble · 2011 · NASA & ESA', offer: angelOffer, observation: '2011 Hubble view',
  };
  if (link === spiralReport.link) return {
    id: 'ngc1365', preview: '/scenes/ngc1365-preview.png', related: true,
    caption: 'Webb · Infrared · 2022', offer: spiralOffer, observation: '2022 Webb observation',
  };
  return reportImage(link);
}
export function releasePhotoRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:show (?:me|us)|open|see) (?:the |that |this )?(?:photo|picture|image|mosaic)(?: from (?:this|the) (?:story|article))?[.!?]?$/i.test(
    message.trim(),
  );
}

export function reportField(title: string, excerpt: string, link?: string) {
  const release = link && storyPhoto(link);
  if (release) return fields.find((f) => f.id === release.id);
  const north = fields.find((f) => f.id === 'northern-coalsack')!;
  if (north.match.test(title) || north.match.test(excerpt)) return north;
  return fields.find((f) => f.match.test(title)) ?? fields.find((f) => f.match.test(excerpt));
}
function normalizedRequest(message: string) {
  return message
    .toLowerCase()
    .trim()
    .replace(/[?.!,]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
}

// Require a matching instrument and target. In particular, a Roman
// story about Orion must never pass off the archival Hubble photo as Roman.
export function mosaicRequest(message: string, current?: Field) {
  const match = normalizedRequest(message).match(
    /^(?:(?:show (?:me|us)|open|see|find) (?:the )?)?(hubble|roman|webb|jwst)(?:['’]s)?(?: (?:photo|image|view|mosaic|picture)(?: of (.+))?)?$/,
  );
  if (!match) return;
  const target = match[2] ? atlasRequest('find ' + match[2], current) : current;
  if (match[1] === 'jwst' || match[1] === 'webb') return target?.id === 'ngc1365' ? target : undefined;
  if (target?.sim === 'M42') return fields.find(f => f.id === (match[1] === 'roman' ? 'roman-orion' : 'orion'));
  if (target && mosaicFor(target.id)?.telescope.toLowerCase() === match[1]) return target;
}

export const archive = ['orion', 'galactic-center', 'northern-coalsack', 'sn2023ono','ngc1365','abell-3128','fornax-a','lmc','s106','roman-orion'] as const;

export function adjacentPhoto(view: { image: Mosaic }, step: 1 | -1) {
  if (view.image === orionPair) return step < 0 ? 'orion' : 'roman-orion';
  const index = archive.findIndex(id => mosaicFor(id) === view.image);
  return archive[(index + step + archive.length) % archive.length];
}

export function archiveRequest(message: string, current?: { image: Mosaic }) {
  const command = message.trim().toLowerCase().replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (/^(?:show (?:me|us)|open|see|browse) (?:the )?(?:telescope (?:photos|images|archive)|photo archive)$/.test(command))
    return archive[0];
  const inOrion = current && (current.image === romanOrion || current.image === mosaicFor('orion') || current.image === orionPair);
  const comparison = /^compare (?:hubble (?:and|with) roman|roman (?:and|with) hubble)( (?:in|on) (?:the )?orion(?: nebula)?)?$/.exec(command);
  if (comparison?.[1] || (inOrion && (comparison || /^compare (?:the |both )?(?:images|photos|telescopes|views)$/.test(command))))
    return 'orion-pair';
  if (current) {
    const page = /^(?:(?:show (?:me|us)|open|see) (?:the )?)?(next|previous) (?:image|photo|picture)$/.exec(command);
    if (page) return adjacentPhoto(current, page[1] === 'next' ? 1 : -1);
  }
  // An archive request must name both an instrument and an object.
  if (!/^(?:show (?:me|us)|open|see|find) /.test(command)) return;
  return mosaicRequest(command, inOrion ? fields.find(f => f.sim === 'M42') : undefined)?.id;
}

export function atlasRequest(message: string, current?: Field) {
  const subject = normalizedRequest(message).match(
    /^(?:show (?:me|us)|locate|find|see|where is|where’s) (?:the )?(.+?)(?: (?:in the sky|on (?:the |a )?sky map))?$/,
  )?.[1];
  if (!subject) return;
  if (current?.id === 'sn2023ono' && /^(?:that |the )?(?:supernova|exploding star)$/.test(subject))
    return current;
  if (/^(?:that|it|that nebula|that region)$/.test(subject)) return current;
  return fields.find((f) => f.match.exec(subject)?.[0].length === subject.length);
}
export function atlasBrief(field: Field, state: Exposure = 'map') {
  if (state !== 'map') return exposureBrief(state, mosaicFor(field.id)) +
    (state === 'photo' ? ' Say “next photo” or “previous photo” to browse the archive. Other frames are separate from the news report. Back to the map preserves this crop. The visitor can copy a link to this framing under Map sources. Only the visitor can copy it.' : '');
  return (
    '[Sky map] ' +
    field.name +
    ' is marked on a display-enhanced Gaia star map. J2000 RA ' +
    field.ra +
    '°, declination ' +
    field.dec +
    '°. This shows a direction only. Do not claim the visitor sees telescope imagery, the object itself, or its current visibility above their horizon. Drag to pan and pinch or scroll to zoom. Back returns to the previous view.' +
    (field.id === 'orion-pair' ? ' Tap the ring to compare the Hubble and Roman Orion images.' : field.id === 'fornax-a'
      ? ' Tap the ring or say “show me the Roman image” to compare two galaxies.'
      : field.id === 'roman-orion'
      ? ' Tap the ring or say “show me the Roman image” to explore Orion in infrared.'
      : field.id === 's106'
      ? ' Tap the ring or say “show me the Hubble image” to see the wings of S106.'
      : field.id === 'lmc'
      ? ' The marker is in the central bar. Tap it or ask for the Roman mosaic.'
      : field.id === 'abell-3128'
      ? ' Tap the ring or say “show me the Roman image” to explore the galaxy cluster.'
      : field.id === 'northern-coalsack'
      ? ' This marks the Hubble field in Cygnus. Say “show me the Hubble image” to see the globules.'
      : field.id === 'ngc1365'
      ? ' Approximate Webb field center. Offer “show me the Webb image” for the separate 2022 infrared observation.'
      : field.id === 'sn2023ono'
        ? ' Tap the ring or say “show me the Hubble image” to see SN 2023ono in ESO 480-G11.'
        : field.id === 'orion'
          ? ' Tap the ring or say “show me the Hubble image” to open the archival mosaic.'
          : field.id === 'galactic-center'
            ? ' Tap the ring or say “show me the Roman image” for the infrared mosaic.'
            : '')
  );
}

// Mutable view shared by the input dialog and the WebGL render loop. Only
// changing the selected field replaces it, not a pointer move or clock tick.
export class Atlas {
  readonly field: Field;
  private ra: number;
  private dec: number;
  private fov = 56;
  private dirty = true;
  private eye = new PerspectiveCamera(56, 1, 0.1, 400);
  private target: Vector3;
  private point = new Vector3();
  private marker: HTMLSpanElement | null = null;

  readonly plate: Plate;
  private state: Exposure = 'map';
  private listeners = new Set<() => void>();
  subscribe = (notify: () => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };
  snapshot = () => this.state;
  private division = .5;
  split = () => this.division;
  setSplit(value: number) {
    if (this.plate.image !== orionPair || !Number.isFinite(value)) return;
    this.division = MathUtils.clamp(value, 0, 1);
    if (this.link) this.link.href = this.imageLink();
    this.listeners.forEach(notify => notify());
  }
  private markUntil = 0;
  private globule = -1;
  private stopIndex = -1;
  private detail = '';
  detailBrief = () => this.detail;
  private describeDetail(text = '') {
    if (text === this.detail) return;
    this.detail = text;
    this.listeners.forEach((notify) => notify());
  }
  private flight?: { start: number; x: number; y: number; scale: number };
  private fitSharedCrop = false;
  private link: HTMLAnchorElement | null = null;

  // Share a crop in plate coordinates so the same detail can be opened
  // from a report or a gallery without carrying session URL parameters.
  imageLink = () => {
    const { image, x, y, scale } = this.plate;
    const url = new URL('/', location.origin);
    url.searchParams.set('atlas', this.field.id);
    if (image && this.state === 'photo') {
      url.searchParams.set('image', image.telescope.toLowerCase());
      if (image === orionPair) url.searchParams.set('split', this.division.toFixed(4));
      url.searchParams.set('crop', [x, y, scale].map((n) => n.toFixed(8)).join(','));
    }
    return url.href;
  };
  attachLink = (link: HTMLAnchorElement | null) => {
    this.link = link;
    if (link) link.href = this.imageLink();
  };
  restoreCrop(data: string | null) {
    if (!this.plate.image || !data || data.length > 60) return;
    const parts = data.split(',');
    if (parts.length !== 3 || !parts.every((n) => /^-?\d+(?:\.\d+)?$/.test(n))) return;
    const [x, y, scale] = parts.map(Number);
    if (Math.abs(x) > 0.5 || Math.abs(y) > 0.56 || scale < 1 || scale > this.plate.maxScale) return;
    Object.assign(this.plate, { x, y, scale });
    this.fitSharedCrop = true;
    this.dirty = true;
  }
  locateGlobule(index = (this.globule + 1) % 2) {
    if (this.state !== 'photo' || this.plate.image !== northern) return;
    this.globule = index;
    const spot = globules[index];
    this.plate.x = spot.x;
    this.plate.y = spot.y;
    this.plate.scale = index === 0 ? 2 : 2.65;
    this.markUntil = performance.now() + 4200;
    this.dirty = true;
    return index;
  }
  get photoTour() {
    return photoTours.find(tour => tour.image === this.plate.image);
  }
  locateDetail(index?: number) {
    const tour = this.photoTour;
    if (!tour || this.state !== 'photo') return;
    index ??= (this.stopIndex + 1) % (tour.spots.length + 1);
    const { x, y, scale } = this.plate;
    this.flight = { start: performance.now(), x, y, scale };
    this.stopIndex = index;
    const subject = tour.spots[index];
    this.describeDetail(subject ? ' Selected detail — ' + subject.name + '. ' + subject.brief : '');
    this.markUntil = 0;
    this.dirty = true;
  }
  private approach(now: number, reduced: boolean, aspect: number) {
    const from = this.flight;
    const tour = this.photoTour;
    if (!from || !tour) return;
    const t = reduced ? 1 : MathUtils.smootherstep(now - from.start, 0, 2100);
    const spot = tour.spots[this.stopIndex];
    const wideX = this.plate.image === fornax ? -.082 : 0;
    // Leave the arc and the tail in frame on a phone in portrait.
    const zoom = tour.zoom[this.stopIndex];
    // Keep the lower nebula clear of the mosaic edge on tall screens.
    const minimum = this.plate.image === lmc ? 2.45 : 1;
    const scale = spot ? Math.max(minimum, zoom * Math.min(1, aspect / 0.88)) : 1;
    // Pull back between details, then accelerate into the next target.
    const span = Math.hypot((spot?.x ?? wideX) - from.x, (spot?.y ?? 0) - from.y);
    const lift = Math.max(1, span * Math.min(scale, from.scale) * 2);
    this.plate.scale = Math.max(1, (from.scale * (scale / from.scale) ** t) / lift ** (4 * t * (1 - t)));
    const ratio = from.scale / scale;
    const weight = Math.abs(1 - ratio) < 1e-6 ? t : (1 - ratio ** t) / (1 - ratio);
    this.plate.x = MathUtils.lerp(from.x, spot?.x ?? wideX, weight);
    this.plate.y = MathUtils.lerp(from.y, spot?.y ?? 0, weight);
    if (t === 1) {
      this.flight = undefined;
      this.markUntil = spot ? now + 2000 : 0;
    }
  }
  locateTarget = () => {
    if (this.photoTour) return this.locateDetail();
    if (this.state !== 'photo') return;
    if (this.plate.image === northern) {
      this.locateGlobule();
      return;
    }
    if (this.plate.image === supernova) this.plate.locateSupernova();
    else if (this.field.id === 'galactic-center') this.plate.locateCore();
    else return;
    this.markUntil = performance.now() + 4200;
    this.dirty = true;
  };
  // Hold the previous camera and texture only until the new image is decoded.
  previous?: Atlas;
  private crops = new Map<string, Pick<Plate, 'x' | 'y' | 'scale'>>();
  browse(id: string) {
    const field = fields.find((item) => item.id === id);
    if (!field || !mosaicFor(id) || this.state !== 'photo' || field === this.field) return;
    const { x, y, scale } = this.plate;
    this.crops.set(this.field.id, { x, y, scale });
    const next = new Atlas(field);
    next.crops = this.crops;
    // The matched view uses the Hubble plate. Keep the framing across a
    // blink, but preserve the independent crop on Roman's much wider field.
    const samePlate = (id === 'orion-pair' && this.field.id === 'orion') ||
      (id === 'orion' && this.field.id === 'orion-pair');
    const crop = samePlate ? {x, y, scale} : this.crops.get(id);
    if (crop) Object.assign(next.plate, crop);
    next.previous = this;
    next.setExposure('loading');
    return next;
  }
  // The visitor has already chosen a photograph. Only animate from the
  // wide sky when the chart was actually on screen before the request.
  private directPhoto = false;
  static fromPhoto(field: Field) {
    const view = new Atlas(field);
    view.directPhoto = true;
    view.setExposure('loading');
    return view;
  }
  private progress = 0;
  private lastTime = 0;
  setExposure(state: Exposure) {
    if (!this.plate.image || state === this.state) return;
    // Map and photo retain independent framing. Home resets the active one.
    this.markUntil = state === 'photo' && this.plate.image === supernova ? performance.now() + 5750 : 0;
    if ((this.previous || this.directPhoto) && state !== 'loading') {
      this.directPhoto = false;
      if (state === 'photo') this.progress = 1;
      this.previous = undefined;
    }
    if (this.flight) this.describeDetail();
    this.flight = undefined;
    this.state = state;
    this.lastTime = performance.now();
    this.dirty = true;
    this.listeners.forEach((notify) => notify());
  }
  constructor(field: Field) {
    this.field = field;
    this.plate = new Plate(mosaicFor(field.id));
    this.ra = field.ra;
    this.dec = field.dec;
    this.target = new Vector3(...equatorialToCartesian(field.ra, field.dec));
  }
  attach = (el: HTMLSpanElement | null) => {
    this.marker = el;
    this.dirty = true;
  };
  reset = () => {
    if (this.state === 'photo') {
      this.markUntil = 0;
      this.describeDetail();
      this.globule = this.stopIndex = -1;
      this.flight = undefined;
      this.plate.reset();
      this.setSplit(.5);
      this.dirty = true;
      return;
    }
    this.ra = this.field.ra;
    this.dec = this.field.dec;
    this.fov = 56;
    this.dirty = true;
  };
  // Coordinates are offsets from the viewport center in viewport heights.
  // A pinch changes both span and midpoint. Keep the same image point
  // beneath the moving midpoint, even when scale is clamped.
  zoom(ratio: number, x = 0, y = 0, nextX = x, nextY = y, allowExit = true) {
    this.dirty = true;
    this.describeDetail();
    this.flight = undefined;
    if (this.state === 'photo') {
      if (allowExit && ratio > 1 && this.plate.scale <= 1) this.setExposure('map');
      else {
        const before = this.plate.height(this.eye.aspect);
        this.plate.scale = MathUtils.clamp(this.plate.scale / ratio, 1, this.plate.maxScale);
        const after = this.plate.height(this.eye.aspect);
        this.plate.x += x * before - nextX * after;
        this.plate.y += y * before - nextY * after;
      }
      return;
    }
    this.fov = MathUtils.clamp(this.fov * ratio, 16, 96);
  }
  pan(x: number, y: number) {
    this.describeDetail();
    this.flight = undefined;
    this.dirty = true;
    if (this.state === 'photo') {
      this.plate.x -= x / (40 * this.plate.scale);
      this.plate.y -= y / (40 * this.plate.scale);
      return;
    }
    this.ra += x / Math.max(0.1, Math.cos(MathUtils.degToRad(this.dec)));
    this.dec = MathUtils.clamp(this.dec + y, -89.9, 89.9);
  }
  drag(dx: number, dy: number, height: number) {
    this.describeDetail();
    this.flight = undefined;
    if (this.state === 'photo') {
      const size = height / this.plate.height(this.eye.aspect);
      this.plate.x -= dx / size;
      this.plate.y -= dy / size;
      this.dirty = true;
      return;
    }
    const scale = MathUtils.radToDeg(2 * Math.tan(MathUtils.degToRad(this.fov) / 2)) / height;
    this.pan(dx * scale, dy * scale);
  }
  get mix() {
    return MathUtils.smootherstep(this.progress, 0, 1);
  }
  camera(aspect: number, now = performance.now(), reduced = false) {
    const { eye, point, marker } = this;
    if (!this.dirty && eye.aspect === aspect) return eye;
    const goal = this.state === 'photo' ? 1 : 0;
    const delta = Math.max(0, now - this.lastTime) / 1550;
    this.lastTime = now;
    this.progress = reduced
      ? goal
      : MathUtils.clamp(this.progress + Math.sign(goal - this.progress) * delta, 0, 1);
    this.approach(now, reduced, aspect);
    const marking = now < this.markUntil;
    this.dirty = this.progress !== goal || marking || !!this.flight;
    const t = this.mix;
    if (this.fitSharedCrop) {
      this.plate.fitCenter(aspect);
      this.fitSharedCrop = false;
    }
    const plate = this.plate.view(aspect);
    if (this.link && this.state === 'photo') {
      const url = this.imageLink();
      if (this.link.href !== url) this.link.href = url;
    }
    // Aim at the plate before magnifying it. Zoom logarithmically so
    // successive doublings of angular resolution take the same time.
    const aim = 1 - Math.pow(1 - t, 10);
    const ra = this.ra + aim * (MathUtils.euclideanModulo(plate.ra - this.ra + 180, 360) - 180);
    const dec = MathUtils.lerp(this.dec, plate.dec, aim);
    eye.aspect = aspect;
    eye.fov = this.fov * Math.pow(plate.fov / this.fov, t);
    eye.rotation.set(MathUtils.degToRad(dec), MathUtils.degToRad(ra - 90), plate.roll * t, 'YXZ');
    eye.updateProjectionMatrix();
    if ((this.plate.image === lmc || this.plate.image === abell || this.plate.image === romanOrion || this.plate.image === fornax) && t > 0) {
      // Shift the frustum instead of approximating a deep crop as a
      // change of RA and Dec. Fade it in as the camera reaches the field.
      const shift = (2 * t ** 12) / this.plate.height(aspect);
      const origin = this.plate.image === lmc ? lmcOffset : this.plate.image === fornax ? fornaxOffset : undefined;
      eye.projectionMatrix.elements[8] = (shift * (this.plate.x + (origin?.x ?? 0))) / aspect;
      eye.projectionMatrix.elements[9] = -shift * (this.plate.y + (origin?.y ?? 0));
      eye.projectionMatrixInverse.copy(eye.projectionMatrix).invert();
    }
    eye.updateMatrixWorld();
    if (marker) {
      const spot = t === 1 && marking
        ? this.plate.image === northern ? globules[this.globule] : this.photoTour?.spots[this.stopIndex]
        : undefined;
      if (spot) {
        const h = this.plate.height(aspect);
        point.set((2 * (spot.x - this.plate.x)) / (h * aspect), (2 * (this.plate.y - spot.y)) / h, 0);
      } else point.copy(this.target).project(eye);
      marker.hidden =
        (t > 0.41 && !(t === 1 && marking)) || point.z > 1 || Math.abs(point.x) > 1 || Math.abs(point.y) > 1;
      marker.style.left = 50 + point.x * 50 + '%';
      marker.style.top = 50 - point.y * 50 + '%';
    }
    return eye;
  }
}
