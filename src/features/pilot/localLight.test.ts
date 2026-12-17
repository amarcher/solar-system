import { expect, it } from 'vitest';
import { ShaderLib, type MeshStandardMaterial } from 'three';
import { getPlanetById } from '../../data/planets';
import { getMoonById } from '../../data/moons';
import { setPlanetPosition, setMoonPosition } from '../../utils/planetPositions';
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
