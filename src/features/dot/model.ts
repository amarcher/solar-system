import { MathUtils, Vector3, Quaternion, Matrix4 } from 'three';

export const title = 'A Pale Blue Dot';
export const photoURL = 'https://science.nasa.gov/photojournal/pale-blue-dot-revisited/';
export const missionURL = 'https://science.nasa.gov/mission/voyager/voyager-1/';
export const source = '/data/PIA23645.jpg';
export const credit =
  'NASA/JPL-Caltech · Voyager 1. Kevin M. Gill reprocessed this color composite in 2020. The route and approach are reconstructions. World sizes, the Earth–Moon gap and speed change for clarity. Clouds and 2016 night lights are illustrative.';
export const dot = [0.59475744, 0.51972185] as const;
export const chapters = [
  [
    0,
    'A photograph from space',
    'On February 14, 1990, Voyager 1 turned its camera back toward the Sun. Can you find Earth in this photograph? Look just right of center, inside a streak of light.',
  ],
  [
    10,
    'The speck',
    'That blue speck is Earth. Our entire planet was narrower than one pixel in the original camera. The streak is sunlight scattered inside the camera. Zooming in makes the speck bigger, but it can’t reveal continents.',
  ],
  [
    16,
    'Leaving home',
    'Follow the gold trail from the Sun’s neighborhood. Voyager 1 left Earth in September 1977. The two large worlds mark where it met Jupiter and Saturn. The faint curves trace their orbits.',
  ],
  [
    21,
    'Jupiter',
    'In March 1979 Voyager 1 swept past Jupiter. Its pictures revealed active volcanoes on Io. Follow the bend in the gold line. Jupiter’s gravity changed the spacecraft’s direction.',
  ],
  [
    26,
    'Saturn',
    'In November 1980 Voyager 1 passed Saturn and its moon Titan. Drag to see the path climb out of the plane where most of the planets orbit the Sun.',
  ],
  [
    33,
    'Looking back',
    'The gold point is Voyager 1 on the day of the picture. The blue line connects it with Earth. From that far away, Earth and the Sun appeared less than two degrees apart.',
  ],
  [
    39,
    'Following the light',
    'The light that reached the camera had left Earth about five hours and 37 minutes earlier. Follow the beam back to where Earth was then. This is a reconstructed trip, with distance and time compressed.',
  ],
  [
    48,
    'Two worlds',
    'Look for the smaller world beside Earth. The Moon was roughly four hundred thousand kilometers from us. That gap is more than thirty Earths across. From Voyager the pair fit into a tiny patch of sky.',
  ],
  [
    61,
    'Home',
    'We’ve reached the planet inside that speck. Drag to explore its night side. The clouds and city lights are illustrative. Return to the photograph and see if you can find home without the guide.',
  ],
] as const;
// Optional spoken field notes. The shorter chapter lines also fit the
// headset card. The visitor decides when to read and when to move on.
const observations = [
  'Give yourself a few seconds before moving closer. Trace that streak toward the bright lower edge. The Sun lies in that direction, outside the frame. Voyager took this portrait on the same day its cameras went quiet. Imagine getting one last chance to point a camera anywhere in the solar system. What would you choose?',
  'Try zooming a little closer. The fuzzy spot spreads out, yet no new coastline appears. A detector can collect light from something too small to resolve. That is why a distant star can show up in a photograph. This image combines three exposures made through different filters. The colors help us see the signal.',
  'Now we are in a model. Find the little gold light near the Sun. That is our spacecraft. Imagine putting your finger on the first bend you expect it to make. Which of the two giant planets will it reach first? Start the clock to follow it, or move one stop at a time.',
  'Try turning the path a little. See where the line curves past the striped planet? A spacecraft falling toward a moving planet gains speed. It gives some back on the way out. What makes a flyby useful is the change in direction. Measured from the Sun, a well aimed encounter can leave the spacecraft moving faster.',
  'Find the two faint loops. They give you a reference for the plane of the solar system. Turn them nearly edge on, then follow the path beyond the rings. The encounter that let Voyager see Titan up close sent it high above that plane. Its sister spacecraft, Voyager 2, went on to Uranus and Neptune.',
  'Hold one finger at arm’s length. From Voyager, sunlight and the light from Earth came from directions about a fingertip apart. Imagine trying to photograph a firefly beside a searchlight. The glare that made this observation difficult also produced the streak across the picture. Can you trace the shorter way home?',
  'The spacecraft recorded the picture at four forty eight in the morning, Universal Time, on February fourteenth. When that light left Earth it was still February thirteenth by the same clock. Imagine an observer waving at Voyager. Even a perfect telescope on board would have seen that wave hours after it happened.',
  'Use the three circles to put the worlds at true scale. How many Earths would fit in the empty space? Each gold marker finishes a group of five. The Moon follows an elongated orbit, so the answer changes during the month. The number you find here belongs to the moment the light left Earth.',
  'Think of someone who lives far from you. How long would a visit take by car, by train, or by plane? Now place both of you on this globe. Move back through the Moon’s neighborhood, then past the giant planets. When you return to the photograph, see how long you can keep both places in mind.',
];
export const length = 61;
export const earthRadius = 6371,
  moonRadius = 1737.4;
