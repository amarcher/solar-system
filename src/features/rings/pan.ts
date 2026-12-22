import { saturnBands } from '../../data/ringBands';

// Co-rotating Hill frame. x along the orbit, z radially outward, distance
// in km, time in radians of Pan's orbit. Circular orbit at the midpoint
// of the PDS gap. JPL SAT415 nominal GM, SAT415 mean period.
// https://ssd.jpl.nasa.gov/sats/phys_par/ and https://ssd.jpl.nasa.gov/sats/elem/
const [inner, outer] = saturnBands['Encke Gap'];
export const halfGap = (outer - inner) / 2;
export const rate = (2 * Math.PI) / (0.575051 * 86400);
const mu = 0.00028 / (rate * rate);
export const duration = 48;
export const steps = 600;
type State = { x: number; z: number; u: number; v: number };

function slope({ x, z, u, v }: State, gravity: boolean) {
  const pull = gravity ? mu / (x * x + z * z) ** 1.5 : 0;
  return { x: u, z: v, u: -2 * v - x * pull, v: 2 * u + 3 * z - z * pull };
}

function plus(p: State, k: State, t: number) {
  return { x: p.x + k.x * t, z: p.z + k.z * t, u: p.u + k.u * t, v: p.v + k.v * t };
}

// Integrate once in the steady flow. Opposite lanes are related by
// central inversion. No collisions, self gravity or gap formation.
export function streamline(offset: number, gravity = true, count = steps) {
  const dt = duration / count;
  let p = { x: 0.75 * offset * duration, z: offset, u: -1.5 * offset, v: 0 };
  const path = [p];
  for (let i = 0; i < count; i++) {
    const a = slope(p, gravity);
    const b = slope(plus(p, a, dt / 2), gravity);
    const c = slope(plus(p, b, dt / 2), gravity);
    const d = slope(plus(p, c, dt), gravity);
    p = plus(plus(plus(plus(p, a, dt / 6), b, dt / 3), c, dt / 3), d, dt / 6);
    path.push(p);
  }
  return path;
}

// Same Hill frame as the edge streamlines. Closer passes need a shorter timestep.
// These are two illustrative incoming orbits, not tracks inferred from Cassini.
export const encounters = [
  { name: 'Horseshoe', offset: -22, color: '#67dcff' },
  { name: 'Scattering', offset: -45.5, color: '#ffad50' },
] as const;
export const encounterSteps = 4800;
export const encounterTime = (seconds: number) => (seconds * .84) % 12 - 5;
export const traceLabel = 'Trace ice near Pan';
export const traceSource = 'https://arxiv.org/abs/1211.4762';
export const traceBrief = 'Ride with Pan. Both grains begin on Saturn’s side of the moon’s orbit. With Pan’s pull, blue makes a horseshoe turn and falls behind. It still goes around Saturn in the same direction. Gold passes closer to Pan and swings back toward the inner ring. Turn off Pan’s gravity to see both pass straight by. Saturn’s gravity stays on. These are two simulated encounters in an existing gap. The glowing grains and paths are enlarged. Time is accelerated. No collisions, dust forces or interactions between grains.';
export const traceRequest = (message:string) => /^(?:stella,? )?(?:please )?(?:(?:can|could) (?:we|you) )?(?:trace|track|follow|show(?: me| us)?|watch) (?:the |an? |two )?(?:ring )?(?:ice(?: grains?| particles?| paths?)?|grains?|particles?) (?:near|by|around|past) pan[.!?]*$/i.test(message.trim());

export const panBrief =
  'You’re moving with Pan in Saturn’s Encke Gap. The amber inner ice overtakes Pan. Pan overtakes the blue outer ice. With Pan’s gravity on, each pass nudges the ice. Ripples appear ahead of Pan on the inner edge and behind it on the outer edge. Both views start with the gap open and Saturn’s gravity on. This illustration enlarges Pan and the ripples, compresses the length of the rings and speeds up time. Ice particles pass freely through one another.';
