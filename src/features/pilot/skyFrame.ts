// Explicit wire order independent of catalogue sorting. These are angles in
// the illustrated Explore model, never a time or an observer's coordinates.
const keys = [
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'pluto',
  'ceres',
  'io',
  'europa',
  'ganymede',
  'callisto',
  'amalthea',
  'himalia',
  'valetudo',
  'carme',
  'pasiphae',
  'jupiter-spin',
];
const turn = 2 * Math.PI;
const steps = 36 ** 5;

export function readPhases(data: string | null) {
  if (!data || data.length !== 1 + keys.length * 5 || !/^1[a-z0-9]+$/.test(data)) return;
  return new Map(
    keys.map((key, i) => [key, (parseInt(data.slice(1 + 5 * i, 6 + 5 * i), 36) / steps) * turn]),
  );
}

// Each renderer restores its own angle once, then keeps its normal clock.
// The copy action samples the latest frame synchronously without pausing it.
export class SkyFrame {
  private readonly angles = new Map<string, number>();
  private readonly initial?: ReadonlyMap<string, number>;
  constructor(initial?: ReadonlyMap<string, number>) {
    this.initial = initial;
  }
  angle(key: string, current: number) {
    const value = this.angles.has(key) ? current : (this.initial?.get(key) ?? current);
    this.angles.set(key, value);
    return value;
  }
  snapshot() {
    return new SkyFrame(new Map(this.angles));
  }
  encode() {
    let data = '1';
    for (const key of keys) {
      const value = this.angles.get(key);
      if (value === undefined || !Number.isFinite(value)) return;
      const fraction = value / turn - Math.floor(value / turn);
      data += (Math.round(fraction * steps) % steps).toString(36).padStart(5, '0');
    }
    return data;
  }
}
