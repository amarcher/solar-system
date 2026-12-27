import { selkAnswer } from '../dragonfly/selk';
import { glintPath } from './glintPath';
import { reflectionPitch, reflectionYaw } from './seaLight';
import { photographic } from './kraken';
import type { Cruise } from './flight';
import { lander, titanFloor } from './titan';

export type TitanSample = {
  x: number;
  z: number;
  height: number;
  mare: boolean;
  speed: number;
  yaw: number;
  pitch?: number;
  course?: number;
};

// Mutable frame data. Only answer explicit questions, never publish per frame.
export class TitanMeter {
  private sample: TitanSample = { x: 0, z: 0, height: 0, mare: false, speed: 0, yaw: 0 };
  private ready = false;
  reset() {
    this.ready = false;
    this.sample.speed = 0;
    this.sample.course = undefined;
  }
  travel(dx: number, dz: number, seconds: number) {
    if (seconds <= 0) return;
    this.sample.speed = Math.hypot(dx, dz) / seconds;
    if (this.sample.speed > 0.05) this.sample.course = Math.atan2(-dx, -dz);
  }
  place(mare: boolean, yaw: number, cruise?: Cruise, pitch?: number) {
    this.sample.x = cruise?.east ?? 0;
    this.sample.z = cruise?.south ?? 0;
    this.sample.yaw = yaw;
    this.sample.pitch = pitch;
    this.sample.height = cruise?.height ?? titanFloor(0, 0, mare) + 1.65;
    this.sample.mare = mare;
    this.ready = true;
  }
  glintCue() {
    const { mare, x, z, height } = this.sample;
    if (!this.ready || !mare || !photographic || !(height > 0)) return '';
    return lightPath[glintPath(x, z, height).state];
  }
  answer(question: string, mare: boolean) {
    return titanReading(question, () => (this.ready && this.sample.mare === mare ? this.sample : undefined));
  }
}

export const titanReadingBrief =
  'The speaker icon controls imagined wind and shore sounds. Only the visitor can enable them. On request, offer “How high are we?” or “How fast are we going?” Use only the latest reading. These are simulated distances and speeds at the moment of the question.';

export const glintHint = ' Offer “Where is the reflection?” for a live terrain check. Do not assume the glint is visible.';

