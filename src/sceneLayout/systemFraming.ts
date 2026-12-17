// Fit a circular orbit viewed obliquely. The nearest edge is closer than
// the Sun by R cos(elevation), so a flat screen-width fit clips that edge.
export function systemFraming(orrery: boolean, aspect: number, fov: number) {
  const portrait = Math.max(0, Math.min(1, (1.35 - aspect) / 0.85));
  const elevation = ((43 + 22 * portrait) * Math.PI) / 180;
  const vertical = Math.tan((fov * Math.PI) / 360);
  const horizontal = vertical * aspect;
  const y = Math.sin(elevation),
    z = Math.cos(elevation);
  const radius = orrery ? 13.6 : 41;
  const distance = radius * Math.max(Math.hypot(1 / (horizontal * 0.92), z), y / (vertical * 0.83) + z);
  return { distance, y: y * distance, z: z * distance };
}

// Explore spans three times the Orrery's radius. Keep the tiny globes
// visible at chart distances without moving the centres or their paths.
export function exploreGlobeScale(distance: number, sun = false) {
  // Leave room inside Mercury's orbit while keeping the Sun larger than Jupiter.
  return Math.max(1, Math.min(sun ? 1.6 : 2.8, distance / 55));
}

export type ProjectedBody = {
  id: string;
  x: number;
  y: number;
  radius: number;
  visualRadius: number;
  extent: number;
};

// Allocate space for visual enlargement in screen pixels only. Neighbours
// share any free space in proportion to their desired growth. If the base
// silhouettes overlap, preserve that conjunction without inflating it.
export function overviewRadii(bodies: ProjectedBody[], shortEdge: number, parent = 'sun') {
  const factor = Math.min(1.45, shortEdge / 390);
  const solar = bodies.find((b) => b.id === parent);
  const moons = parent !== 'sun';
  const cap = solar ? solar.radius * (moons ? 0.27 : 0.7) : Infinity;
  const growth = bodies.map((b) => {
    if (b.id === parent) return 0;
    const readable = moons
      ? (3.8 + 19 * b.visualRadius) * Math.min(1.24, factor)
      : (3.2 + 12 * b.visualRadius) * factor;
    return Math.max(0, Math.min(cap, readable, b.radius * 5) - b.radius);
  });
  return bodies.map((b, i) => {
    if (!growth[i]) return b.radius;
    let share = 1;
    for (let j = 0; j < bodies.length; j++) {
      if (i === j) continue;
      const other = bodies[j];
      const gap =
        Math.hypot(b.x - other.x, b.y - other.y) - b.radius * b.extent - other.radius * other.extent - 2;
      share = Math.min(share, Math.max(0, gap) / (growth[i] * b.extent + growth[j] * other.extent));
    }
    return b.radius + share * growth[i];
  });
}

// A neighbouring planet in a local orbit view should read as a distant
// world, even in compressed space. Bound the projected diameter including
// rings to 3% of the short viewport edge. A solar pullback restores scale.
export function distantGlobeScale(depth: number, extent: number, projection: readonly number[], reveal: number) {
  const focal = Math.max(projection[0], projection[5]);
  // Keep the world matrix invertible when a globe crosses the camera plane.
  const local = Math.max(1e-6, Math.min(0.12, (0.03 * Math.abs(depth)) / (extent * focal)));
  return local + (1 - local) * reveal;
}
