import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { fromOrion, setTime, riseTime, OrionFlyby, orionRequest } from './orion';
import { duration } from './model';

it('matches independent spacecraft-centred JPL samples between knots to within 3 metres', () => {
  // Horizons 500@-1024, geometric ICRF UT, 301 and 399, 2026-04-06 22:41:10 and 23:22:10
  for (const [t, x, y, z, a, b, c] of [
    [670, 1054.991525, 7605.888406, 3383.326395, 131423.568486, 343245.180645, 188517.991331],
    [3130, 4266.034643, 6560.128697, 3085.919861, 132382.540109, 342916.451679, 188518.594293],
  ]) {
    const s = fromOrion(t);
    expect(s.moon.distanceTo(new Vector3(x, z, -y))).toBeLessThan(.003);
    expect(s.earth.distanceTo(new Vector3(a, c, -b))).toBeLessThan(.003);
  }
});

it('crosses twice and keeps Earth partially visible at both shortcuts', () => {
  let previous = 1,
    changes = 0;
  for (let i = 0; i <= duration; i += 5) {
    const s = fromOrion(i);
    if (s.limb * previous < 0) changes++;
    previous = s.limb;
    expect(s.altitude).toBeGreaterThan(6544);
  }
  expect(changes).toBe(2);
  expect(fromOrion(setTime).utc).toMatch(/^22:41/);
  expect(fromOrion(riseTime).utc).toMatch(/^23:22/);
  for (const t of [setTime, riseTime])
    expect(Math.abs(fromOrion(t).limb)).toBeLessThan(fromOrion(t).angularRadius);
  expect(fromOrion(1860).limb).toBeLessThan(-fromOrion(1860).angularRadius);
});
it('keeps generic play commands local and honours reduced motion, pause and replay', () => {
  expect(orionRequest('play')).toBe(false);
  expect(orionRequest('show me Earthset')).toBe(false);
  expect(orionRequest('can we replay Earthset?')).toBe(true);
  const f = new OrionFlyby(true);
  f.advance(0.1);
  expect(f.seconds).toBe(0);
  expect(f.command('show Earthrise')).toContain('rising');
  f.command('play');
  f.advance(0.1);
  expect(f.seconds).toBeGreaterThan(riseTime);
  f.command('pause');
  const paused = f.seconds;
  f.advance(0.1);
  expect(f.seconds).toBe(paused);
  f.command('replay Earthset');
  expect(f.seconds).toBe(0);
  for (let i = 0; i < 1000; i++) f.advance(0.1);
  expect(f.seconds).toBe(duration);
  expect(f.playing).toBe(false);
});
