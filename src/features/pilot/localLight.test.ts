import { expect, it } from 'vitest';
import { JupiterDisk } from './jupiterDisk';
import { Vector3, ShaderLib, type MeshStandardMaterial } from 'three';
import { getPlanetById } from '../../data/planets';
import { getMoonById } from '../../data/moons';
import { forgetMoonPosition, setPlanetPosition, setMoonPosition } from '../../utils/planetPositions';
import { transitRadius } from './ioTransit';
import { localLight } from './localLight';

it('shares moving, world-space shadow casters across the surface and ice shaders', () => {
  const field = localLight(getPlanetById('jupiter')!);
  const major = [getMoonById('io')!];
  const shader = { ...ShaderLib.standard, uniforms: {} } as Parameters<
    MeshStandardMaterial['onBeforeCompile']
  >[0];
  const ice = { ...ShaderLib.standard, uniforms: {} } as typeof shader;
  field.planet.onBeforeCompile(shader);
  field.terrain.onBeforeCompile(ice);
  expect(shader.fragmentShader).toContain('lightFraction*=sunlightPast(localMoons[i])');
  expect(ice.fragmentShader).toContain('lightFraction=sunlightPast(localParent)');
  expect(ice.uniforms.localParent).toBe(shader.uniforms.localParent);
  setPlanetPosition('sun', 10, 0, 0);
  setPlanetPosition('jupiter', 4, 0, 0);
  setMoonPosition('io', 6, 0, 0);
  field.update(major);
  expect(shader.uniforms.solarDirection.value.toArray()).toEqual([1, 0, 0]);
  const blockers = shader.uniforms.localMoons.value;
  expect(blockers[0].x).toBe(6);
  expect(blockers[0].w).toBeGreaterThan(0);
  expect(blockers[1].w).toBe(0);
  const ordinary = blockers[0].w;
  field.update(major, undefined, true);
  expect(blockers[0].w).toBe(transitRadius(getMoonById('io')!.diameter));
  expect(blockers[0].w).toBeLessThan(ordinary);
  field.update(major);
  expect(blockers[0].w).toBe(ordinary);
  setMoonPosition('io', 4, 0, 2);
  field.update(major);
  expect(blockers[0].z).toBe(2);
  setMoonPosition('callisto', 3, 0, 1);
  field.update([...major, getMoonById('callisto')!]);
  expect(blockers[1].w).toBeGreaterThan(0);
  setPlanetPosition('sun', 4, 0, 10);
  field.update(major);
  expect(blockers[1].w).toBe(0);
  expect(ice.uniforms.solarDirection.value.toArray()).toEqual([0, 0, 1]);
});

it('reads near and far shadows from the active lighting slots without moving the observer', () => {
  const disk = new JupiterDisk('europa');
  const field = localLight(getPlanetById('jupiter')!);
  const moons = [getMoonById('europa')!, getMoonById('io')!];
  const center = new Vector3(4,0,0);
  const sun = new Vector3(1,0,0);
  const ask = () => disk.command('Stella, which moon is casting that shadow on Jupiter?');
  expect(ask()).toContain('loading');
  expect(disk.command('What is casting that shadow?')).toBeUndefined();
  expect(disk.command('Show me Io’s shadow on Jupiter')).toBeUndefined();
  setPlanetPosition('jupiter', 4, 0, 0);
  setMoonPosition('europa', 7, 0, 0);
  setMoonPosition('io', 6, 0, .5);
  try {
    disk.update(new Vector3(6.9,0,0), center, .9, 0, false);
    field.update(moons, undefined, false, sun, 0, disk);
    expect(ask()).toContain('Europa was casting a shadow near the center');
    expect(ask()).toContain('beneath your feet');
    expect(disk.command('Whose shadow is that on Jupiter?')).toEqual(ask());
    expect(disk.command('Is that Io’s shadow on Jupiter?')).toEqual(ask());
    expect(disk.command('What’s that dark spot on Jupiter?')).toContain('Io was casting a shadow about 70%');
    field.update(moons.slice(0,1), undefined, false, sun, 0, disk);
    expect(ask()).not.toContain('Io');
    disk.update(new Vector3(1,0,0), center, .9, 0, false);
    expect(ask()).toContain('far side');
    expect(ask()).not.toContain('beneath your feet');
    sun.negate();
    field.update(moons, undefined, false, sun, 0, disk);
    expect(ask()).toContain('no Galilean');
    expect(ask()).not.toContain('far side');
    expect(disk.natural).toBe(false);
  } finally {
    for (const moon of moons) forgetMoonPosition(moon.id);
  }
});
