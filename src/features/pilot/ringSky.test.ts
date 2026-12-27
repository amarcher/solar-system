import { MathUtils, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { planets } from '../../data/planets';
import { RingSky, ringLatitude, uranusSkyFrame, uranusSkySeason, uranusSkySun } from './ringSky';

describe('Uranus cloud arrival', () => {
  it('keeps the illustrated sunlight and bearing consistent with Quest at any mesh longitude', () => {
    const tilt = planets.find(p => p.id === 'uranus')!.axialTilt;
    const angle = uranusSkySeason(tilt);
    const light = new Vector3(-Math.cos(angle), 0, -Math.sin(angle))
      .applyAxisAngle(new Vector3(0,0,1), -MathUtils.degToRad(tilt));
    const expected = uranusSkySun.clone().applyAxisAngle(new Vector3(1,0,0), ringLatitude-Math.PI/2);
    for(const spin of [0, 1.2, -3.11]) {
      const local = light.clone().applyAxisAngle(new Vector3(0,1,0), spin);
      const frame = uranusSkyFrame(local);
      expect(new Vector3(0,1,0).applyQuaternion(frame).y).toBeCloseTo(-.5);
      expect(local.applyQuaternion(frame.invert()).distanceTo(expected)).toBeLessThan(1e-6);
    }
  });

  it('answers without moving unless the visitor requests a turn', () => {
    const sky = new RingSky('uranus');
    expect(sky.wantsPan('Where are the rings?')).toBe(false);
    expect(sky.wantsPan('Can we look at the rings?')).toBe(true);
    expect(sky.wantsPan('Look at Epsilon')).toBe(true);
    expect(sky.wantsPan('Show me the rings of Saturn')).toBe(false);
    expect(sky.answer('Where are the rings?')).toBeUndefined();
    const inverse = uranusSkyFrame(uranusSkySun);
    sky.observe(new Vector3(0,1,0),1.017,inverse);
    sky.heading.set(0,0,-1).applyQuaternion(inverse);
    expect(sky.answer('Which way to the rings?')).toContain('straight ahead, about 36°');
    expect(sky.answer('Where are Saturn’s rings?')).toBeUndefined();
    expect(sky.visible).toBe(true);
    sky.observe(new Vector3(0,0,1),1.017,inverse.identity());
    expect(sky.visible).toBe(false);
    expect(sky.answer('Where are the rings?')).toContain('edge-on');
  });
});
