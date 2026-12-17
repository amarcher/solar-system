// Runs inside the page. Aim at an exposed point along the projected major axis.
export function ringPoint(km) {
  const id = location.pathname.split('/')[2];
  const { ring, eye } = window.ringView;

  const radius = (ring.material.uniforms.uPlanetRadius.value * km) / (id === 'saturn' ? 60268 : 25559);
  const points = [];
  for (let i = 0; i < 360; i++) {
    const a = (i * Math.PI) / 180;
    const q = ring
      .localToWorld(ring.position.clone().set(radius * Math.cos(a), radius * Math.sin(a), 0))
      .project(eye);
    const x = ((1 + q.x) * innerWidth) / 2,
      y = ((1 - q.y) * innerHeight) / 2;
    if (
      x < 48 ||
      x > innerWidth - 48 ||
      y < 85 ||
      y > innerHeight - 95 ||
      document.elementFromPoint(x, y)?.tagName !== 'CANVAS'
    )
      continue;
    points.push({ x, y, d: Math.hypot(x - innerWidth / 2, y - innerHeight / 2) });
  }
  return points.sort((a, b) => b.d - a.d)[0];
}
