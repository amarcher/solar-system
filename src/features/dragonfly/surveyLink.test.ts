import { expect, it } from 'vitest';
import { surveyCrop, surveyPath, surveyStop } from './surveyLink';

it('shares only the mode and elapsed milliseconds across the browser and Quest', () => {
  for (const mode of ['aerial', 'coast'] as const) {
    for (const seconds of [0, .001, 16, 21.214, 32]) {
      const path = surveyPath({mode, seconds})!;
      expect(surveyStop(path)).toEqual({mode, seconds});
      expect(surveyStop('/ar' + path.slice(1) + '&utm_source=ig#test')).toEqual({mode, seconds});
      expect(surveyPath(surveyStop(path + '&observer=private&link=/ar&launch=app')!)).toBe(path);
    }
  }
  expect(surveyCrop('/?observation=coast&routeMs=16000')).toEqual({
    x:1847/2746, y:1765/2687, zoom:9, routeSeconds:16,
  });
});

it('rejects ambiguous routes and never shares the lead-in to the flight', () => {
  for (const seconds of [-1, Infinity, NaN, 32.001])
    expect(surveyPath({mode:'aerial', seconds})).toBeUndefined();
  for (const bad of ['', '01', '1.1', '32001', '-1', '100&routeMs=0', '1&observation=coast',
    '1&scene=titan', '1&atlas=orion', '1&journey=outer-worlds'])
    expect(surveyStop('/?observation=aerial&routeMs=' + bad)).toBeUndefined();
  expect(surveyStop('/?observation=survey&routeMs=0')).toBeUndefined();
  expect(surveyStop('/planets/mars?observation=coast&routeMs=0')).toBeUndefined();
});
