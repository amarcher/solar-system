import { Vector3 } from 'three';
import { getMoonById } from '../../data/moons';

export function ioPlainsSite() {
  return new Vector3(-0.194662, 0.364677, 0.910559).normalize();
}

// An invented vent on the plains. Keep its bearing fixed in body space,
// including when the observer flies away or returns from the tides view.
export function ioVent() {
  const up = ioPlainsSite();
  const toward = new Vector3(-1, 0, 0).projectOnPlane(up).normalize().applyAxisAngle(up, 0.745);
  return up.multiplyScalar(Math.cos(0.099)).addScaledVector(toward, Math.sin(0.099));
}

const io = getMoonById('io')!;
const meters = io.diameter * 500;
// Galileo saw a ~45 mile plume at Prometheus. Use that height as a
// reference for ballistic grains under constant local gravity.
const height = 72000;
const speed = Math.sqrt(2 * height * io.gravity);
export const eruption = {
  apex: height / meters,
  flight: (2 * speed) / io.gravity,
  spread: 114 / speed,
};

export const fountainSource = 'https://science.nasa.gov/photojournal/tvashtar-in-motion/';
export const grainCount = 20000;
export const stereoGrainCount = 8000;

// One vec4 per grain: azimuth, total speed relative to the highest
// launch, release phase and lateral speed relative to 114 m/s.
export function fountainSeeds() {
  // Interleave the streams so even the smaller stereo budget covers
  // the entire fountain. Stratify ages along each arc to avoid popping.
  const seeds = new Float32Array(grainCount * 4);
  let seed = 173;
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  // Golden angle between adjacent streams, golden ratio between
  // successive releases. Angular width and relative speeds are artistic.
  const streams = Array.from({ length: 160 }, (_, i) => ({
    angle: (i * 2.39996323) % (2 * Math.PI),
    speed: .985 + .015 * random() - .135 * random() ** 5,
    lateral: .32 + 1.01 * random(),
    phase: random(),
  }));
  for (let i = 0; i < seeds.length / 4; i++) {
    const stream = streams[i % streams.length];
    const fuzz = i % 7 < 2 ? .32 : .042;
    seeds[4 * i] = stream.angle + (random() - .5) * fuzz * 2;
    seeds[4 * i + 1] = stream.speed;
    seeds[4 * i + 2] = (stream.phase + Math.floor(i / streams.length) * .61803399) % 1;
    seeds[4 * i + 3] = stream.lateral + (random() - .5) * fuzz;
  }
  return seeds;
}

// Galileo PIA00703 gives approximate plume heights, not launch velocities.
// Compare both at one invented vent, with equal horizontal speeds. A flat
// tangent plane and constant g make this a flight model, not a deposit map.
const horizontal = 100;
function arc(name: string, km: number, color: string) {
  const speed = Math.sqrt(2 * km * 1000 * io.gravity);
  const flight = (2 * speed) / io.gravity;
  return { name, km, color, speed, flight, height: (km * 1000) / meters, range: (horizontal * flight) / meters };
}
export const plumeArcs = [arc('Prometheus', 75, '#ffc464'), arc('Pillan', 140, '#66eeff')];
export const plumeCycle = plumeArcs[1].flight + 65;
export const plumeLabel = 'Compare plume heights';
export const hidePlumeLabel = 'Hide plume paths';
export const plumeStory =
  'Two simulated grains leave the same imagined vent together. Gold reaches about 75 km, like the plume Galileo saw at Prometheus. Blue reaches about 140 km, like Pillan. They move sideways at the same speed. Blue starts faster upward, so it stays aloft longer and travels farther. We use constant gravity, a flat launch plane and 60× time. These are illustrative paths, separate from the blue plume. Galileo saw two different volcanoes.';
export function plumeGuide(visible?: boolean) {
  return visible
    ? 'The gold Prometheus and blue Pillan paths show simulated grains at equal sideways speeds. Offer “hide plume paths”.'
    : 'Offer “compare plume heights” to hover and trace two simulated paths. New Horizons saw fountain-like strands at a different volcano, Tvashtar. The strands and colors here are illustrative.';
}
export function plumeRequest(message: string, active: boolean) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:we|you) )?(?:please )?/, '');
  if (
    /^(?:compare|show(?: me| us)?|trace|watch) (?:the |both |two )?(?:(?:two )?plumes|(?:volcanic )?plume (?:heights|paths|arcs)|prometheus and pillan|pillan and prometheus|plume grains|grains in the plume)$/.test(
      q,
    )
  )
    return 'show';
  if (/^(?:trace the grains|show both paths)$/.test(q)) return 'show';
  if (/^(?:hide|remove|turn off|stop) (?:the )?plume (?:comparison|paths|arcs|traces)$/.test(q)) return 'hide';
  if (
    active &&
    /^(?:why does (?:the )?(?:blue|one) (?:grain |one )?(?:go farther|stay up longer|go higher)|what are (?:the |those )?(?:two )?(?:arcs|paths|lines)|how (?:fast|high|far) (?:are they|do they go)|how long (?:are they in the air|do they fly|do they stay up))$/.test(
      q,
    )
  )
    return 'explain';
}
export function plumeAnswer() {
  return (
    plumeStory +
    ' In this model, ' +
    plumeArcs
      .map(
        ({ name, speed, flight }) =>
          name +
          ' needs about ' +
          Math.round(speed) +
          ' meters per second upward for a ' +
          (flight / 60).toFixed(1) +
          ' minute flight',
      )
      .join(' and ') +
    '. The assumed sideways speed is ' +
    horizontal +
    ' meters per second. Offer “hide plume paths” or “show me Galileo’s photo of the plume”.'
  );
}
