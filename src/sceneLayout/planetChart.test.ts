import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { planetChartDirection } from './focusedSpace';

it('keeps the orbital plane open even in polar sunlight', () => {
  for (const pole of [new Vector3(0, 0, 1), new Vector3(1, 0, 0), new Vector3(0, 1, 0)]) {
    for (const sun of [pole, pole.clone().negate(), new Vector3(), new Vector3(4, 2, 7)]) {
      for (const portrait of [true, false]) {
        const eye = planetChartDirection(pole, sun, portrait);
        expect(eye.length()).toBeCloseTo(1);
        expect((Math.asin(Math.abs(eye.dot(pole))) * 180) / Math.PI).toBeCloseTo(portrait ? 46 : 32);
        expect(eye.dot(sun)).toBeGreaterThanOrEqual(0);
      }
    }
  }
});
