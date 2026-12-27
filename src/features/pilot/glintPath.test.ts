import { expect, it } from 'vitest';
import { glintPath } from './glintPath';
import { reflectionPitch, reflectionYaw, seaSun } from './seaLight';
import { TitanMeter, titanReading } from './titanReading';
import { readView } from './viewpoint';
import { launch } from './flight';

it('distinguishes a dry mirror point, a hidden bay and a ridge casting shade on liquid', () => {
  expect(glintPath(-45, -2800, 3.8).state).toBe('land');
  expect(glintPath(12, -2915, 3.8).state).toBe('hidden');
  expect(glintPath(-37, -2800, 3.8).state).toBe('shadow');
  expect(glintPath(20, -2800, 3.8).state).toBe('open');
});

it('matches both shared views and the Sun used by the sea shader', () => {
  for (const [north, state] of [[2810, 'shadow'], [1500, 'open']] as const) {
    const view = readView('kraken', '?coast=2&viewpoint=1,0.269849,-0.146285,1,0,-' + north + ',3.8,3.8,18,0,0')!;
    const f = view.aim.cruise!;
    expect(f.moving).toBe(false);
    const path = glintPath(f.east, f.south, f.height);
    expect(path.state).toBe(state);
    expect(-Math.sin(view.aim.yaw) * path.distance).toBeCloseTo(f.height * seaSun[0] / seaSun[1], 4);
    expect(-Math.cos(view.aim.yaw) * path.distance).toBeCloseTo(f.height * seaSun[2] / seaSun[1], 4);
    expect(view.aim.pitch - .095).toBeCloseTo(reflectionPitch, 5);
  }
});

it('uses the eye rather than the course and never interprets questions as travel', () => {
  const meter = new TitanMeter();
  const cruise = { ...launch('titan', true), height: 3.8, south: -1500 };
  meter.travel(0, -1, .1);
  meter.place(true, .6, cruise, -.5);
  expect(meter.answer("Where's the Sun’s reflection right now?", true)).toContain('19 degrees to your right. Look 15 degrees up');
  meter.place(true, reflectionYaw, cruise, reflectionPitch);
  expect(meter.answer('Where is the glint?', true)).toContain('straight ahead. Keep this tilt.');
  expect(meter.glintCue()).toContain('open');
  meter.reset();
  expect(meter.glintCue()).toBe('');
  expect(meter.answer('Where is the glint?', true)).toContain('changing');
  for (const q of ['Show me Cassini’s glint', 'Look at the reflection', 'Is the reflection real?', 'Show me the basin'])
    expect(titanReading(q, () => { throw Error('unexpected terrain query'); })).toBeUndefined();
});
