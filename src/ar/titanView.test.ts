import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { circleDragonfly, advanceTitan, enterTitan, steerTitan, titanAnchor } from './titanSite';
import { titanReturn, titanView } from './titanView';
import { titanFloor } from '../features/pilot/titan';

const link = '?scene=kraken&coast=2&viewpoint=1,-0.32,-0.14,1,2,-1105,3.8,3.8,73.45,1,0';

it.each([0, 1.2, 1.9])('restores bearing and sea phase for a tracked height of %s', y => {
  const head = new Vector3(.62, y, -.31);
  const direction = new Vector3(.7, -.63, .2).normalize();
  const view = titanView(link)!;
  expect(view).toMatchObject({ site: 'kraken', paused: true, seconds: 73.45 });
  const a = titanAnchor(view.site, head, direction, view);
  const eye = head.clone().applyQuaternion(a.turn).add(a.position);
  const forward = direction.clone().applyQuaternion(a.turn);
  expect(eye.distanceTo(new Vector3(2, 3.8, -1105))).toBeLessThan(1e-8);
  expect(Math.atan2(-forward.x, -forward.z)).toBeCloseTo(-.32, 8);
  expect(forward.y).toBeCloseTo(direction.y, 8);
  expect(a.motion).toBe('hover');
  expect(a.speed).toBe(0);
});

it('keeps the rig above a low shot and uses physical height at touchdown', () => {
  const head = new Vector3(.1, 1.92, -.1);
  const direction = new Vector3(0, 0, -1);
  const view = titanView(link.replace('3.8,3.8', '1.65,1.65'))!;
  expect(titanAnchor(view.site, head, direction, view).height).toBe(0);
  const floor = titanFloor(0, 0);
  const ground = titanView('?scene=titan&viewpoint=1,0,0,1,0,0,' + (floor+1.65) + ',9,0,0,1')!;
  const a = titanAnchor(ground.site, head, direction, ground);
  expect(a.motion).toBe('ground');
  expect(a.height).toBeCloseTo(floor, 8);
});

it('rejects malformed and submerged viewpoints', () => {
  expect(titanView('?scene=kraken')).toBeUndefined();
  expect(titanView(link.replace('3.8,3.8','-3,3.8'))).toBeUndefined();
  expect(titanView(link.replace('kraken','resonance'))).toBeUndefined();
});

it('faces the selected side of Dragonfly while keeping the pre-inspection hover for Back', () => {
  const link = '?scene=titan&part=skids&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1';
  const view = titanView(link)!;
  expect(view.inspection?.part).toBe('skids');
  const head = new Vector3(.25, 1.56, -.6);
  const forward = new Vector3(.7, -.45, .2).normalize();
  const { anchor, previous } = enterTitan(view, head, forward);
  expect(anchor.motion).toBe('ground');
  expect(previous).toMatchObject({ motion: 'hover', x: 3, z: 6 });
  const target = new Vector3(-.15-anchor.x, 0, -6.5-anchor.z);
  const heading = forward.clone().applyQuaternion(anchor.turn).setY(0);
  expect(target.angleTo(heading)).toBeCloseTo(0, 6);
  expect(target.length()).toBeCloseTo(3.35, 7);
  expect(titanView(link.replace('skids','unknown'))?.inspection?.part).toBeUndefined();
  expect(titanView(link.replace('3,6,12', '100,6,12'))).toBeUndefined();
});

it('keeps a held Kraken view independent of room orientation and eye height', () => {
  const saved = titanView(link)!;
  for (const y of [0, 1.2, 1.9]) {
    const head = new Vector3(.45,y,-1.4);
    const anchor = enterTitan(saved, head, new Vector3(1,0,0)).anchor;
    const route = titanReturn('https://example.org/ar?launch=app&private=secret', anchor, 73.45, false)!;
    expect(route.href).not.toMatch(/launch|private|secret/);
    expect(titanView(new URL(route.href).search)).toEqual(saved);
  }
});

it('restores the simulated course and wave time without starting another flight', () => {
  const anchor = enterTitan(titanView(link)!, new Vector3(0,1.6,0), new Vector3(0,0,-1)).anchor;
  steerTitan(anchor,'fly',new Vector3(.2,0,-1));
  for (let n=0;n<90;n++) advanceTitan(anchor,1/30);
  const route = titanReturn('https://example.org',anchor,82.5,false)!;
  const next = titanView(new URL(route.href).search)!;
  expect(next).toMatchObject({site:'kraken',seconds:82.5,grounded:false,paused:true});
  expect(next.yaw).toBeCloseTo(Math.atan2(-anchor.course.x,-anchor.course.z),5);
  expect(next.x).toBeCloseTo(anchor.x,5);
  expect(next.z).toBeCloseTo(anchor.z,5);
  expect(anchor.motion).toBe('flight');
  expect(titanReturn('https://example.org',anchor,NaN,false)).toBeUndefined();
});

it('preserves Dragonfly hardware only in a close inspection', () => {
  const anchor = titanAnchor('titan', new Vector3(0,1.6,0), new Vector3(0,0,-1));
  const read = (inspecting:boolean) => {
    const route=titanReturn('https://example.org',anchor,0,inspecting,'skids')!;
    return titanView(new URL(route.href).search)!;
  };
  expect(read(true)).toMatchObject({grounded:true,inspection:{part:'skids'}});
  expect(read(false).inspection).toBeUndefined();
});

it('shares the chosen side and selected assembly after a walk around Dragonfly', () => {
  const head = new Vector3(0.62, 1.45, -0.31);
  const forward = new Vector3(1, 0, 0);
  const view = titanView('?scene=titan&part=rotors&viewpoint=1,0.28,0,1,3,6,12,9,18,0,0,0.62,0.34,1')!;
  let { anchor } = enterTitan(view, head, forward);
  for (let i = 0; i < 8; i++) {
    anchor = circleDragonfly(anchor, head, 1);
    const route = titanReturn('https://example.org', anchor, 42, true, 'rotors')!;
    const next = titanView(new URL(route.href).search)!;
    expect(next.inspection?.part).toBe('rotors');
    const restored = enterTitan(next, head, forward).anchor;
    expect(restored.x).toBeCloseTo(anchor.x, 4);
    expect(restored.z).toBeCloseTo(anchor.z, 4);
  }
});