export function spacing(km: number) {
  const gap = km - earthRadius - moonRadius;
  const count = Math.floor(gap / (earthRadius * 2));
  return { gap, count, unit: 1.76 / km, first: earthRadius * 2 + (gap - count * 2 * earthRadius) / 2 };
}
const gapLine =
  'Thirty Earths fit between the surfaces at this instant. Each fifth marker is gold. Turn the row to see how perspective can hide the distance.';
const clean = (m: string) =>
  m
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
export const dotRequest = (m: string) =>
  /^(?:(?:take (?:me|us) to|show(?: me| us)?|watch|play|begin|start|open|see|explore|visit) )?(?:(?:a|the|voyager (?:1|one)['’]s) )?pale blue dot(?: photograph| photo| journey| image)?$/.test(
    clean(m),
  );

type V = [number, number, number];
type Record1990 = {
  guides: V[][];
  apparent: { earth: V; sun: V };
  emitted: string;
  earth: V;
  moon: V;
  encounters: V[];
  path: V[];
};
function xyz([x, y, z]: V) {
  return new Vector3(x, z, -y);
}
export function decode(raw: Record1990) {
  const path = raw.path.map(xyz);
  const earth = xyz(raw.earth),
    moon = xyz(raw.moon);
  const ray = xyz(raw.apparent.earth);
  if (path.length !== 910 || Math.abs(ray.length() - 6055282228) > 100 || !Number.isFinite(ray.length()))
    throw Error('Unexpected track');
  const orientation = new Matrix4().lookAt(ray.clone().negate(), new Vector3(), new Vector3(0, 1, 0));
  const camera = new Quaternion().setFromRotationMatrix(orientation).invert();
  // Rotate the Greenwich meridian to sidereal time at emission, then
  // transform from equatorial to ecliptic axes. Approximate J2000 pole.
  const days = (Date.parse(raw.emitted.replace(' ', 'T') + 'Z') - Date.UTC(2000, 0, 1, 12)) / 86400000;
  const sidereal = (280.46061837 + 360.98564736629 * days) * MathUtils.DEG2RAD;
  const globe = new Quaternion()
    .setFromAxisAngle(new Vector3(1, 0, 0), -23.4393 * MathUtils.DEG2RAD)
    .multiply(new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), sidereal));
  return {
    path,
    earth,
    moon,
    guides: raw.guides.map((g) => g.map(xyz)),
    encounters: raw.encounters.map(xyz),
    camera,
    globe,
    range: ray.length(),
    angle: ray.angleTo(xyz(raw.apparent.sun)) * MathUtils.RAD2DEG,
  };
}
export const smooth = (x: number, a: number, b: number) => MathUtils.smoothstep(x, a, b);
export function trail(t: number) {
  const j = 545.50347 / 5,
    s = 1163.99028 / 5;
  if (t < 21) return j * smooth(t, 15, 21);
  if (t < 26) return j + (s - j) * smooth(t, 21, 26);
  return s + (909 - s) * smooth(t, 26, 33);
}
export class BlueDot {
  data?: ReturnType<typeof decode>;
  failed = false;
  photoReady = false;
  elapsed = 0;
  guide: 'silent' | 'reading' | 'moving' = 'silent';
  narrate() {
    if (!this.data || !this.photoReady || this.failed) return;
    this.guide = 'reading';
    this.notes = false;
    this.paused = false;
    this.changed();
  }
  stopGuide = () => {
    if (this.guide === 'silent') return;
    this.guide = 'silent';
    this.paused = true;
    this.changed();
  };
  finishReading(index: number) {
    if (this.guide !== 'reading' || index !== this.chapter) return;
    if (this.ruler || this.elapsed === length) return this.stopGuide();
    if (this.reduced) {
      this.elapsed = chapters[index + 1][0];
    } else this.guide = 'moving';
    this.changed();
  }
  paused: boolean;
  notes = false;
  target = 0;
  pitch = 0;
  zoom = 1;
  ruler = false;
  readonly reduced: boolean;
  constructor(reduced: boolean) {
    this.reduced = reduced;
    this.paused = reduced;
  }
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  changed() {
    this.listeners.forEach((f) => f());
  }
  get chapter() {
    return chapters.reduce<number>((a, [t], i) => (this.elapsed >= t ? i : a), 0);
  }
  get line() {
    return this.ruler ? gapLine : chapters[this.chapter][2];
  }
  get narration() {
    return this.ruler
      ? this.line +
          ' The gap between the two surfaces was about three hundred and ninety two thousand kilometers. Turn the chain toward you and see how the circles overlap. The distance stays the same.'
      : this.line + ' ' + observations[this.chapter];
  }
  get reading() {
    return this.failed
      ? 'Voyager data unavailable'
      : !this.data
        ? 'Loading Voyager 1'
        : this.ruler
          ? 'Earth to Moon at true scale'
          : chapters[this.chapter][1];
  }
  snapshot = () =>
    [
      this.paused,
      this.guide,
      this.notes,
      this.ruler,
      !!this.data,
      this.failed,
      this.photoReady,
      this.chapter,
      this.paused ? this.elapsed : '',
    ].join('/');
  ready(ok: boolean) {
    this.photoReady = ok;
    if (!ok) this.failed = true;
    this.changed();
  }
  async load() {
    try {
      const r = await fetch('/data/blue-dot.json', { signal: AbortSignal.timeout(12000) });
      if (!r.ok) throw Error();
      this.data = decode(await r.json());
    } catch {
      this.failed = true;
    }
    this.changed();
  }
  advance(dt: number) {
    if (this.paused || !this.data || !this.photoReady || this.failed) return;
    if (this.guide === 'reading') return;
    const index = this.chapter;
    const destination = this.guide === 'moving' ? chapters[index + 1][0] : length;
    this.elapsed = Math.min(destination, this.elapsed + Math.min(dt, 0.1));
    if (this.elapsed === destination) {
      if (this.guide === 'moving') this.guide = 'reading';
      else this.paused = true;
    }
    if (index !== this.chapter || this.elapsed === length) this.changed();
  }
  seek(value: number) {
    if (!Number.isFinite(value)) return;
    this.ruler = false;
    this.guide = 'silent';
    this.elapsed = MathUtils.clamp(value, 0, length);
    this.paused = true;
    this.changed();
  }
  compare() {
    const on = !this.ruler;
    this.reset();
    this.guide = 'silent';
    this.elapsed = 48;
    this.paused = true;
    this.ruler = on;
    this.changed();
  }
  step(dir: number) {
    if (this.chapter === chapters.length - 1 && dir > 0) this.reset();
    const next = chapters[(this.chapter + dir + chapters.length) % chapters.length][0];
    if (this.guide === 'silent') return this.seek(next);
    this.ruler = false;
    this.elapsed = next;
    this.narrate();
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -1.52, 1.52);
  }
  magnify(z: number) {
    this.zoom = MathUtils.clamp(z, 0.6, 2.4);
  }
  reset() {
    this.ruler = false;
    this.target = 0;
    this.pitch = 0;
    this.zoom = 1;
  }
  brief() {
    return (
      '[A Pale Blue Dot] ' +
      this.reading +
      '. ' +
      (this.paused ? 'Paused. ' : 'Playing. ') +
      this.line +
      ' ' +
      credit +
      ' Try “next stop”, “find Earth”, “show the flight path”, “show true scale”, “take me home”, “resume” or “back to the photo”.'
    );
  }
  command(m: string, back: () => unknown) {
    const q = clean(m);
    if (/^(?:go )?back(?: to earth)?$/.test(q)) {
      back();
      return 'Returning to Earth.';
    }
    if (/^(?:pause|stop|freeze)$/.test(q)) {
      this.guide = 'silent';
      this.paused = true;
    } else if (/^(?:play|continue|resume|replay|restart)$/.test(q)) {
      this.guide = 'silent';
      if (this.elapsed === length || q.startsWith('replay') || q === 'restart') {
        this.elapsed = 0;
        this.reset();
      }
      this.ruler = false;
      this.paused = false;
    } else if (
      /^(?:(?:show(?: me)?|use|see) )?(?:the )?(?:true scale|real scale|actual scale|real distance|gap to the moon|how many earths fit)$/.test(
        q,
      )
    ) {
      if (!this.ruler) this.compare();
    } else if (/^(?:restore size|hide the ruler|hide ruler)$/.test(q)) {
      if (this.ruler) this.compare();
    } else if (/^(?:next|previous)(?: stop| chapter| step)?$/.test(q))
      this.step(q.startsWith('next') ? 1 : -1);
    else if (/^(?:show(?: me)?|back to|return to) (?:the )?(?:photo|photograph|image)$/.test(q)) {
      this.reset();
      this.seek(0);
    } else if (/^(?:find|point (?:to|out)|show me) (?:the )?(?:earth|dot|speck)$/.test(q)) {
      this.reset();
      this.seek(10);
    } else if (/^(?:show(?: me)?|see) (?:the )?(?:route|flight path|whole path|path)$/.test(q)) {
      this.reset();
      this.seek(33);
    } else if (/^(?:take me home|fly home|go home|bring me home)$/.test(q)) {
      this.reset();
      this.guide = 'silent';
      this.elapsed = 33;
      this.paused = false;
    } else if (/^(?:show(?: me)?|see) (?:the )?(?:earth and moon|earth and the moon|moon)$/.test(q)) {
      this.reset();
      this.seek(48);
    } else if (/^(?:zoom in|closer|zoom out)$/.test(q))
      this.magnify(this.zoom * (q === 'zoom out' ? 0.7 : 1.45));
    else if (/(?:how far|how long|light time)/.test(q))
      return chapters[6][2] + ' The distance was about 6.06 billion kilometers.';
    else if (/(?:beam|streak|pixel|why.*blue)/.test(q))
      return chapters[1][2] + ' The image combines green, blue and violet filters in false color.';
    else return;
    this.changed();
    return this.brief();
  }
}
