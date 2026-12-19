import { expect, it } from 'vitest';
import { flexActivity, ioInteriorRequest } from './ioInterior';
import { displayEccentricity, laplace } from './resonance';
import { installedView } from '../../ar/installedView';
import { jupiterLesson } from '../../ar/jupiterLesson';
import { neutral } from './model';
import { viewLink } from './viewpoint';
import { sharedViewLink } from '../../utils/sharedView';

it('distinguishes rate of flexing from the size of the tidal bulge', () => {
  const e = displayEccentricity('io');
  for (let i = 0; i < 4; i++) {
    const time = i * 8;
    for (const offset of [0, 4]) expect(flexActivity(laplace('io', time + offset), e)).toBeCloseTo(0, 10);
    for (const offset of [2, 6]) {
      const angle = laplace('io', time + offset);
      expect(flexActivity(angle, e)).toBeGreaterThan(0.75);
      expect(flexActivity(angle, 0)).toBe(0);
    }
  }
});
it('preserves the section and orbit phase on direct, copied and installed links', () => {
  const link = viewLink(
    'https://spaceexplorer.tech',
    { level: 'orbit', planet: 'jupiter', moon: 'io' },
    {
      aim: neutral(),
      paused: true,
      phase: 9.5,
      reference: true,
      insideIo: true,
      circular: true,
    },
  )!;
  for (const route of [new URL(link).search, new URL(sharedViewLink(link)).pathname]) {
    const query = installedView(route.startsWith('?') ? '/' + route : route)!;
    expect(jupiterLesson(query)).toMatchObject({ target: 'io', insideIo: true, phase: 9.5, circular: true });
  }
  expect(jupiterLesson(installedView('/?scene=io-flex&section=io')!)?.insideIo).toBe(true);
  expect(installedView('/?scene=io-heat&section=io')).toBeUndefined();
  expect(installedView('/?scene=io-flex&section=io&section=io')).toBeUndefined();
});
it('keeps questions and scientific observations separate from cutaway commands', () => {
  expect(ioInteriorRequest('Stella, can we see inside Io?')).toBe('open');
  expect(ioInteriorRequest('Does Io have a magma ocean?')).toBe('explain');
  expect(ioInteriorRequest('Close the cutaway')).toBe('close');
  expect(ioInteriorRequest('Show me Io’s volcanoes')).toBeUndefined();
  expect(ioInteriorRequest('Do not open Io’s interior')).toBeUndefined();
});