export function showPan(message: string) {
  return /^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you) )?(?:show(?: me| us)?|see|visit|go to|take me to|explore) (?:the )?(?:pan(?:['’]s (?:gravity|wake|wakes|waves))?|(?:moon )?pan in (?:the )?encke gap|ring wakes|wakes of pan)[.!?]?$/i.test(
    message.trim(),
  );
}

export const panSource = 'https://science.nasa.gov/resource/revealing-pans-influence/';
export const panCredit = 'Cassini · 18 May 2005 · PIA07528 · NASA/JPL/Space Science Institute';
export const panPhotoLabel = 'See Cassini’s photograph of Pan';
export const panReturn = 'Back to Pan’s wakes';
export const photos = ['pan', 'daphnis', 'shadows'] as const;
export type RingPhoto = (typeof photos)[number];
export const ringPhotos = {
  pan: {
    title: 'Pan’s wakes',
    id: 'PIA07528',
    credit: panCredit,
    source: panSource,
    focus: 'Find Pan in the photograph',
    full: 'Show both views',
    x: 600,
    y: 563,
    size: 0.32,
  },
  daphnis: {
    title: 'Daphnis up close',
    id: 'PIA21056',
    credit: 'Cassini · 16 Jan 2017 · PIA21056 · NASA/JPL-Caltech/Space Science Institute',
    source: 'https://science.nasa.gov/resource/daphnis-up-close/',
    focus: 'Find Daphnis',
    full: 'Show the Keeler Gap',
    x: 644,
    y: 765,
    size: 0.34,
  },
  shadows: {
    title: 'Rippling shadows',
    id: 'PIA11654',
    credit: 'Cassini · 8 Jun 2009 · PIA11654 · NASA/JPL/Space Science Institute',
    source: 'https://science.nasa.gov/resource/rippling-shadows/',
    focus: 'Inspect the wave shadows',
    full: 'Show the full shadow photograph',
    x: 831,
    y: 640,
    size: 0.34,
  },
};
export function ringPhotoLink(value: string | null) {
  return photos.find((key) => key === value);
}
export function daphnisRequest(message: string): RingPhoto | 'waves' | undefined {
  const q = message
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (
    /^(?:show(?: me| us)?|see|open|explore) (?:the )?(?:daphnis['’]s? waves(?: in 3d)?|daphnis in 3d|wave shadows in 3d|how (?:these|those|the) shadows form)$/.test(
      q,
    )
  )
    return 'waves';
  const match =
    /^(?:show(?: me| us)?|see|open|find) (?:the )?(?:cassini['’]s )?(?:(?:photo(?:graph)?|image|picture) of )?(?:the )?(daphnis(?: up close)?|keeler gap|(?:rippling|wave|daphnis['’]s?) shadows)$/.exec(
      q,
    );
  if (match) return match[1].endsWith('shadows') ? 'shadows' : 'daphnis';
}
export const waveLabel = 'Explore Daphnis’s waves in 3D';
export const waveReturn = 'Back to the photograph';
export type WaveView = { tilt: number; yaw: number; zoom: number; high: boolean };
export type PanPlate = {
  waves?: WaveView;
  photo: RingPhoto;
  retained: boolean;
  status: 'loading' | 'ready' | 'failed';
  close: boolean;
  notes: boolean;
};
export function plateReading(plate: PanPlate) {
  if (plate.waves)
    return (
      (plate.waves.high
        ? 'Sun 18° above the rings. Lower the Sun to stretch the shadows.'
        : 'Sun 1.5° above the rings. Raise the Sun and watch the shadows shrink.') +
      ' Daphnis orbits at a slight tilt. Its gravity lifts ice along the Keeler Gap. Cassini’s shadow measurements suggest heights of 0.5–1.5 km. Artist’s illustration with a fixed wave pattern and compressed spacing along the gap. Based on Cassini PIA11654.'
    );
  if (plate.status === 'loading')
    return 'Loading Cassini’s photograph of ' + (plate.photo === 'pan' ? 'Pan.' : 'Daphnis.');
  if (plate.status === 'failed')
    return 'Cassini’s photograph is unavailable. Try another view or go back to the model.';
  if (plate.photo === 'daphnis')
    return 'Daphnis is about 8 km across. Look left of the bright moon for a wave in the Keeler Gap. Its gravity moves ring ice sideways and up out of the plane. Pan orbits in a different gap, the Encke Gap.';
  if (plate.photo === 'shadows')
    return 'The long thin shadow belongs to Daphnis. The rippled shadows beside it reveal ice rising above the rings. Near equinox, low sunlight stretches those shadows. Cassini measurements put the waves roughly 0.5 to 1.5 km high.';
  return plate.close
    ? 'That bright speck is Pan. Follow the faint diagonal stripes leading away from the gap. Pan’s gravity shifts the orbits of passing particles, bunching them into wakes.'
    : 'One Cassini exposure, processed two ways. Find Pan just right of center in each dark gap. The upper view brings out fine ringlets. The lower one reveals wakes.';
}
export function plateRequest(q: string) {
  return /^(?:can (?:we|you) )?(?:show(?: me| us)?|see|open) (?:the )?(?:real |cassini[’']s? )?(?:photo(?:graph)?|image|picture)(?: of (?:pan|the wakes|the encke gap))?$/.test(
    q,
  );
}
