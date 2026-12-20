// A staged encounter in the local co-moving frame. Ignore orbital curvature
// over this short interval. The impulse acts along x through both centers.
// Equal density, smooth contact, no fragmentation or tangential impulse.
export const contactSeconds = 4;
export const rebound = .45;
export const radii = [.62, .48] as const;
const mass = radii.map(r => r ** 3);
const total = mass[0] + mass[1];
const fractions = [-mass[1] / total, mass[0] / total];
export const contactSource = 'https://arxiv.org/abs/0908.3424';
export const contactBrief = 'The two closest pieces stage a glancing collision. They separate at 45% of their closing speed along the line between their centers. Sideways motion continues. This illustrative choice uses the mean rebound of small laboratory ice spheres. Actual bounces vary. The chipped shapes, frost and translucent patches are an artist’s interpretation. Sizes and speeds are exaggerated. The surrounding field drifts without collisions.';

// Time is measured from first contact. The center of mass stays fixed.
// Write into existing shader uniforms to avoid allocations on the headset.
export function icePosition(i: 0 | 1, t: number, out: { set(x:number,y:number,z:number,r:number): unknown }) {
  const separation = radii[0] + radii[1] + .78 * (t < 0 ? -t : rebound * t);
  const f = fractions[i];
  out.set(-.42 + f * separation, -.28 + f * .15 * t, -3.55, radii[i]);
}
