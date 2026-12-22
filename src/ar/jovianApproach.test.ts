import { beforeAll, expect, it } from 'vitest';
import { preload } from '../astronomy/AstronomyService';
import {
  approachTime,
  comparePull,
  meetingDistance,
  meetingLink,
  nextMeeting,
  readMeeting,
  resolveMeeting,
  separation,
} from '../astronomy/jovianMeetings';
import { linkedStudy } from './arLink';
import { JovianApproach, positions } from './jovianApproach';

beforeAll(async () => {
  await preload();
});
const start = Date.UTC(2026, 11, 17, 5, 30);
it.each(['inner', 'outer'] as const)(
  'matches the Orrery at the shared %s instant and throughout playback',
  async (pair) => {
    const comparison = comparePull(pair, nextMeeting(pair, start)!)!;
    const instant = approachTime(comparison, 0.5);
    const url = meetingLink(pair, comparison, instant);
    expect(linkedStudy(url)).toBe('approach');
    const model = new JovianApproach('inner', false);
    await model.load(readMeeting(url.split('?')[1]));
    model.tick(0.1);
    expect(model.time).toBe(instant);
    expect(model.paused).toBe(true);
    expect(model.pair).toBe(pair);
    model.play(true);
    for (let i = 0; i <= 161; i++) {
      const points = positions(model.time);
      const index = pair === 'inner' ? 0 : 1;
      const a = points[index],
        b = points[index + 1];
      expect(a.distanceTo(b) * 1070400).toBeCloseTo(meetingDistance(pair, model.time), 6);
      a.y = b.y = 0;
      const angle = Math.atan2(b.clone().cross(a).y, b.dot(a));
      expect(Math.sin(angle - separation(pair, model.time))).toBeCloseTo(0, 10);
      expect(Math.cos(angle - separation(pair, model.time))).toBeCloseTo(1, 10);
      model.tick(0.1);
    }
    expect(model.paused).toBe(true);
    expect(model.time).toBe(comparison.alignment);
    expect(model.reading.gradient).toBeGreaterThan(70);
    model.seek(0);
    expect(model.reading.ratio).toBeCloseTo(1);
    model.watch(pair);
    expect(model.comparison!.alignment).toBeGreaterThan(comparison.alignment);
  },
);
it('rejects invented alignments, ambiguous pairs and instants outside the approach', () => {
  const alignment = nextMeeting('inner', start)!;
  const link = { pair: 'inner', alignment, instant: alignment } as const;
  expect(resolveMeeting({ ...link, alignment: alignment + 1 })).toBeUndefined();
  expect(resolveMeeting({ ...link, instant: alignment - 4 * 86400000 })).toBeUndefined();
  expect(readMeeting('meeting=inner&meeting=outer&alignment=23&instant=22')).toBeUndefined();
  expect(readMeeting('meeting=inner&alignment=23&instant=NaN')).toBeUndefined();
  const model = new JovianApproach('inner', true);
  model.watch('inner', start);
  expect(model.time).toBe(alignment);
  expect(model.paused).toBe(true);
});
