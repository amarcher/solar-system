import { expect, it } from 'vitest';
import { fitImage, frame, gesture, manipulate } from './odysseyFrame';

const phone = { width: 390, height: 728 };
const desktop = { width: 1120, height: 574 };

it('shows different ends of the central strip on both portrait and landscape screens', () => {
  for (const size of [phone, desktop]) {
    const rim = frame('rim', size);
    const mountain = frame('mountain', size);
    const { height } = fitImage(size);
    expect((mountain.y - rim.y) * height * rim.zoom).toBeGreaterThan(size.height / 2);
    expect(frame(rim, size)).toEqual(rim);
  }
});

it('keeps a landmark under a moving pinch midpoint', () => {
  const from = gesture([
    { x: 60, y: 15 },
    { x: 120, y: 15 },
  ]);
  const to = gesture([
    { x: 0, y: 18 },
    { x: 120, y: 18 },
  ]);
  const plain = frame('full', desktop);
  const next = manipulate(plain, desktop, from, to, to.span / from.span);
  expect(next.zoom).toBe(2);
  const { width, height } = fitImage(desktop);
  expect(next.x + to.x / (width * next.zoom)).toBeCloseTo(plain.x + from.x / width);
  expect(next.y + to.y / (height * next.zoom)).toBeCloseTo(plain.y + from.y / height);
});

it('limits zoom and keeps the photograph in frame when the user pans past the edge', () => {
  const center = { x: 0, y: 0 };
  const far = { x: 20000, y: -20000 };
  const edge = manipulate(frame('full', phone), phone, center, far, 200);
  expect(edge.zoom).toBe(8);
  expect(edge.x).toBeCloseTo(1 / 16);
  expect(edge.y).toBeCloseTo(1 - phone.height / (16 * fitImage(phone).height));
  expect(manipulate(edge, phone, center, center, 0.001)).toEqual(frame('full', phone));
});

it('keeps the whole silhouette and the gesture anchor on a portrait cutaway', () => {
  const size = { ...phone, aspect:16/9, subjectWidth:.72 };
  const fit = fitImage(size);
  expect(fit.width / fit.height).toBeCloseTo(16/9);
  expect(.34 * fit.width).toBeLessThan(phone.width / 2);
  const at = {x:-.276 * fit.width, y:0};
  const result = manipulate(frame('full',size),size,at,at,2);
  expect(result.x + at.x / (fit.width * result.zoom)).toBeCloseTo(.224);
});
