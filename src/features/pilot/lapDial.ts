// The bright arc measures elapsed orbital time, starting at twelve o'clock.
// A solid center is reserved for completed periods, even just before wrap.
export const lapDial = `
uniform float progress;
float lapInk(vec2 offset, float aa, float index) {
  if (index < completed) return 1.;
  float r = length(offset);
  float hollow = smoothstep(.53-aa*.5, .53+aa*.5, r);
  if (index > completed || progress <= 0. || r < .001) return .32*hollow;
  float turn = fract(atan(-offset.x, offset.y) / 6.28318530718);
  float width = min(.12, aa / 6.28318530718);
  float sweep = 1.-smoothstep(progress-width, progress+width, turn);
  return hollow * (.32 + .68*sweep);
}
`;
