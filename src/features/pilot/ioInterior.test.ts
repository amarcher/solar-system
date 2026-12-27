import { ResonanceClock } from './alignment';
import { advanceForcing, forcingRequest, powerShare, readForcing } from './ioForcing';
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

it('advances damping in playback time and preserves the experiment while scrubbing', () => {
  const clock = new ResonanceClock();
  clock.current = 31;
  clock.setForcing(false);
  for (let i = 0; i < 240; i++) clock.advance(1 / 60);
  expect(clock.current).toBeCloseTo(3);
  const same = { driven:false, fraction:1 };
  advanceForcing(same,4);
  expect(clock.ioForcing?.fraction).toBeCloseTo(same.fraction,10);
  expect(same.fraction).toBeCloseTo(Math.exp(-1),10);
  for (const id of ['io','europa','ganymede'] as const)
    clock.drawMoon(id, 1, 0, displayEccentricity(id) * (id === 'io' ? same.fraction : 1), 1);
  expect(clock.answer('Is Io stretching?')).toContain('37% of its original illustrated eccentricity');
  clock.scrubPhase(12);
  clock.advance(.1);
  clock.endScrub();
  clock.pause();
  clock.setForcing(true);
  clock.advance(.1);
  expect(clock.ioForcing?.fraction).toBeCloseTo(same.fraction,10);
  clock.release();
  clock.setPace('half-speed');
  for(let i=0;i<80;i++) clock.advance(.1);
  expect(clock.ioForcing?.fraction).toBeCloseTo(1-(1-same.fraction)*Math.exp(-1),10);
  clock.resetForcing();
  expect(clock.ioForcing).toBeUndefined();
});

it('round trips the current envelope and switch through room and web snapshots', () => {
  const place = {level:'orbit',planet:'jupiter',moon:'io'} as const;
  for (const driven of [false,true,'half'] as const) {
    const ioForcing = {driven,fraction: driven === 'half' ? .5 : .32145};
    const view = {aim: neutral(), paused:true, phase: 6, reference:true, insideIo:true, ioForcing};
    const href = viewLink('https://example.org',place,view)!;
    const path = new URL(sharedViewLink(href)).pathname;
    expect(jupiterLesson(installedView(path)!)).toMatchObject({ioForcing, phase:6, insideIo:true});
    for (const change of [{circular:true},{insideIo:false},{heat:true}])
      expect(viewLink('https://example.org',place,{...view,...change})).not.toContain('forcing');
  }
  for (const input of ['off-100001','on-NaN','off--1','on-3.14','xxx-1'])
    expect(readForcing(input)).toBeUndefined();
  expect(forcingRequest('Could we turn off the tugs?')).toBe('off');
  expect(forcingRequest('Turn them all off')).toBeUndefined();
  expect(forcingRequest('Restore the resonant tugs')).toBe('on');
  expect(forcingRequest('Do not stop the tugs')).toBeUndefined();
});

it('opens the Io experiment only for a deliberate action from outside', () => {
  expect(forcingRequest('Show me what happens if Europa and Ganymede stop tugging on Io.', false)).toBe('off');
  expect(forcingRequest('Can we see what happens without the tugs?', false)).toBe('off');
  expect(forcingRequest('What if Europa and Ganymede stopped tugging on Io?', false)).toBe('explain');
  for (const question of ['What happens without the tugs?', 'Restore the tugs', 'How oval is the orbit?',
    'Do not turn off the tugs', 'Show me what happens if Europa stops pulling on Io']) {
    expect(forcingRequest(question, false)).toBeUndefined();
  }
});

it('holds a quarter of the eccentricity heating while the moons continue orbiting', () => {
  const clock = new ResonanceClock();
  clock.setForcing('half');
  const start = clock.current;
  for (let i = 0; i < 90; i++) clock.advance(.1);
  expect(clock.current).not.toBe(start);
  expect(powerShare(clock.ioForcing!.fraction)).toBe(.25);
  clock.setForcing(true);
  clock.advance(.1);
  expect(clock.ioForcing!.fraction).toBeGreaterThan(.5);
  clock.resetForcing();
  expect(clock.ioForcing).toBeUndefined();
  expect(forcingRequest('What if we halve Io’s eccentricity?', false)).toBe('predict');
  expect(forcingRequest("Halve Io's eccentricity", false)).toBe('half');
  expect(forcingRequest('Do not halve Io’s eccentricity')).toBeUndefined();
  expect(forcingRequest('How much tidal heating is left?')).toBe('power');
  expect(forcingRequest('Restore the original orbit')).toBe('reset');
});
