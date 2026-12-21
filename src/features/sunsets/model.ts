import type { ObserverLocation } from '../../astronomy/types';
import { sunsetSamples, type Sample } from './site';
import { solargraphReport, sunsetReport } from '../../data/sunsets';

// Astronomy Engine, sunset of the 21st local day, Dec 2024 through Dec 2025.
// Recalculated in model.test.ts. Avoid loading the ephemeris in the headset.
export const azimuths = [
  241.964, 246.672, 258.29, 271.377, 285.405, 295.506, 299.312, 295.282, 284.769, 270.882, 257.168, 246.069,
  241.963,
];
const months = [
  'December',
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
];
export const sunsetTitle = 'A year of sunsets';
export const sunsetOffer =
  'Offer “show me a year of sunsets” for an illustrated comparison of calculated sunset directions. Wait for a request.';
export const solargraphOffer =
  'Offer “show me the northern sunsets” to compare sunset directions near Saint Petersburg at 60° north. Wait for a request.';
export function northernRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:see|open|watch|play|show(?: me| us)?) (?:a year of |the )?(?:northern sunsets|(?:saint|st\.?) petersburg sunsets|sunsets at (?:sixty|60) degrees north)[.!?]?$/i.test(
    message.trim(),
  );
}
export function sunsetRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:see|open|watch|play|show(?: me| us)?) (?:a |the )?(?:year of (?:california |santa monica )?sunsets|(?:california |santa monica )sunsets|sunset (?:comparison|simulation))[.!?]?$/i.test(
    message.trim(),
  );
}

export function siteSunsetRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:see|open|watch|play|show(?: me| us)?) (?:a year of |the )?sunsets (?:here|there|from (?:here|there|this (?:spot|site|location)))[.!?]?$/i.test(
    message.trim(),
  );
}

