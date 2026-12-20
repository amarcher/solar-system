import { expect, it } from 'vitest';
import { beats, cycleSeconds, laplace, stretch } from './resonance';
import { tideLevel } from './tideSound';

for (const id of ['io', 'europa', 'ganymede'] as const) {
  it(`follows ${id}'s illustrated flex through a full lap and holds steady on circles`, () => {
    const phases = Array.from(
      { length: 320 },
      (_, i) => laplace(id, (i * cycleSeconds) / 320) - beats[id].peri,
    );
    const levels = phases.map((angle) => tideLevel(id, stretch(id, angle).x));
    const peaks = levels.filter((v, i) => v > levels.at(i - 1)! && v > levels[(i + 1) % levels.length]);
    expect(peaks).toHaveLength({ io: 4, europa: 2, ganymede: 1 }[id]);
    expect(levels[0]).toBe(Math.max(...levels));
    const steady = phases.map((angle) => tideLevel(id, stretch(id, angle, 0).x));
    expect(new Set(steady).size).toBe(1);
    expect(steady[0]).toBeGreaterThan(Math.min(...levels));
    expect(steady[0]).toBeLessThan(levels[0]);
  });
}
