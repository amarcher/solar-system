import { expect, it } from 'vitest';
import { marsCommand, Panorama } from './mars';
import { asksPerseverance, singingFrame, singingTiles } from './singing';
import { newsTopic } from '../../voice/newsTopic';

it('keeps each rover’s landmarks in its own panorama', () => {
  expect(asksPerseverance('Can we see Singing Canyon?')).toBe(true);
  expect(asksPerseverance("Don't show me Singing Canyon")).toBe(false);
  expect(marsCommand('Show me the wheel tracks', true, true, true)).toBe('tracks');
  expect(marsCommand('Show me the wheel tracks', true, true)).toBeUndefined();
  expect(marsCommand('Find Cordillera', true, true, true)).toBeUndefined();
  expect(newsTopic('Any news about Perseverance?')).toBe('Perseverance');
});
it('covers the complete original with non-overlapping tiles', () => {
  expect(singingTiles.reduce((n, t) => n + (t.r - t.x) * (t.b - t.y), 0)).toBe(22895 * 4769);
  for (const a of singingTiles)
    for (const b of singingTiles)
      if (a !== b) expect(a.x >= b.r || b.x >= a.r || a.y >= b.b || b.y >= a.b).toBe(true);
});
it.each([0.46, 1, 1.6, 2.1, 3])('keeps the frame inside the stepped edges at %s', (aspect) => {
  const view = new Panorama('perseverance');
  const tracks = view.destination('tracks', view.home, aspect);
  const f = view.frame(tracks, aspect);
  expect(Math.abs(f.x - 141)).toBeLessThan(f.w / 2);
  expect(Math.abs(f.y - 154)).toBeLessThan(f.h / 2);
  // Boundary columns on the 1450-wide proof, including the narrow right tail.
  for (const zoom of [1, 1.2, 1.6, 2, 3, 5, 9])
    for (let x = 0; x < 1450; x += 7) {
      const a = singingFrame({ x, y: 0, zoom }, aspect),
        b = singingFrame({ x, y: 400, zoom }, aspect);
      const l = a.x - a.w / 2,
        r = a.x + a.w / 2;
      if (
        (l < 92 && a.y - a.h / 2 < 66) ||
        (r > 1154 && a.y - a.h / 2 < 185) ||
        (r > 1236 && a.y - a.h / 2 < 204) ||
        (l < 784 && b.y + b.h / 2 > 206) ||
        a.y > b.y + 0.001
      )
        throw Error(JSON.stringify({ a, b }));
    }
});