// Signed angular distance from west, including sunsets just past north.
const offset = (az: number) => ((az + 270) % 360) - 180;
export class Sunsets {
  northern = false;
  // Rounded reference near Saint Petersburg, independent of the camera site.
  // Same solar dates as California so the two horizons can be compared.
  static northernSky(reduced: boolean) {
    const view = new Sunsets(reduced);
    view.northern = true;
    const bearings = [
      219.614, 229.371, 250.543, 272.471, 296.422, 316.102, 325.139, 315.978, 295.835, 272.29, 249.273,
      228.686, 219.614,
    ];
    view.samples = bearings;
    view.span = 168;
    view.stops = bearings.map((a) => offset(a) / view.span);
    return view;
  }
  month = 0;
  playing: boolean;
  notes = false;
  comparing = false;
  get canCompare() {
    return typeof this.samples[6] === 'number' && typeof this.samples[12] === 'number';
  }
  get separation() {
    if (!this.canCompare) return;
    return Math.abs(this.stops[6] - this.stops[12]) * this.span;
  }
  get comparisonText() {
    if (this.status !== 'ready') return this.notice!;
    if (!this.canCompare) {
      const missing = [6, 12].filter((i) => typeof this.samples[i] === 'string');
      return (
        'No sunset on ' +
        missing.map((i) => months[i % 12] + ' 21 (' + this.samples[i] + ')').join(' or ') +
        '. There is no pair of sunset directions to measure here.'
      );
    }
    return (
      'From December 21 on the left to June 21 on the right, the sunset directions span ' +
      this.separation!.toFixed(1) +
      ' degrees along the western horizon in ' +
      this.year +
      '.'
    );
  }
  compare(enabled: boolean) {
    if (enabled && !this.canCompare) return;
    this.comparing = enabled;
    this.playing = false;
    this.changed();
  }
  private listeners = new Set<() => void>();
  samples: Sample[] = azimuths;
  span = 86;
  stops = azimuths.map((a) => offset(a) / 86);
  status: 'loading' | 'ready' | 'failed' = 'ready';
  readonly ready?: Promise<void>;
  readonly site?: ObserverLocation;
  readonly year: number;
  constructor(reduced: boolean, site?: ObserverLocation, year = site ? new Date().getUTCFullYear() : 2025) {
    this.site = site;
    this.year = year;
    if (site) {
      this.status = 'loading';
      this.samples = [];
      this.stops = Array(13).fill(10);
      this.ready = sunsetSamples(site, year)
        .then((samples) => {
          this.samples = samples;
          this.span = Math.max(
            86,
            ...samples.map((a) => (typeof a === 'number' ? 3 * Math.abs(offset(a)) : 0)),
          );
          this.stops = samples.map((a) => (typeof a === 'number' ? offset(a) / this.span : 10));
          this.status = 'ready';
        })
        .catch(() => {
          this.status = 'failed';
          this.playing = false;
        })
        .finally(() => this.changed());
    }
    this.playing = !reduced;
  }
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () =>
    [this.status, this.playing ? this.index : this.month, this.playing, this.notes, this.comparing].join('/');
  changed() {
    this.listeners.forEach((cb) => cb());
  }
  get index() {
    return Math.round(this.month);
  }
  get date() {
    return months[this.index % 12] + ' 21, ' + (this.index ? this.year : this.year - 1);
  }
  nearest(x: number) {
    if (this.comparing) return Math.abs(x - this.stops[6]) < Math.abs(x - this.stops[12]) ? 6 : 12;
    let best = this.index,
      distance = Infinity;
    this.stops.forEach((stop, i) => {
      if (stop !== 10 && Math.abs(stop - x) < distance) {
        best = i;
        distance = Math.abs(stop - x);
      }
    });
    return best;
  }
  get range() {
    return 'Dec ' + (this.year - 1) + ' → Dec ' + this.year;
  }
  get notice() {
    if (this.status !== 'ready')
      return this.status === 'failed' ? 'Could not load sunset data' : 'Calculating sunsets…';
    if (this.comparing) return;
    const sample = this.samples[this.index];
    if (typeof sample === 'string') return this.date + ' · No sunset · ' + sample;
  }
  get light() {
    const i = Math.floor(this.month),
      f = this.month - i;
    if (typeof this.samples[this.index] !== 'number') return 0;
    if (typeof this.samples[i] !== 'number') return 2 * f - 1;
    if (i < 12 && typeof this.samples[i + 1] !== 'number') return 1 - 2 * f;
    return 1;
  }
  get bearing() {
    const i = Math.floor(this.month),
      a = this.samples[i],
      b = this.samples[i + 1];
    const start = typeof a === 'number' ? offset(a) : typeof b === 'number' ? offset(b) : 0;
    return 270 + start + (typeof b === 'number' ? offset(b) - start : 0) * (this.month - i);
  }
  get detail() {
    if (this.northern)
      return (
        'Near Saint Petersburg at 60° N, 30° E. Facing west with north to the right. ' +
        (this.comparing
          ? this.comparisonText
          : 'Dots mark sunsets on the 21st of each month, December 2024 through December 2025.') +
        ' Calculated for a level horizon. Illustrated coast and enlarged Sun. NASA’s December 19, 2026 solargraph shows the full Sun trails.'
      );
    if (this.comparing)
      return (
        'Two dates on one horizon. ' +
        this.comparisonText +
        ' The coast, reflections and enlarged Sun are illustrated.'
      );
    return (
      'Facing west, north is on your right. Dots mark sunsets on the 21st of each month (' +
      this.range +
      ', local solar dates). Level horizon at sea level. The coast, sky colors and enlarged Sun are illustrative.'
    );
  }
  get reading() {
    if (this.comparing) return 'June & December · ' + this.year + ' · ' + this.separation!.toFixed(1) + '°';
    if (this.notice) return this.notice;
    const delta = this.bearing - 270;
    return (
      (this.month === this.index ? this.date : 'Between samples') +
      ' · ' +
      Math.abs(delta).toFixed(1) +
      '° ' +
      (delta > 0 ? 'north' : 'south') +
      ' of west'
    );
  }
  seek(month: number) {
    if (!Number.isFinite(month)) return;
    this.comparing = false;
    this.month = Math.max(0, Math.min(12, month));
    this.playing = false;
    this.changed();
  }
  toggle() {
    this.comparing = false;
    if (this.playing) this.seek(this.month);
    else {
      if (this.month >= 12) this.month = 0;
      this.playing = true;
      this.changed();
    }
  }
  tick(dt: number) {
    if (!this.playing || this.status !== 'ready') return;
    const prev = this.index;
    this.month = Math.min(12, this.month + Math.min(0.1, dt) * 0.8);
    if (this.month === 12) this.seek(12);
    else if (prev !== this.index) this.changed();
  }
  brief() {
    if (this.northern)
      return [
        this.detail,
        this.playing ? 'Playing a year of interpolated sunset directions.' : this.reading,
        'Try “show me June”, “show me December” or “compare June and December”.',
        solargraphReport.link,
      ].join(' ');
    if (this.comparing)
      return (
        (this.site ? 'Selected Earth site. ' : 'Santa Monica, California. ') +
        'Two views of the same Sun on different dates. ' +
        this.detail +
        ' Select either Sun or say “show me June”, “show me December” or “resume”.'
      );
    if (this.site)
      return [
        'Sunsets at the selected Earth site.',
        this.notice ??
          (this.playing ? 'Playing a year with interpolated motion between sunsets.' : this.reading),
        this.detail,
        'Try “show me June”, “show me December” or “compare June and December”.',
      ].join(' ');
    return [
      'Santa Monica, California, facing west. South is left. North is right.',
      this.playing
        ? 'Playing a year in 15 seconds. Between the monthly points the direction is interpolated.'
        : this.reading + '.',
      'The faint dots mark calculated sunset directions on the 21st of each month, December 2024 through December 2025, at 34.01 N, 118.495 W. Level horizon. Enlarged Sun and illustrated coast. This is a model inspired by NASA’s December 20, 2026 feature, not the photograph. Offer “show me June”, “show me December”, “compare June and December” or “why does it move?”.',
      sunsetReport.link,
    ].join(' ');
  }
  command(message: string, back: () => void) {
    const q = message
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '')
      .replace(/^(?:can|could) (?:we|you) /, '');
    if (
      /^(?:compare|show(?: me| us)?|see) (?:the )?(?:june (?:and|with|versus) december|december (?:and|with|versus) june|both (?:sunsets|solstices)|solstices)(?: together)?$/.test(
        q,
      )
    ) {
      if (!this.canCompare) return this.comparisonText;
      this.compare(true);
      return this.brief();
    }
    if (
      /^(?:how far apart are (?:they|the sunsets|those sunsets)|how far does (?:it|the sunset) move|what is the angle between them)$/.test(
        q,
      )
    )
      return this.comparisonText;
    if (
      this.comparing &&
      /^(?:hide (?:the )?comparison|show (?:me )?(?:one|a single) sunset|stop comparing)$/.test(q)
    ) {
      this.compare(false);
      return this.brief();
    }
    if (this.comparing && (q === 'pause' || q === 'pause the sunsets')) return this.brief();
    const target = q
      .replace(/^(?:show (?:me |us )?|go to |jump to |see |compare with )/, '')
      .replace(/^the /, '')
      .replace(/ solstice$/, '');
    const month = months.findIndex((m) => m.toLowerCase() === target);
    if (month >= 0) this.seek(month === 0 && this.comparing ? 12 : month);
    else if (target === 'december ' + this.year) this.seek(12);
    else if (q === 'next month' || q === 'previous month')
      this.seek(this.index + (q === 'next month' ? 1 : -1));
    else if (q === 'pause' || q === 'pause the sunsets') this.seek(this.month);
    else if (q === 'play' || q === 'resume' || q === 'replay') {
      if (q === 'replay') this.seek(0);
      if (!this.playing) this.toggle();
    } else if (
      /^(?:why (?:does (?:it|the sun|sunset) (?:move|shift|change)(?: so much)?|do sunsets (?:move|shift))|what causes (?:that|this|the shift))$/.test(
        q,
      )
    )
      return this.site || this.northern
        ? 'Earth’s axis stays tilted as Earth circles the Sun. Sunsets shift northward toward June and southward toward December. Near the poles the Sun can stay above or below the horizon all day.'
        : 'Earth keeps its axis tilted as it goes around the Sun. In June our northern half leans toward the Sun, so the Sun sets farther north. In December it leans away. From this beach the two sunset directions are about 57 degrees apart.';
    else if (/^(?:what are (?:those|the) dots|is this (?:real|a photo))$/.test(q)) return this.brief();
    else if (/^(?:go )?back$/.test(q)) {
      back();
      return 'Closing the sunset comparison.';
    } else return;
    return this.brief();
  }
}
