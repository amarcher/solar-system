import { expect, it } from 'vitest';
import { TitanMeter, titanReading, titanSurfaceAnswer, type TitanSample } from './titanReading';
import { advanceFlight, launch } from './flight';
import { neutral } from './model';
import { shoreline } from './coastalGuide';
import { titanFloor } from './titan';

const start: TitanSample = { x: 0, z: 0, yaw: 0, mare: false, height: titanFloor(0, 0) + 1.65, speed: 0 };
const ask = (q: string, s: Partial<TitanSample> = {}) => titanReading(q, () => ({ ...start, ...s }));

it('reports Dragonfly relative to the current view, even after a half turn', () => {
  expect(ask('Where is Dragonfly?')).toContain('6.5 m away horizontally, straight ahead');
  expect(ask('Which way is Dragonfly?', { yaw: Math.PI })).toContain('behind you');
  expect(ask('How far is Dragonfly?', { mare: true })).toContain('separate illustrated sites');
  expect(ask('How far to shore?')).toContain('no shoreline');
});

it('reads local terrain and actual horizontal motion, clearing stale readings on a pause or site change', () => {
  const meter = new TitanMeter();
  const f = launch('titan');
  f.east = 70;
  f.height = titanFloor(f.east, 0) + 4.2;
  meter.travel(0.3, -0.4, 0.05);
  meter.place(false, 0, f);
  expect(meter.answer('Stella, how high are we right now?', false)).toContain('4.2 m above the dunes');
  expect(meter.answer('How fast are we flying?', false)).toContain('10.0 m/s');
  expect(meter.answer('How high are we?', true)).toContain('changing');
  meter.reset();
  expect(meter.answer('How high are we?', false)).toContain('changing');
  meter.place(false, 0, f);
  expect(meter.answer("What's our speed?", false)).toContain('ground speed was zero');
});

it('locates the modeled shoreline along the flight path while looking behind', () => {
  const aim = shoreline({ ...neutral(), mare: true, cruise: launch('titan', true) }, true)!;
  const f = aim.cruise!;
  const s = { x: f.east, z: f.south, height: f.height, mare: true, yaw: aim.yaw + Math.PI, course: aim.yaw };
  expect(ask('How far is the shore ahead?', s)).toMatch(
    /flight path was about (6\.8|7\.0|7\.3) m away, behind you/,
  );
  expect(ask('What is below us?', s)).toContain('liquid');
  expect(ask('How high are we?', s)).toContain('2.1 m above the mean level');
  const coast = { ...s, x: -26, z: 246 };
  expect(ask('How far to shore?', coast)).toContain('solid ground');
});

it('tracks travel through the guided turn even though the throttle starts at zero', () => {
  const f = launch('titan', true);
  const aim = shoreline({ ...neutral(), mare: true, cruise: f }, false)!;
  const meter = new TitanMeter();
  const cruise = aim.cruise!;
  for (let i = 0; i < 15; i++) advanceFlight('titan', aim, 0.1);
  const { east, south } = cruise;
  advanceFlight('titan', aim, 0.1);
  meter.travel(cruise.east - east, cruise.south - south, 0.1);
  meter.place(true, aim.yaw, cruise);
  expect(cruise.speed).toBe(0);
  expect(meter.answer('How fast are we moving?', true)).toContain('m/s');
});

it('does not take readings for unrelated questions or navigation', () => {
  for (const q of [
    'How fast does Dragonfly fly?',
    'Take me to the shore',
    'Fly lower',
    'How far is Saturn from the Sun?',
    'Land on Titan',
  ])
    expect(
      titanReading(q, () => {
        throw Error('Unexpected sample');
      }),
    ).toBeUndefined();
});

it('distinguishes the illustrated sea from the Dragonfly site and separates images by instrument', () => {
  expect(titanSurfaceAnswer('Is this real?', true)?.scene).toBe('radar');
  expect(titanSurfaceAnswer('Is this real?', false)?.scene).toBe('landingMap');
  expect(titanSurfaceAnswer('Will Dragonfly land here?', true)?.answer).toContain('far to the north');
  expect(titanSurfaceAnswer('Are these waves real?', true)?.answer).toContain('imagined');
  expect(titanSurfaceAnswer('Stella, did Cassini see the reflection?', true)?.scene).toBe('sunglint');
  expect(titanSurfaceAnswer('Is this water?', false)).toBeUndefined();
  for (const q of ['Show me Cassini radar', 'What if this sea is real?', 'Where is Dragonfly?', 'How high are we?'])
    expect(titanSurfaceAnswer(q, true)).toBeUndefined();
});

it('distinguishes the simulated wind from Cassini evidence only at the sea', () => {
  for (const q of ['Why are some patches smoother?', 'What makes those ripples?', 'Is this wind real?']) {
    expect(titanSurfaceAnswer(q, true)?.answer).toContain('We imagined this wind');
    expect(titanSurfaceAnswer(q, false)).toBeUndefined();
  }
});

it('distinguishes observed polar fog from the illustrated weather at Kraken Mare', () => {
  for (const q of ['Is that mist real?', 'Did Cassini see fog here?', 'Why is it so foggy?']) {
    const a = titanSurfaceAnswer(q, true);
    expect(a?.answer).toMatch(/south pole.*north.*imagined/);
    expect(a?.scene).toBe('radar');
    expect(titanSurfaceAnswer(q, false)).toBeUndefined();
  }
  expect(titanSurfaceAnswer('Why is the sky orange?', false)?.scene).toBe('landingMap');
  expect(titanSurfaceAnswer('What makes the haze?', true)?.answer).toContain('methane and nitrogen');
  expect(titanSurfaceAnswer('Lift the mist', true)).toBeUndefined();
});

it('separates the invented cliffs from Cassini’s measurements at Ligeia Mare', () => {
  for (const question of ['Are these cliffs real?', 'How did those inlets form?', 'Does Titan have rivers?']) {
    const response = titanSurfaceAnswer(question, true);
    expect(response?.scene).toBe('canyons');
    expect(response?.answer).toMatch(/imagined.*Kraken Mare.*Ligeia Mare.*570/);
    expect(titanSurfaceAnswer(question, false)).toBeUndefined();
  }
});

it('explains the artistic origin of the coastal material separately from the dune stones', () => {
  expect(titanSurfaceAnswer('Are those rocks real?', true)?.answer).toContain('Mars rover');
  expect(titanSurfaceAnswer('Are those rocks real?', false)?.scene).toBe('huygens');
});
