export const rainSource =
  'https://science.nasa.gov/solar-system/planets/saturn/rings-of-saturn/nasa-research-reveals-saturn-is-losing-its-rings-at-worst-case-scenario-rate/';
export const rainBrief =
  'Saturn loses material from its rings. Tiny charged grains can follow the magnetic field into its upper atmosphere. The blue paths illustrate one proposed mechanism. The light, speed and amount of dust are exaggerated. These paths cannot tell us when the rings will disappear.';
export function showRain(text: string) {
  return /^(?:stella,? )?(?:(?:could|can|would) (?:we|you) )?(?:please )?(?:show(?: me| us)?|see|visit|explore|start|turn on) (?:the |saturn['’]s )?ring rain[.!?]?$/i.test(
    text.trim(),
  );
}

// In equatorial radii, a centered dipole has r = L cos²(latitude).
// Intersect that line with the oblate atmosphere, not a unit sphere.
export const polarRadius = 0.902;
export function rainLatitude(L: number) {
  let lo = 0,
    hi = Math.PI / 2;
  for (let i = 0; i < 22; i++) {
    const a = (lo + hi) * 0.5,
      r = L * Math.cos(a) ** 2;
    if (r * Math.hypot(Math.cos(a), Math.sin(a) / polarRadius) > 1) lo = a;
    else hi = a;
  }
  return (lo + hi) * 0.5;
}

export class RingRain {
  tilt = 0.32;
  yaw = 0;
  zoom = 1;
  seconds = 0;
  visible = true;
  brief() {
    return (
      rainBrief +
      (this.visible ? ' Paths visible. Offer “hide the paths”.' : ' Paths hidden. Offer “show the paths”.')
    );
  }
}
