import { Vector3 } from 'three';
const vector = (r: number[], i: number) => new Vector3(r[i], r[i + 2], -r[i + 1]);
// One-minute ICRF samples, six values (km, km/s) for each body.
export function minuteSampler(rows: number[][]) {
  const states = rows.map((r) => Array.from({ length: r.length / 3 }, (_, i) => vector(r, i * 3)));

  return function interpolate(seconds: number, index: number) {
    const i = Math.min(states.length - 2, Math.floor(seconds / 60));
    const u = seconds / 60 - i;
    const a = states[i],
      b = states[i + 1];
    const p = a[index],
      v = a[index + 1],
      w = b[index + 1];
    const delta = b[index].clone().sub(p);
    const position = p
      .clone()
      .addScaledVector(delta, u * u * (3 - 2 * u))
      .addScaledVector(v, 60 * u * (1 - u) ** 2)
      .addScaledVector(w, 60 * u * u * (u - 1));
    const velocity = delta
      .multiplyScalar((u * (1 - u)) / 10)
      .addScaledVector(v, 1 - 4 * u + 3 * u * u)
      .addScaledVector(w, 3 * u * u - 2 * u);
    return { position, velocity };
  };
}
