import { expect, it, vi } from 'vitest';
import {
  reportSpectrum,
  spectrumLabel,
  subscribeSpectrum,
  titanInfrared,
  titanViewBrief,
} from './titanSpectrum';

it('keeps the initial fly-in hazy and reveals the mosaic progressively with zoom', () => {
  expect(titanInfrared(0.1)).toBe(0);
  expect(titanInfrared(1)).toBe(0);
  expect(titanInfrared(1.4)).toBeCloseTo(0.5);
  expect(titanInfrared(2)).toBe(1);
  for (let zoom = 1; zoom <= 2; zoom += 0.01) {
    const step = titanInfrared(zoom + 0.01) - titanInfrared(zoom);
    expect(step).toBeGreaterThanOrEqual(0);
    expect(step).toBeLessThan(0.024);
  }
});

it('changes the image credit only when moving between spectral views', () => {
  const changed = vi.fn();
  const stop = subscribeSpectrum(changed);
  reportSpectrum(0);
  reportSpectrum(0.4);
  reportSpectrum(0.6);
  expect(spectrumLabel()).toBe('Haze + infrared');
  reportSpectrum(1);
  expect(spectrumLabel()).toBe('Cassini · infrared');
  stop();
  reportSpectrum(0);
  expect(changed).toHaveBeenCalledTimes(2);
  expect(spectrumLabel()).toBe('Titan · haze');
});

it('withholds confirmation while Titan is out of frame and follows manual changes', () => {
  reportSpectrum(1, false);
  expect(titanViewBrief()).toBe('');
  reportSpectrum(1, true);
  expect(titanViewBrief()).toContain('938 nm');
  reportSpectrum(0.5, true);
  expect(titanViewBrief()).toContain('blend');
  reportSpectrum(0, true);
  expect(titanViewBrief()).toContain('Orange haze');
  reportSpectrum(0);
  expect(titanViewBrief()).toBe('');
});
