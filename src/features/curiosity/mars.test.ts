import { describe, expect, it } from 'vitest';
import { frame, home, destination, marsCommand } from './mars';

it('keeps generic image requests local to the rover report', () => {
  expect(marsCommand('Can we see Curiosity’s panorama?', false, false)).toBe('home');
  expect(marsCommand('Show me the image', false, false)).toBeUndefined();
  expect(marsCommand('Show me the panorama', true, false)).toBe('home');
  expect(marsCommand('Zoom in', true, false)).toBeUndefined();
  expect(marsCommand('Find Cordillera', true, true)).toBe('cordillera');
  expect(marsCommand('Show me the layers', true, true)).toBe('layers');
  expect(marsCommand('How high is Mishe Mokwa?', true, true)).toBeUndefined();
  expect(marsCommand('Do not show me the valley', true, true)).toBeUndefined();
});

describe.each([0.45, 1, 1.65, 2.4])('photographic window at aspect %f', (aspect) => {
  it('opens on the summit and can reach both buttes', () => {
    const f = frame(home, aspect);
    expect(f.y - f.h / 2).toBeLessThan(22);
    expect(Math.abs(f.x - 628)).toBeLessThan(f.w / 2);
    const far = frame(destination('cordillera', f, aspect), aspect);
    expect(far.x).toBeGreaterThan(1300);
  });
  it('bounds pan and zoom in the photographed strip', () => {
    for (const zoom of [0.1, 1, 2.8, 10]) {
      for (let x = -100; x < 1600; x += 14) {
        const top = frame({ x, y: -500, zoom }, aspect);
        const bottom = frame({ x, y: 500, zoom }, aspect);
        expect(top.y).toBeLessThanOrEqual(bottom.y);
        expect(top.x - top.w / 2).toBeGreaterThan(28);
        expect(top.x + top.w / 2).toBeLessThan(1420);
        expect(top.w / top.h).toBeCloseTo(aspect);
      }
    }
  });
});
