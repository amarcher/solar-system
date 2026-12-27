import { expect, it } from 'vitest';
import { Vector2 } from 'three';
import { pickSurvey, surveyDuration, surveyPose, surveyRequest, surveyTrace } from './survey';
import { coastView, reliefTime, seekCoast } from '../../ar/cassini';

it('locates the same radar pixel on the full plate and the cropped relief', () => {
  for (const { x, y, seconds } of surveyTrace) {
    expect(pickSurvey(x, y, 1)).toBeCloseTo(seconds, 6);
    expect(reliefTime(new Vector2((x - 1476) / 768, 1 - (y - 1351) / 768))).toBeCloseTo(seconds, 6);
  }
  for (let seconds = .01; seconds < surveyDuration; seconds += .11) {
    const { x, y } = surveyPose(seconds);
    const nearest = pickSurvey(x * 2746, y * 2687, 1)!;
    expect(Math.abs(seconds - nearest)).toBeLessThan(.07);
  }
  expect(pickSurvey(1700, 1765, 28)).toBeUndefined();
  expect(pickSurvey(1918, 2200, Infinity)).toBe(0);
  expect(pickSurvey(1858, 1000, Infinity)).toBe(surveyDuration);
});

it('holds the selected time, preserving radar or raised relief and allowing replay', () => {
  const map = seekCoast(coastView('coast'), 12);
  expect(map.mode).toBe('coast');
  const resumed = coastView('survey', map);
  expect(resumed.clock.value).toBe(12);
  const paused = seekCoast(resumed, 22);
  expect(paused.mode).toBe('aerial');
  expect(paused.clock.value).toBe(22);
  expect(coastView('survey', seekCoast(paused, surveyDuration)).clock.value).toBe(0);
});

it('moves only on an explicit request within the route', () => {
  expect(surveyRequest('Stella, take me to the middle of the flight.')).toBe(16);
  expect(surveyRequest('Jump to 12 seconds')).toBe(12);
  expect(surveyRequest('Go to the start')).toBe(0);
  expect(surveyRequest('Skip to the end')).toBe(32);
  for (const text of ['Do not jump to the middle', 'Jump to 33 seconds', 'Go to the middle of Titan', 'How long is the route?'])
    expect(surveyRequest(text)).toBeUndefined();
});
