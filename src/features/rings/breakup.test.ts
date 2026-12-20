import { readFileSync } from 'node:fs';
import { describe, it, expect, vi } from 'vitest';
import { decodeMoon, orbitChart, orbitRadii, showBreakup, minutes } from './breakup';
import { distanceRequest, firstSeparation, markers, separation } from './fragmentDistance';
import { RingVisit } from './edge';

describe('Saturn ice moon', () => {
  const data = new Int16Array(new Uint8Array(readFileSync('public/models/ice-moon.bin')).buffer);
  const run = decodeMoon(data);
  const read = (wide: boolean, t: number) => {
    const positions = new Float32Array(3 * run.count),
      light = new Float32Array(2 * run.count);
    const extent = run.sample(t, wide, positions, light);
    return { positions, light, extent };
  };
  it('starts with the same pile and conserves its center in both rotating frames', () => {
    expect(read(true, 0)).toEqual(read(false, 0));
    for (const wide of [false, true]) {
      const mass = run.radii.reduce((s, r) => s + r ** 3, 0);
      for (const time of [0, 30.1, 90, 135.5, 180]) {
        const { positions: p, light } = read(wide, time);
        expect(light.every((v) => v >= 0 && v <= 1)).toBe(true);
        for (let k = 0; k < 3; k++) {
          const center = run.radii.reduce((s, r, i) => s + r ** 3 * p[i * 3 + k], 0) / mass;
          expect(Math.abs(center)).toBeLessThan(0.15);
        }
      }
    }
    expect(() => decodeMoon(data.slice(0, -1))).toThrow();
  });
  it('reads the marked block centers from the displayed frame and seeks to a crossing', () => {
    const view = new RingVisit(true);
    view.openStudy();
    const study = view.study!;
    const ask = (s: string) => view.command(s, vi.fn());
    expect(ask('Show me when they are a kilometer apart')).toContain('Loading');
    study.setStatus('ready', run.fragment);
    study.showBoth(true);
    expect(ask('How far apart are they?')).toContain('close orbit 634 m, wide orbit 634 m');
    expect(study.trails).toBe(false);
    expect(ask('Could you show me when they’re a kilometre apart?')).toContain('close orbit 1000 m');
    expect(study.time).toBeGreaterThan(52);
    expect(study.time).toBeLessThan(53);
    expect(study).toMatchObject({ paused:true, trails:true, paired:true });
    for (const wide of [false,true]) {
      const { positions } = read(wide,study.time);
      const [a,b] = markers.map(i=>i*3);
      const distance = Math.hypot(...[0,1,2].map(k=>positions[a+k]-positions[b+k]));
      expect(distance).toBeCloseTo(separation(run.fragment,study.time,wide),3);
    }
    study.play(true);
    expect(ask('Stop when the two pieces are 2,000 meters apart')).toContain('Playback will pause');
    study.advance(20);
    expect(study.paused).toBe(true);
    expect(separation(run.fragment, study.time, false)).toBeCloseTo(2000,6);
    const held = study.time;
    study.compare(true);
    expect(ask('Show me when they are 1 km apart')).toContain('do not reach');
    expect(study.time).toBe(held);
    expect(distanceRequest('is the moon one kilometer wide')).toBeUndefined();
    expect(distanceRequest('show me when they reach 1.5 km')).toEqual({metres:1500,wait:false});
  });

  it('cancels an automatic stop if the visitor changes the experiment', () => {
    const view = new RingVisit(false);
    view.openStudy();
    const study = view.study!;
    study.setStatus('ready', run.fragment);
    for (const action of [() => study.seek(45), () => study.replay(), () => study.trace(false),
      () => study.compare(true), () => study.showBoth(true)]) {
      study.compare(false);
      study.replay();
      study.command('pause at 1 km');
      action();
      study.play(true);
      study.advance(10);
      expect(study.time).toBeGreaterThan(53);
    }
  });

  it('finds the first in-frame crossing even when both samples exceed the requested distance', () => {
    const fragment = (i:number,t:number) => ({x:i===markers[0]?4*t-2:0,y:0,z:0});
    expect(firstSeparation(fragment,false,1,0,1)).toBe(.25);
    expect(firstSeparation(fragment,false,1,.5,1)).toBe(.75);
    expect(firstSeparation(fragment,false,1,.8,1)).toBeUndefined();
  });

  it('leaves daylight between the enlarged ice and Saturn in the overhead view', () => {
    const { distanceScale, maxIceScale, saturnRadius } = orbitChart;
    for (const wide of [false, true]) {
      const r = orbitRadii[Number(wide)] * distanceScale;
      let clearance = Infinity;
      for (let t = 0; t <= minutes; t++) {
        const { positions } = read(wide, t);
        for (let i = 0; i < run.count; i++) {
          const x = positions[3*i], z = positions[3*i+2];
          // Closest approach over every magnification used on narrow screens.
          const s = Math.min(maxIceScale, Math.max(0, -r*z / (x*x + z*z || 1)));
          const block = 1.5 * run.radii[i] * maxIceScale;
          clearance = Math.min(clearance, Math.hypot(s*x, r+s*z) - block - saturnRadius);
        }
      }
      expect(clearance).toBeGreaterThan(0.02);
    }
  });

  it('tracks the same particles, with inner ice leading and outer ice trailing', () => {
    expect(run.fragment(591, 0, false).z).toBeLessThan(-300);
    expect(run.fragment(394, 0, false).z).toBeGreaterThan(300);
    expect(run.fragment(591, minutes, false).x).toBeGreaterThan(2500);
    expect(run.fragment(394, minutes, false).x).toBeLessThan(-3000);
    expect(read(false, minutes).extent).toBeGreaterThan(3800);
    expect(read(true, minutes).extent).toBeLessThan(480);
  });
  it('compares the two runs at the same instant without losing the inspected view', () => {
    const v = new RingVisit(true);
    const back = vi.fn();
    v.openStudy();
    const study = v.study!;
    study.setStatus('ready');
    study.compare(true);
    study.trace(true);
    study.zoom = 1.7;
    study.seek(117);
    expect(v.command('Show both orbits', back)).toContain('17 times');
    expect(study.paired).toBe(true);
    expect(study.zoom).toBe(1);
    v.command('show both orbits', back);
    v.command('back', back);
    expect(back).not.toHaveBeenCalled();
    expect(study).toMatchObject({ paired: false, wide: true, time: 117, paused: true, trails: true, zoom: 1.7 });
    v.command('resume', back);
    v.command('compare both orbits', back);
    v.advance(.03, false);
    expect(study.time).toBeGreaterThan(117);
    v.command('show me the close orbit', back);
    expect(study).toMatchObject({ paired: false, wide: false, paused: false, zoom: 1.7 });
  });
  it('holds the old view through comparison, replay, and return', () => {
    const v = new RingVisit(true),
      back = vi.fn();
    v.height = v.target = 3;
    v.command('Show me a moon breaking apart', back);
    const study = v.study!;
    study.setStatus('ready');
    v.advance(0.03, true);
    expect(study.time).toBe(0);
    v.command('follow two pieces', back);
    expect(study.trails).toBe(true);
    v.command('resume', back);
    v.advance(0.04, true);
    const t = study.time;
    expect(t).toBeGreaterThan(0);
    v.command('move farther from Saturn', back);
    expect(study.wide).toBe(true);
    expect(study.time).toBe(t);
    v.command('show me the end', back);
    expect(study.paused).toBe(true);
    expect(study.time).toBe(minutes);
    v.command('replay', back);
    expect(study.time).toBe(0);
    v.command('back', back);
    expect(v.study).toBeUndefined();
    expect(v.paused).toBe(true);
    expect(v.height).toBe(3);
    expect(back).not.toHaveBeenCalled();
    expect(showBreakup('Can you show me how a moon breaks apart?')).toBe(true);
    expect(showBreakup('How does a moon break apart?')).toBe(false);
  });
});
