// A pair of vertices per sample keeps both sides of the stroke on the
// same projected path. Extrude in the shader so width stays in CSS pixels.
export function orbitRibbon(points: Float32Array) {
  const count = points.length / 3;
  const positions = new Float32Array(6 * count);
  const tangents = new Float32Array(6 * count);
  const sides = new Float32Array(2 * count);
  const triangles = new Uint16Array(6 * count);
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count;
    sides.set([-1, 1], 2*i);
    const a = 2*i, b = 2*next;
    triangles.set([a, a+1, b, b, a+1, b+1], 6*i);
  }
  updateRibbon(points, { positions, tangents });
  return { positions, tangents, sides, triangles };
}

export function updateRibbon(points: Float32Array, { positions, tangents }: {
  positions: Float32Array; tangents: Float32Array;
}) {
  const count = points.length / 3;
  for (let i = 0; i < count; i++) {
    const next = (i + 1) % count, previous = (i + count - 1) % count;
    for (let j = 0; j < 3; j++) {
      positions[i*6+j] = positions[i*6+j+3] = points[3*i+j];
      tangents[i*6+j] = tangents[i*6+j+3] = points[3*next+j] - points[3*previous+j];
    }
  }
}

export const projectedStroke = `
#ifndef LINK
attribute vec3 heading;
#endif
uniform vec2 viewport;
uniform bool stereo;
vec4 widenStroke(vec4 center, float offset) {
  #ifdef LINK
    vec4 tangent = projectionMatrix * modelViewMatrix[1];
  #else
    vec4 tangent = projectionMatrix * modelViewMatrix * vec4(heading, 0.);
  #endif
  // Differentiate x/w and y/w without dividing by w near the eye.
  // Headset projections can be asymmetric. Use the current eye's focal
  // lengths to size one stroke unit at ~0.16 degrees near the optical axis.
  vec2 extent = stereo
    ? 2. / (.0028 * vec2(projectionMatrix[0][0], projectionMatrix[1][1]))
    : viewport;
  vec2 along = (tangent.xy*center.w - center.xy*tangent.w) * extent;
  vec2 across = vec2(-along.y, along.x) / max(length(along), 1e-8);
  center.xy += 2. * offset * across * center.w / extent;
  return center;
}`;
