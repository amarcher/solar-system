// Screen-space labels only. Never displace the sky coordinates to separate a pair.
export interface SkyPoint {
  id: string;
  x: number;
  y: number;
  radius: number;
  unlabelled?: boolean;
}

const offsets = [
  [-66, 0],
  [66, 0],
  [0, -55],
  [0, 55],
  [-65, -52],
  [65, -52],
  [-65, 52],
  [65, 52],
  [0, -105],
  [0, 105],
];

export function skyMarkers(points: SkyPoint[], width: number, height: number) {
  const labels = new Map<string, { dx: number; dy: number }>();
  const placed: { x: number; y: number }[] = [];
  // Work left to right so even a very tight pair gets uncrossed leaders.
  const visible = points
    .filter((p) => p.x >= 0 && p.x <= width && p.y >= 0 && p.y <= height)
    .sort((a, b) => a.x - b.x);
  for (const p of visible) {
    if (p.unlabelled) continue;
    if (
      p.radius < 16 &&
      !visible.some(
        (q) => q !== p && Math.abs(p.x - q.x) < 72 + q.radius && Math.abs(p.y - q.y) < 55 + q.radius,
      )
    ) {
      placed.push({ x: p.x, y: p.y + 10 });
      continue;
    }
    const choices = offsets.map(([x, y]) => {
      const d = Math.hypot(x, y);
      const extra = Math.max(0, p.radius - 16);
      const dx = Math.round(x * (1 + extra / d)),
        dy = Math.round(y * (1 + extra / d));
      return { dx, dy, x: p.x + dx, y: p.y + dy };
    });
    const spot = choices.find(
      ({ x, y }) =>
        x >= 40 &&
        x <= width - 40 &&
        y >= 24 &&
        y <= height - 24 &&
        !placed.some((other) => Math.abs(other.x - x) < 84 && Math.abs(other.y - y) < 47) &&
        !visible.some((q) => Math.abs(q.x - x) < 41 + q.radius && Math.abs(q.y - y) < 23 + q.radius),
    );
    if (spot) {
      placed.push(spot);
      labels.set(p.id, { dx: spot.dx, dy: spot.dy });
    }
  }
  return labels;
}