const subjects = {
  glint:
    /^(?:where is|where should (?:i|we) look to see|which way is|how far (?:away )?is|can (?:i|we) see|why (?:can(?:not|['’]t) (?:i|we) see|is (?:there )?no)|what is blocking|is (?:a |the )?(?:bank|cliff|land|shore) blocking) (?:the |that )?(?:sun is |solar )?(?:sun ?glint|glint|reflection)(?: from here)?$/,
  speed:
    /^(?:how fast (?:are we|am i) (?:going|flying|moving|traveling|travelling)|what is (?:our|my|the) (?:ground ?|flight )?speed)$/,
  height:
    /^(?:how (?:high|far up|low) (?:are we|am i)(?: (?:above|over|off) (?:the )?(?:ground|surface|water|waves|sea|ice|dunes))?|what is (?:my|our|the) (?:altitude|height|clearance)|how far (?:above|off) the (?:ground|surface|water) (?:are we|am i))$/,
  below:
    /^(?:what is (?:directly )?(?:under|beneath|below) (?:us|me)|what (?:are we|am i) flying over|are we over (?:land|water|liquid|the sea))$/,
  shore:
    /^(?:how (?:far|close) (?:are we |am i |is |away is |is it )?(?:from |to |until )?(?:the )?(?:nearest )?(?:shore|shoreline|coast|bank|land)(?: from (?:here|us|me))?|where is (?:the )?(?:nearest )?(?:shore|shoreline|bank|land))$/,
  ahead:
    /^(?:how far ahead is (?:the )?(?:shore|shoreline|bank|land)|how far (?:is it |is )?(?:to )?(?:the )?(?:shore|shoreline|bank|land)(?: straight)? ahead|is there (?:land|a bank) (?:straight )?ahead)$/,
  craft:
    /^(?:where is (?:the )?dragonfly(?: from here)?|how far (?:away )?is dragonfly(?: from (?:here|us|me))?|how (?:far|close) (?:are we|am i) (?:from|to) dragonfly|which way is dragonfly)$/,
};

function metres(distance: number) {
  if (distance < 0.1) return 'less than 10 cm';
  return 'about ' + (distance < 10 ? distance.toFixed(1) : Math.round(distance)) + ' m';
}

function direction(yaw: number, x: number, z: number) {
  const delta = Math.atan2(-x, -z) - yaw;
  const angle = Math.atan2(Math.sin(delta), Math.cos(delta));
  const sector = Math.round((angle * 4) / Math.PI);
  return [
    'straight ahead',
    'ahead to your left',
    'to your left',
    'behind you on the left',
    'behind you',
    'behind you on the right',
    'to your right',
    'ahead to your right',
  ][(sector + 8) % 8];
}

// Seek the first crossing of mean sea level in the local terrain.
// Bound this on-demand search and stop each ray at the best distance so far.
function waterline(s: TitanSample, ahead: boolean) {
  let best = Infinity;
  let bearing = 0;
  const rays = ahead ? 1 : 72;
  for (let i = 0; i < rays; i++) {
    const angle = (ahead ? (s.course ?? s.yaw) : 0) + (i * Math.PI * 2) / rays;
    const x = -Math.sin(angle),
      z = -Math.cos(angle);
    for (let d = 0.25; d <= 160 && d < best; d += 0.25) {
      if (titanFloor(s.x + d * x, s.z + d * z, true) > 0) {
        best = d;
        bearing = angle;
        break;
      }
    }
  }
  if (!Number.isFinite(best))
    return ahead
      ? 'The next 160 m along that heading were open liquid in the model.'
      : 'I found no shore within 160 m in this model.';
  const side = direction(s.yaw, -Math.sin(bearing), -Math.cos(bearing));
  return (
    'In the model, ' +
    (ahead
      ? 'the shore along ' + (s.course === undefined ? 'your line of sight' : 'your flight path')
      : 'the nearest shore I found') +
    ' was ' +
    metres(best) +
    ' away, ' +
    side +
    '.'
  );
}

const lightPath = {
  land: 'That spot is on land. Try “show me the basin” for open liquid.',
  hidden: 'A bank hides the patch of liquid that would reflect the Sun. Try “show me the basin”.',
  shadow: 'We can see toward the liquid, but a ridge blocks direct sunlight on that spot. Try “show me the basin”.',
  open: 'The terrain leaves the light path open. Haze can soften the glint and waves spread it out.',
};

function glintReading(s: TitanSample) {
  if (!s.mare) return 'We’re in the dunes. Ask to see Kraken Mare for the reflection.';
  if (!photographic) return 'This simplified sea uses different lighting. Try the photographic Kraken Mare view.';
  if (!(s.height > 0)) return 'Ask again from above the sea.';
  const { distance, state } = glintPath(s.x, s.z, s.height);
  const delta = reflectionYaw - s.yaw;
  const turn = Math.atan2(Math.sin(delta), Math.cos(delta));
  const degrees = (radians: number) => Math.round(Math.abs(radians) * 180 / Math.PI);
  const bearing = degrees(turn) < 4 ? 'straight ahead'
    : degrees(turn) > 176 ? 'behind you'
    : degrees(turn) + ' degrees to your ' + (turn > 0 ? 'left' : 'right');
  const point = 'In our model, a flat sea would reflect the Sun toward you from ' +
    metres(distance) + ' away horizontally, ' + bearing + '. ';
  if (state !== 'open') return point + lightPath[state];
  const dip = reflectionPitch - (s.pitch ?? 0);
  const tilt = degrees(dip) < 4 ? 'Keep this tilt.' :
    'Look ' + degrees(dip) + ' degrees ' + (dip < 0 ? 'down' : 'up') + (s.pitch === undefined ? ' from level.' : '.');
  return point + tilt + ' ' + lightPath.open;
}

export function titanReading(question: string, read: () => TitanSample | undefined) {
  const q = question
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .replace(/['’]s\b/g, ' is')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could) you tell (?:us|me) /, '')
    .replace(/ (?:right now|now|at the moment)$/, '');
  const topic = Object.entries(subjects).find(([, pattern]) => pattern.test(q))?.[0];
  if (!topic) return;
  const s = read();
  if (!s) return 'The flight view is changing. Ask again when the camera settles.';
  if (topic === 'glint') return glintReading(s);
  if (topic === 'speed')
    return s.speed < 0.05
      ? 'Our simulated ground speed was zero.'
      : 'Our simulated ground speed was about ' +
          s.speed.toFixed(1) +
          ' m/s (' +
          Math.round(s.speed * 3.6) +
          ' km/h).';
  if (topic === 'craft') {
    if (s.mare)
      return 'The parked Dragonfly model is at the dunes. The sea and dunes are separate illustrated sites, so there is no measured distance between them.';
    const x = lander.x - s.x,
      z = lander.z - s.z;
    if (Math.hypot(x, z) < 0.5) return 'We were directly over the parked Dragonfly model.';
    return (
      'The parked Dragonfly model was ' +
      metres(Math.hypot(x, z)) +
      ' away horizontally, ' +
      direction(s.yaw, x, z) +
      '.'
    );
  }
  const floor = titanFloor(s.x, s.z, s.mare);
  const land = s.mare && floor > 0;
  if (topic === 'shore' || topic === 'ahead') {
    if (!s.mare) return 'This dune scene has no shoreline. Try “Show me Kraken Mare”.';
    if (land) return 'We were already over solid ground on the modeled coast.';
    return waterline(s, topic === 'ahead');
  }
  const surface = !s.mare ? 'the dunes' : land ? 'rocky ground' : 'the mean level of Kraken Mare';
  if (topic === 'below')
    return !s.mare
      ? 'We were over the modeled dunes.'
      : land
        ? 'There was rocky ground below us in the model.'
        : 'There was liquid below us in the Kraken Mare model.';
  if (s.height <= floor) return 'Our viewpoint was at or below the modeled surface.';
  return 'In the model, our viewpoint was ' + metres(s.height - floor) + ' above ' + surface + '.';
}

// Match explicit questions only. Each answer points to an existing observation
// or mission map, with the source credit on the opened image.
export type TitanAnswer = { scene: 'canyons' | 'huygens' | 'radar' | 'sunglint' | 'landingMap'; answer: string };
export function titanSurfaceAnswer(question: string, mare: boolean): TitanAnswer | undefined {
  const q = question.trim().toLowerCase().replace(/[.,!?]/g, ' ').replace(/’/g, "'")
    .replace(/\s+/g, ' ').trim().replace(/^(?:hey )?stella /, '');
  const real = /^(?:is (?:this|that|this view) real|is this (?:a (?:real )?photo|real footage)|what here is real)$/.test(q);
  if (mare && photographic && /^(?:are (?:these|those|the) (?:rocks|rock layers|rock textures|layers) real|where (?:did|does) (?:the |this )?(?:rock |cliff )?texture come from|is (?:this|that) (?:a |the )?(?:real )?(?:rock|cliff) (?:photo|texture))$/.test(q))
    return {
      scene: 'canyons',
      answer: 'We imagined these cliffs. We measured how coarse and fine the grain looks in a Mars rover photo, then generated new patterns for the rock. Cassini mapped real canyons elsewhere on Titan. Try “Show me Vid Flumina”.',
    };
  if (/^(?:what did huygens see|did huygens (?:land on titan|take (?:a photo|pictures))|are (?:these|those|the) (?:stones|rocks|pebbles) real|is this where huygens landed)$/.test(q))
    return {
      scene: 'huygens',
      answer: 'Huygens landed on Titan in 2005 and photographed rounded, pebble-sized objects. Our landscape is imagined at a different site. Try “Show me the Huygens photo”.',
    };
  const landing = /^(?:is this where dragonfly (?:will land|landed|is going to land)|is (?:this|that) (?:dragonfly's (?:actual |real )?landing site|the (?:real )?landing site)|where will dragonfly land|will dragonfly land (?:here|on (?:kraken mare|the sea)))$/.test(q);
  if (landing || (!mare && (real || /^are (?:these|the) dunes real$/.test(q))))
    return {
      scene: 'landingMap',
      answer: 'NASA plans to land Dragonfly in Ahmakiq Undae, a dune field south of Selk Crater. ' +
        (mare ? 'Kraken Mare is far to the north.' : 'The dunes and parked craft here are imagined.') +
        ' The purple area on the map marks the region. Try “Show me Dragonfly’s landing map”.',
    };
  const destination = selkAnswer(q);
  if (destination) return {scene:'landingMap', answer:destination};
  if (/^(?:why is (?:it|everything|the sky|titan|the air) (?:so )?(?:hazy|orange|smoggy)|what (?:makes|causes) (?:the |this |that |titan's )?(?:orange )?haze|what(?: is|'s) (?:the |this |that )?(?:orange )?haze(?: made of)?|is (?:this|that|the) haze real)$/.test(q))
    return {
      scene: mare ? 'radar' : 'landingMap',
      answer: 'High above Titan, sunlight and energetic particles break apart methane and nitrogen. Some pieces join up to make the orange haze. ' +
        (mare ? 'Cassini used radar to see through it. Try “Show me Cassini radar”.' : 'We imagined the color of this view. Try “Show me Dragonfly’s landing map”.'),
    };
  if (!mare) return;
  if (/^(?:are (?:these|the|those) (?:cliffs|channels|canyons|inlets|gullies|rock towers) real|(?:how (?:did|were)|what (?:made|carved|formed)) (?:those|these|the) (?:cliffs|canyons|channels|inlets|gullies)(?: form| formed)?|does titan have (?:rivers|canyons)|what is vid flumina|how deep are (?:the canyons on titan|titan's canyons))$/.test(q))
    return {
      scene: 'canyons',
      answer: 'We imagined these cliffs at Kraken Mare. At a different sea, Ligeia Mare, Cassini found flooded canyons up to 570 metres deep. Flowing liquid may have carved them. Try “Show me Vid Flumina”.',
    };
  if (photographic && /^(?:is (?:this|that|the) (?:low |drifting )?(?:fog|mist)(?: real| methane)?|did cassini (?:ever )?(?:see|detect|find) (?:this |that |the )?(?:fog|mist)(?: here| on titan| over kraken mare)?|what(?: is|'s) (?:this |that |the )?(?:fog|mist)(?: made of)?|why is it (?:so )?(?:foggy|misty)|what(?: is|'s) the difference between (?:fog|mist) and haze)$/.test(q))
    return {
      scene: 'radar',
      answer: 'Fog forms from tiny droplets near the ground. Titan’s orange haze forms much higher up. Cassini found evidence of fog near Titan’s south pole. Kraken Mare is in the north. We imagined the drifting mist here. Try “Lift the mist” to see the cliffs through just the orange haze, or “Show me Cassini radar” for the real northern seas.',
    };
  if (photographic && /^(?:what (?:makes|causes) (?:the |those |these )?(?:ripples|waves)|why (?:is|are) (?:the |those |these |some )?(?:water|sea|patches|waves|ripples|spots) (?:so |more )?(?:calm|calmer|smooth|smoother|rough|rougher|different)(?: here| there| near (?:the )?(?:shore|cliffs|rocks))?|is (?:this|the) wind real)$/.test(q))
    return {
      scene: 'sunglint',
      answer: 'Watch the reflection. In our model, gusts ruffle the surface. Behind cliffs the little ripples fade, but long swells keep rolling. We imagined this wind. Try “Show me Cassini’s glint” to see the real reflection from space.',
    };
  if (/^(?:did cassini (?:really )?(?:see|photograph|capture) (?:a |the |this |that )?(?:sun ?glint|glint|reflection|sunlight)|is (?:this|that|the) (?:sun ?glint|glint|reflection) real|what is (?:that|the) (?:glint|bright spot))$/.test(q))
    return {
      scene: 'sunglint',
      answer: 'Cassini caught sunlight bouncing off Kraken Mare in 2014. The reflection was so bright it overwhelmed the detector. Our flight uses a lower Sun. Try “Show me Cassini’s glint”.',
    };
  if (real || /^(?:is (?:this|that|it) (?:water|methane|liquid methane|a real sea)|is (?:kraken mare|the sea|this sea) real|are (?:these|the|those) (?:waves|shores) real|what(?: is|'s) (?:this|the) (?:sea|liquid)(?: made of)?|what are we flying over)$/.test(q))
    return {
      scene: 'radar',
      answer: 'Kraken Mare is a real sea of liquid hydrocarbons such as methane and ethane. We imagined these cliffs and waves. Look for the dark sea at lower right on Cassini’s map. Try “Show me Cassini radar”.',
    };
}
