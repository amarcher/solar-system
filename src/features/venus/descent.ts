import { MathUtils } from 'three';
import { terrainSource } from '../pilot/rockyWorld';

export const title = 'Descent to Venus';
export const route = '/planets/venus';
export const hint =
  'Offer “Take me down through the clouds of Venus”, then “show the pressure balloon”, “resume” and “match air temperature”.';
export const facts = 'https://science.nasa.gov/venus/venus-facts/';
export const reference = 'https://ntrs.nasa.gov/citations/20150006858';
export const venera = 'https://ntrs.nasa.gov/citations/19840015391';
export const clouds =
  'https://www.esa.int/articles/about-us/directorates/science/venus-express/new-details-on-venusian-clouds-revealed';
export const greenhouse =
  'Sunlight warms the ground. The ground gives off infrared light. Thick carbon dioxide absorbs and re-emits much of it, slowing the escape of heat. The surface gets hot enough to melt lead.';
export const credit =
  'Artist’s descent near the Venera 13 region. Local rocks, enlarged droplets, clouds, visibility and flight timing are illustrated. Readings follow a simplified atmosphere, independent of the Orrery date.';
export const gasSource =
  'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/equation-of-state-ideal-gas-2/';
export const balloonNote =
  'Dashes mark the volume at 50.4 km. Above that, both shapes scale to fit. Blue gas stays at 73 °C. Coral matches the air. This ideal gas model assumes no leaks, skin tension or material failure.';
export const referenceHeight = 50.4;
export const lengthSeconds = 48;
// Rounded reference profile, altitude (km), temperature (°C), pressure (bar).
// Lodders & Fegley, The Planetary Scientist’s Companion, table 5.3.
// Pressure falls roughly exponentially with altitude. Interpolate in log space.
const profile = [
  [0, 462, 92.1],
  [5, 424, 66.65],
  [10, 385, 47.39],
  [15, 348, 33.04],
  [20, 306, 22.52],
  [25, 264, 14.93],
  [30, 222, 9.85],
  [35, 180, 5.92],
  [40, 143, 3.5],
  [45, 110, 1.98],
  [50, 77, 1.066],
  [55, 27, 0.531],
  [60, -10, 0.236],
  [65, -30, 0.098],
  [70, -43, 0.0369],
  [80, -76, 0.00476],
];
function conditions(km: number) {
  const height = MathUtils.clamp(km, 0, 80);
  const next = profile.findIndex(([alt]) => alt >= height);
  const [b, tb, pb] = profile[next];
  const [a, ta, pa] = profile[Math.max(0, next - 1)];
  const t = next ? (height - a) / (b - a) : 0;
  return {
    celsius: MathUtils.lerp(ta, tb, t),
    bar: Math.exp(MathUtils.lerp(Math.log(pa), Math.log(pb), t)),
  };
}
export function air(km: number) {
  const state = conditions(km);
  return { ...state, celsius: Math.round(state.celsius) };
}

const initial = conditions(referenceHeight);
// Equal external and internal pressure. From PV=nRT, compare absolute
// temperatures before rounding the displayed reading.
export function gasVolume(km: number, thermal: boolean) {
  const local = conditions(km);
  return (initial.bar / local.bar) * (thermal ? (local.celsius + 273.15) / (initial.celsius + 273.15) : 1);
}

