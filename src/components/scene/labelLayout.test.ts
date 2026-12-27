import { describe, expect, it } from 'vitest';
import { labelPositions, sameLayout } from './labelLayout';

const disc = (id: string, x: number, y: number, radius = 6) => ({
  id, name: id, x, y, radius, extent: 1, blocked: false,
});
const earth = disc('Earth', 100, 100);
const crowded = [earth, disc('Venus', 100, 117), disc('Mars', 100, 83)];

describe('overview labels', () => {
  it('keeps a lateral label until that space is needed by a moving globe', () => {
    const first = labelPositions(crowded, 320, 300, true);
    expect(first.get('Earth')).toBe('right');
    const open = labelPositions([earth], 320, 300, true, undefined, first);
    expect(open.get('Earth')).toBe('right');
    const moved = labelPositions([...crowded, disc('Ceres', 145, 100)], 320, 300, true, undefined, open);
    expect(moved.get('Earth')).toBe('left');
  });

  it('hides an ambiguous label when both gaps would point to other bodies', () => {
    // The side boxes fit, but their centres would be closer to the neighbours.
    const neighbours = [disc('Ceres', 67, 76), disc('Pluto', 133, 124)];
    expect(labelPositions([...crowded, ...neighbours], 320, 300, true).get('Earth')).toBe('hidden');
  });

  it('leaves the vertical silhouette anchors in place on ringed worlds and moon charts', () => {
    const ringed = [{ ...earth, extent: 2.4 }, ...crowded.slice(1)];
    expect(labelPositions(ringed, 320, 300, true).get('Earth')).toBe('hidden');
    expect(labelPositions(crowded, 320, 300, false, 'Mars').get('Earth')).toBe('hidden');
  });

  it('keeps edge labels centred if only their transparent padding extends outside', () => {
    expect(labelPositions([disc('Neptune', 292, 279, 8)], 320, 568, true).has('Neptune')).toBe(false);
  });
});

it('keeps a clear leader stable in a crowded overview and withdraws it when the path closes', () => {
  const discs = [...crowded, disc('Ceres', 67, 76), disc('Pluto', 133, 124)];
  const first = labelPositions(discs, 320, 300, true);
  const line = first.leaders.get('Earth')!;
  expect(line.end-line.start).toBeGreaterThanOrEqual(8);
  const shifted = discs.map(d=>({...d, x:d.x+1, y:d.y+1}));
  expect(sameLayout(first,labelPositions(shifted,320,300,true,undefined,first))).toBe(true);
  const behind = labelPositions([...discs, disc('Sun',100,100,24)],320,300,true,undefined,first);
  expect(behind.leaders.has('Earth')).toBe(false);
  expect(sameLayout(first,behind)).toBe(false);
  expect(labelPositions(discs,320,300,false,'Venus').leaders.size).toBe(0);
});

it('can reach Mars through a narrow gap in the 390px Orrery', () => {
  // Projected centers and radii at 2026-12-17 08:00 UTC, in draw order.
  const bodies = [
    disc('Jupiter', 114.05, 353.59, 14),
    { ...disc('Saturn', 318.9, 397.45, 12.4), extent: 2.4 },
    { ...disc('Uranus', 258.09, 307.27, 10.4), extent: 2.027 },
    disc('Neptune', 356.2, 415.68, 9.75),
    disc('Earth', 200.73, 362.46, 7.04),
    disc('Venus', 167.78, 373.95, 6.8),
    disc('Mars', 153.21, 360.12, 6.2),
    disc('Mercury', 168.41, 460.9, 5.6),
    disc('Pluto', 295.09, 559.37, 5),
    disc('Ceres', 176.54, 338.86, 5),
    disc('Sun', 195, 422, 28.39),
  ];
  const labels = labelPositions(bodies, 390, 844, true);
  expect(labels.leaders.has('Mars')).toBe(true);
  expect(labels.leaders.has('Venus')).toBe(true);
  expect(sameLayout(labels, labelPositions(bodies, 390, 844, true, undefined, labels))).toBe(true);
});
