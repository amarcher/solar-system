import { BufferAttribute, BufferGeometry, Points, Vector3 } from 'three';
import { expect, it } from 'vitest';
import { ioSources, sites } from '../features/pilot/ioHeat';
import { arSceneContext } from './arVoice';
import { ioContact } from './ioContact';

const { positions } = ioSources();
const map = new Points(new BufferGeometry().setAttribute('position', new BufferAttribute(positions, 3)));
map.position.set(2, 4, -16);
map.rotation.set(0.12, 1.3, -0.2);
map.scale.set(1.19, 0.917, 0.917).multiplyScalar(0.146);
const contacts = ioContact();
it('resolves every front-facing JIRAM position and rejects the same point from behind', () => {
  for (const site of sites) {
    const point = new Vector3().fromArray(positions, site.index * 3);
    const hit = map.localToWorld(point.clone());
    const eye = map.localToWorld(point.clone().multiplyScalar(5));
    const behind = map.localToWorld(point.clone().multiplyScalar(-5));
    expect(contacts.pick(map, hit, eye, 0.42)?.index).toBe(site.index);
    expect(contacts.pick(map, hit, behind, 0.42)).toBeUndefined();
  }
});
it('uses the stretched surface for a fingertip at either end of Io', () => {
  for (const axis of [new Vector3(1, 0, 0), new Vector3(0, 0, -1)]) {
    const p = map.localToWorld(axis);
    const outward = p.clone().sub(map.position).normalize();
    expect(contacts.gap(map, p)).toBeCloseTo(0, 6);
    expect(contacts.gap(map, p.addScaledVector(outward, 0.012))).toBeCloseTo(0.012, 6);
  }
});
it.each([false, true])('keeps the last reading in context only during the Io visit (VR=%s)', (vr) => {
  const site = sites.find((s) => s.name === 'Pele')!;
  const brief = (id: string, visible: boolean) =>
    arSceneContext(id, vr, 'eccentric', '', '', undefined, false, { site, visible });
  expect(brief('io', true)).toContain('Pele (JRM173)');
  expect(brief('io', false)).toContain('Previous reading');
  expect(brief('jupiter', true)).not.toContain('JRM173');
});
