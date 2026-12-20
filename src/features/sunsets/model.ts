import { sunsetReport } from '../../data/sunsets';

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
export function sunsetRequest(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:see|open|watch|play|show(?: me| us)?) (?:a |the )?(?:year of (?:california |santa monica )?sunsets|(?:california |santa monica )sunsets|sunset (?:comparison|simulation))[.!?]?$/i.test(
    message.trim(),
  );
}

// Horizontal offset as a fraction of the 86° window, centered on west.
export const sunsetX = (bearing: number) => (bearing - 270) / 86;
export function nearestSunset(x: number) {
  let best = 0;
  for (let i = 1; i < 12; i++)
    if (Math.abs(sunsetX(azimuths[i]) - x) < Math.abs(sunsetX(azimuths[best]) - x)) best = i;
  return best;
}
export class Sunsets {
  month = 0;
  playing: boolean;
  notes = false;
  private listeners = new Set<() => void>();
  constructor(reduced: boolean) {
    this.playing = !reduced;
  }
  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  snapshot = () => [this.playing ? this.index : this.month, this.playing, this.notes].join('/');
  changed() {
    this.listeners.forEach((cb) => cb());
  }
  get index() {
    return Math.round(this.month);
  }
  get date() {
    return months[this.index % 12] + ' 21, ' + (this.index ? '2025' : '2024');
  }
  get bearing() {
    const i = Math.floor(this.month);
    return azimuths[i] + ((azimuths[i + 1] ?? azimuths[i]) - azimuths[i]) * (this.month - i);
  }
  get reading() {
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
    this.month = Math.max(0, Math.min(12, month));
    this.playing = false;
    this.changed();
  }
  toggle() {
    if (this.playing) this.seek(this.month);
    else {
      if (this.month >= 12) this.month = 0;
      this.playing = true;
      this.changed();
    }
  }
  tick(dt: number) {
    if (!this.playing) return;
    const prev = this.index;
    this.month = Math.min(12, this.month + Math.min(0.1, dt) * 0.8);
    if (this.month === 12) this.seek(12);
    else if (prev !== this.index) this.changed();
  }
  brief() {
    return [
      'Santa Monica, California, facing west. South is left. North is right.',
      this.playing
        ? 'Playing a year in 15 seconds. Between the monthly points the direction is interpolated.'
        : this.reading + '.',
      'The faint dots mark calculated sunset directions on the 21st of each month, December 2024 through December 2025, at 34.01 N, 118.495 W. Level horizon. Enlarged Sun and illustrated coast. This is a model inspired by NASA’s December 20, 2026 feature, not the photograph. Offer “show me June”, “show me December” or “why does it move?”.',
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
    const target = q
      .replace(/^(?:show (?:me |us )?|go to |jump to |see |compare with )/, '')
      .replace(/^the /, '')
      .replace(/ solstice$/, '');
    const month = months.findIndex((m) => m.toLowerCase() === target);
    if (month >= 0) this.seek(month);
    else if (target === 'december 2025') this.seek(12);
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
      return 'Earth keeps its axis tilted as it goes around the Sun. In June our northern half leans toward the Sun, so the Sun sets farther north. In December it leans away. From this beach the two sunset directions are about 57 degrees apart.';
    else if (
      /^(?:how far (?:does it move|apart are they)|what are (?:those|the) dots|is this (?:real|a photo))$/.test(
        q,
      )
    )
      return this.brief() + ' The extremes are about 57 degrees apart.';
    else if (/^(?:go )?back$/.test(q)) {
      back();
      return 'Closing the sunset comparison.';
    } else return;
    return this.brief();
  }
}
