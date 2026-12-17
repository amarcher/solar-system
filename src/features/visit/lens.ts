import { MathUtils, Vector2 } from 'three';

// Map screen coordinates to a perspective render. For a stereographic
// radius s = tan(theta/2), the source radius is tan(theta) = 2s/(1-s²).
// Soften the denominator near the outer corners to fit a finite source
// image, even in landscape on a phone. Keep this in sync with mainUv.
export function distortion(r2: number, aspect: number) {
  const cap = MathUtils.clamp(0.66 - 0.3 * aspect, 0.36, 0.52);
  return r2 / Math.pow(1 + Math.pow(r2 / cap, 6), 1 / 6);
}
export function configureLens(params: Vector2, vertical: number, aspect: number, blend: number) {
  if (!blend) {
    params.set(0, 1);
    return vertical;
  }
  const s = Math.tan(MathUtils.degToRad(vertical) * 0.25);
  const strength = s * s * blend;
  const scale = 1 - distortion(strength * (1 + aspect * aspect), aspect);
  params.set(strength, scale);
  return MathUtils.radToDeg(
    2 * Math.atan(MathUtils.lerp(Math.tan(MathUtils.degToRad(vertical) * 0.5), 2 * s, blend) / scale),
  );
}
export function sourcePoint(point: Vector2, aspect: number, params: Vector2) {
  const r2 = params.x * ((point.x * aspect) ** 2 + point.y ** 2);
  return point.multiplyScalar(params.y / (1 - distortion(r2, aspect)));
}