// Constant log-height speed on final approach, eased at both ends.
// Height is measured above the landing site. The eye stays 1.7 m above it.
const keys = [
  [0, 76],
  [8, 68],
  [16, 45],
  [21, 14],
  [27, 2.4],
  [33, 0.27],
  [39, 0.025],
  [44, 0.0025],
  [lengthSeconds, 0],
];
const log = (h: number) => Math.log(h + 0.0017);
function rate(i: number) {
  if (!i || i === keys.length - 1) return 0;
  const slope = (j: number) => (log(keys[j + 1][1]) - log(keys[j][1])) / (keys[j + 1][0] - keys[j][0]);
  return 2 / (1 / slope(i - 1) + 1 / slope(i));
}
export function altitude(seconds: number) {
  if (seconds <= 0) return 76;
  if (seconds >= lengthSeconds) return 0;
  const i = keys.findIndex(([time]) => time > seconds) - 1;
  const [a, x] = keys[i],
    [b, y] = keys[i + 1];
  const t = (seconds - a) / (b - a);
  const s = t * t * (3 - 2 * t);
  return Math.max(
    0,
    Math.exp(
      MathUtils.lerp(log(x), log(y), s) + (b - a) * t * (1 - t) * ((1 - t) * rate(i) - t * rate(i + 1)),
    ) - 0.0017,
  );
}
export function timeAt(km: number) {
  if (km <= 0) return lengthSeconds;
  if (km >= 76) return 0;
  let a = 0,
    b = lengthSeconds;
  for (let k = 0; k < 26; k++) {
    const mid = (a + b) * 0.5;
    if (altitude(mid) > km) a = mid;
    else b = mid;
  }
  return (a + b) / 2;
}
export function readout(h: number) {
  const { bar, celsius } = air(h);
  return (
    (h < 1 ? Math.round(h * 1000) + ' m' : h.toFixed(1) + ' km') +
    '   ·   ' +
    celsius +
    ' °C   ·   ' +
    bar.toPrecision(3) +
    ' bar'
  );
}
function clean(m: string) {
  return m
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
}
export function requestDescent(m: string, local = false) {
  const q = clean(m);
  return (
    /^(?:start|show(?: me| us)?|open|watch|replay) (?:the |a )?(?:descent (?:to|on|through) venus|venus descent|venera descent)$/.test(
      q,
    ) ||
    /^(?:fly|descend|dive|take me|take us|go) (?:down )?(?:through|into|below) (?:the )?(?:venus(?:['’]s?)? clouds|clouds (?:of|on) venus|venus(?:['’]s?)? atmosphere)$/.test(
      q,
    ) ||
    /^(?:take me down to|descend to|land on) (?:the surface of )?venus$/.test(q) ||
    (local && /^(?:start the descent|descend|fly through the clouds|take me down|land here)$/.test(q))
  );
}
export class Descent {
  seconds = 0;
  paused: boolean;
  loaded = false;
  notes = false;
  instruments = false;
  room = false;
  balloon = false;
  thermal = false;
  get gasReading() {
    const percent = gasVolume(this.height, this.thermal) * 100;
    if (Math.abs(percent - 100) < 0.05) return '100%';
    return percent.toFixed(percent < 10 ? 2 : percent < 100 ? 1 : 0) + '%';
  }
  get balloonLabel() {
    return this.balloon ? 'Hide pressure balloon' : 'Show pressure balloon';
  }
  get thermalLabel() {
    return this.thermal ? 'Hold gas temperature constant' : 'Match air temperature';
  }
  restoreBalloon(query: string) {
    const mode = new URLSearchParams(query).get('balloon');
    if (mode === '1' || mode === 'thermal') {
      this.instruments = true;
      this.setBalloon(true, mode === 'thermal');
    }
  }
  setBalloon(on: boolean, thermal = false) {
    if (on && !this.balloon) {
      if (this.heat) this.paused = true;
      this.heat = false;
      this.instruments = true;
      this.target = 0;
      this.pitch = -0.24;
      this.zoom = 1;
      if (this.height > referenceHeight) {
        this.seconds = timeAt(referenceHeight);
        this.paused = true;
      }
    }
    this.balloon = on;
    this.thermal = on && thermal;
    this.changed();
  }
  heat = false;
  heatTime = 0;
  readonly reduced: boolean;
  zoom = 1;
  target = 0;
  pitch = -0.24;
  constructor(reduced: boolean) {
    this.reduced = reduced;
    this.paused = reduced;
  }
  get height() {
    return altitude(this.seconds);
  }
  get stage() {
    const h = this.height;
    return h >= 70
      ? 'Above the clouds'
      : h > 53
        ? 'Sulfuric acid clouds'
        : h >= 48
          ? 'Near Earth pressure'
          : h > 45
            ? 'Lower clouds'
            : h > 5
              ? 'Below the clouds'
              : h > 0.1
                ? 'Volcanic hills'
                : h > 0
                  ? 'Final approach'
                  : 'On the surface';
  }
  private listeners = new Set<() => void>();
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () =>
    [
      this.heat,
      this.balloon,
      this.thermal,
      this.loaded,
      this.stage,
      this.notes,
      this.paused,
      this.instruments,
      this.room,
      this.paused ? this.seconds : Math.floor(this.seconds / (this.notes || this.instruments ? 1 : 5)),
    ].join('/');
  changed() {
    this.listeners.forEach((cb) => cb());
  }
  ready() {
    this.loaded = true;
    this.changed();
  }
  setRoom(room: boolean) {
    if (this.room === room) return;
    this.room = room;
    this.paused = true;
    this.changed();
  }
  tick(dt: number) {
    if (!this.loaded || this.paused) return;
    if (this.heat) {
      this.heatTime += Math.min(dt, 0.1);
      return;
    }
    const prev = this.snapshot();
    this.seconds = Math.min(lengthSeconds, this.seconds + Math.min(dt, 0.1));
    if (this.seconds === lengthSeconds) this.paused = true;
    if (prev !== this.snapshot()) this.changed();
  }
  setHeat(visible: boolean) {
    if (visible) {
      this.balloon = this.thermal = false;
      this.seconds = lengthSeconds;
      this.heatTime = 0;
    }
    this.heat = visible;
    this.paused = !visible || this.reduced;
    this.changed();
  }
  seek(s: number) {
    this.heat = false;
    this.seconds = MathUtils.clamp(s, 0, lengthSeconds);
    this.paused = true;
    this.changed();
  }
  stop(km: number) {
    this.seek(timeAt(km));
  }
  drag(yaw: number, pitch = this.pitch) {
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, -1.56, 1.56);
  }
  magnify(z: number) {
    this.zoom = MathUtils.clamp(z, 0.65, 4);
  }
  replay() {
    this.heat = false;
    this.seconds = this.balloon ? timeAt(referenceHeight) : 0;
    this.paused = false;
    this.target = 0;
    this.pitch = -0.24;
    this.zoom = 1;
    this.changed();
  }
  brief() {
    return (
      '[' +
      title +
      '] ' +
      (this.loaded
        ? this.stage +
          (this.paused ? ' paused.' : this.heat ? ' tracing heat.' : ' descending.') +
          ' Estimated ' +
          readout(this.height)
        : 'Loading terrain.') +
      ' ' +
      (this.room ? 'Probe window in the room. Only the visitor can choose Go to space. ' : '') +
      terrainSource('venus') +
      ' ' +
      credit +
      ' ' +
      (this.balloon
        ? ' Pressure balloon. ' +
          this.gasReading +
          ' of initial volume. ' +
          (this.thermal ? 'Gas matches ambient temperature. ' : 'Gas temperature held constant. ') +
          balloonNote +
          ' Offer “match air temperature”, “hold gas temperature constant” or “hide balloon”. '
        : ' Offer “show pressure balloon” for a gas compression experiment. ') +
      greenhouse +
      (this.heat
        ? ' Symbolic paths visible. Red pulses leave the ground, amber pulses show energy re-emitted in different directions. Distances and timing are illustrative.'
        : ' Offer “show me the greenhouse effect” to land and trace heat.') +
      ' Say “stop at Earth pressure”, “land”, “replay”, “resume”, “pause” or “go back”.'
    );
  }
  command(message: string, back: () => void) {
    const q = clean(message);
    const match = q.match(/^(?:stop|pause|take me|go) (?:to|at) (\d{1,2})(?: km| kilometers?| kilometres?)$/);
    if (/^(?:back|go back|back to venus|return to orbit)$/.test(q)) {
      back();
      return 'Returning to Venus.';
    }
    if (/^(?:show(?: me)?|hide|remove|add) (?:the |a )?(?:pressure )?balloon$/.test(q)) {
      const show = !/^(hide|remove)/.test(q);
      if (show) this.instruments = true;
      this.setBalloon(show, this.thermal);
    } else if (
      this.balloon &&
      /^(?:match (?:the )?(?:air|ambient) temperature|warm (?:the )?gas|let (?:it|the gas) heat up)$/.test(q)
    )
      this.thermal = true;
    else if (this.balloon && /^(?:hold|keep) (?:the )?(?:gas )?temperature constant$/.test(q))
      this.thermal = false;
    else if (this.balloon && /^(?:what|why|how).*?(?:balloon|gas|volume|shrink)/.test(q)) return this.brief();
    else if (/^(?:replay|restart|start over)(?: the descent)?$/.test(q)) this.replay();
    else if (/^(?:play|resume|descend|continue|keep going)(?: the descent| motion)?$/.test(q)) {
      if (!this.heat && this.seconds === lengthSeconds) this.replay();
      else this.paused = false;
    } else if (/^(?:pause|stop|hold)(?: here| the descent| motion)?$/.test(q)) this.paused = true;
    else if (/^(?:show me the surface|land|land here|go to the ground|take me to the surface)$/.test(q))
      this.stop(0);
    else if (
      /^(?:stop at|show me|go to|take me to) (?:earth(?:['’]s)? pressure|one atmosphere|earth sea level pressure)$/.test(
        q,
      )
    )
      this.stop(50.4);
    else if (
      /^(?:show(?: me)?|trace|hide) (?:the )?(?:heat|infrared|greenhouse effect|infrared paths)$/.test(q)
    ) {
      if (!q.startsWith('hide') || this.heat) this.setHeat(!q.startsWith('hide'));
    } else if (match) {
      if (+match[1] > 76) return 'Choose an altitude between 0 and 76 km.';
      this.stop(+match[1]);
    } else if (/^(?:show|hide) (?:the )?(?:instruments|readings)$/.test(q))
      this.instruments = q.startsWith('show');
    else if (
      /^(?:how (?:hot|high|far)|why .*hot|what.*(?:pressure|temperature|altitude)|read the instruments)/.test(
        q,
      )
    )
      return this.brief();
    else return;
    this.changed();
    return this.brief();
  }
}
