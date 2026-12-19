import { expect, it } from 'vitest';
import { earthSlide, redSpot, stormScale } from './stormScale';

it.each([[390,844], [1280,720], [3.02,1.51]])('registers the Apollo disk to the OPAL latitude at %s × %s', (w,h) => {
  const scale = stormScale(w,h);
  const { left, top, mapWidth, mapHeight, diameter, stormX, travel } = scale;
  expect(left + mapWidth * redSpot.x).toBeCloseTo(stormX);
  expect(top + mapHeight * redSpot.y).toBeCloseTo(h / 2);
  expect(stormX - diameter / 2).toBeGreaterThan(0);
  expect(stormX + travel + diameter / 2).toBeLessThan(w);
  // Independently recover the physical widths from the displayed pixels.
  const kmPerDegree = 2 * Math.PI * 69911 / 360;
  expect(diameter / mapWidth * 360 * kmPerDegree * Math.cos(22.8 * Math.PI / 180)).toBeCloseTo(12742, 0);
  expect(diameter / mapHeight * 180 * kmPerDegree).toBeCloseTo(12742, 0);
  expect(earthSlide(1, -travel, travel)).toBeCloseTo(0);
  expect(earthSlide(.5, travel, travel)).toBe(1);
  expect(earthSlide(.5, -travel, travel)).toBe(0);
});
