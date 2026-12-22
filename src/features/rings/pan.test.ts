import { describe, expect, it, vi } from 'vitest';
import { ringDemo, wakeCue } from '../../journey/rings';
import { RingVisit } from './edge';
import { duration, encounters, encounterSteps, halfGap, showPan, steps, streamline } from './pan';

describe('Pan and the Encke wakes', () => {
  it('resolves a horseshoe turn and a close scatter outside Pan at the displayed timestep', () => {
    for (const { name, offset } of encounters) {
      const path = streamline(offset, true, encounterSteps);
      const refined = streamline(offset, true, encounterSteps * 2);
      const free = streamline(offset, false, encounterSteps);
      let error = 0;
      let closest = Infinity;
      let inner = false;
      for (let i = 18 * encounterSteps / duration; i <= 32 * encounterSteps / duration; i++) {
        const { x, z } = path[i];
        error = Math.max(error, Math.hypot(x - refined[2*i].x, z - refined[2*i].z));
        closest = Math.min(closest, Math.hypot(x,z));
        if (x > 0 && z < -halfGap) inner = true;
      }
      expect(error).toBeLessThan(0.005);
      const after = 29 * encounterSteps / duration;
      expect(free[after]).toMatchObject({z: offset, u: -1.5*offset});
      expect(free[after].x).toBeGreaterThan(0);
      if (name === 'Horseshoe') {
        expect(closest).toBeGreaterThan(70);
        expect(path[after].u).toBeLessThan(0);
        expect(path[after].z).toBeGreaterThan(0);
        expect(path[after].x).toBeLessThan(0);
      } else {
        expect(closest).toBeGreaterThan(26);
        expect(closest).toBeLessThan(33);
        expect(inner).toBe(true);
      }
    }
  });

  it('holds a reduced-motion encounter through a comparison and photo, then replays on request', () => {
    const view = new RingVisit(true);
    const say = (q: string) => view.command(q, vi.fn());
    expect(say('Follow two grains past Pan')).toContain('horseshoe turn');
    expect(view.paused).toBe(true);
    const start = view.traceStart;
    say('Turn off Pan’s gravity');
    view.advance(.05, true);
    expect(view.strength).toBe(0);
    say('Show me Cassini’s photograph of Pan');
    expect(view.plate).toBeDefined();
    say('Back');
    expect(view.traceStart).toBe(start);
    say('Replay the ice paths');
    expect(view.traceStart).toBe(view.panTime);
    expect(view.paused).toBe(false);
    say('Back to the wakes');
    expect(view.tracing).toBe(false);
    expect(view.pan).toBe(true);
    expect(view.gravity).toBe(false);
  });

  it('changes illumination without resetting the camera, photo crop or Pan experiment', () => {
    const view = new RingVisit(false);
    const say = (q: string) => view.command(q, vi.fn());
    say('Show me Daphnis');
    const plate = view.plate!;
    view.finishPhoto(plate, 'ready');
    view.magnifyPan(true);
    say('Show me Daphnis’s waves in 3D');
    expect(view.showingPhoto).toBe(false);
    expect(wakeCue(true, plate).source).toContain('rippling-shadows');
    say('Look along the rings');
    say('Zoom in');
    expect(say('Raise the Sun')).toContain('18°');
    expect(view.diagram).toMatchObject({ tilt: 0.17, zoom: 1.5, high: true });
    expect(say('Lower the Sun')).toContain('1.5°');
    say('Back');
    expect(view.showingPhoto).toBe(true);
    expect(view.plate).toBe(plate);
    expect(plate.close).toBe(true);
    say('Back');
    expect(view.diagram).toBe(view);
    expect(view.zoom).toBe(1);
    expect(say('Show me Daphnis in 3D')).toContain('PIA11654');
    view.finishPhoto(view.plate!, 'failed');
    expect(view.brief()).toContain('1.5°');
    expect(say('Back to the photograph')).toContain('unavailable');
    say('Lower the Sun');
    say('Back to Saturn');
    expect(view.waves).toBeUndefined();
  });

  it('keeps the same comparison while inspecting the actual Cassini observation', () => {
    const v = new RingVisit(false),
      back = vi.fn();
    ringDemo(v, 'pan');
    v.advance(0.05, false);
    ringDemo(v, wakeCue(v.gravity).action);
    expect(v.gravity).toBe(false);
    expect(v.command('Show me Cassini’s photograph of Pan', back)).toContain('Loading Cassini');
    v.plate!.status = 'ready';
    expect(v.command('Find Pan', back)).toContain('bright speck');
    expect(v.plate?.close).toBe(true);
    expect(v.brief()).toContain('PIA07528');
    v.advance(0.05, false);
    expect(v.panTime).toBe(0.1);
    ringDemo(v, wakeCue(v.gravity, v.plate).action);
    expect(v.plate).toBeUndefined();
    expect(v.gravity).toBe(false);
    expect(wakeCue(v.gravity).action).toBe('restorePan');
    v.command('Turn it back on', back);
    expect(wakeCue(v.gravity).action).toBe('shepherd');
    v.photograph();
    v.command('Back to the ring ice', back);
    expect(v.diagram).toBeUndefined();
    expect(back).not.toHaveBeenCalled();
  });
  it('keeps the right source through a late load, failure and retry', () => {
    const view = new RingVisit(true);
    const say = (text: string) => view.command(text, vi.fn());
    expect(say('Is Daphnis in the Encke Gap?')).toBeUndefined();
    expect(say('Show me Daphnis')).toContain('Loading Cassini');
    const first = view.plate!;
    view.finishPhoto(first, 'ready');
    expect(view.brief()).toContain('Keeler Gap');
    say('Zoom in');
    say('Show me the wave shadows');
    expect(view.showingPhoto).toBe(true);
    expect(view.plate?.close).toBe(false);
    const pending = view.plate!;
    say('Next photo');
    view.finishPhoto(pending, 'ready');
    expect(view.plate?.status).toBe('loading');
    expect(view.plate?.photo).toBe('pan');
    say('Previous photo');
    view.finishPhoto(view.plate!, 'failed');
    expect(view.brief()).toContain('unavailable');
    say('Show me the rippling shadows');
    view.finishPhoto(view.plate!, 'ready');
    expect(say('How high are the waves?')).toContain('0.5 to 1.5 km');
    expect(wakeCue(true, view.plate).source).toContain('rippling-shadows');
    say('Back to the model');
    expect(view.plate).toBeUndefined();
    expect(view.paused).toBe(true);
  });

  it('recovers circular shear when only Saturn acts', () => {
    expect(halfGap).toBe(161);
    for (const z of [-halfGap, halfGap]) {
      const path = streamline(z, false);
      for (const i of [0, steps / 2, steps]) {
        expect(path[i].z).toBeCloseTo(z, 8);
        expect(path[i].x).toBeCloseTo(-1.5 * z * duration * (i / steps - 0.5), 7);
      }
    }
  });
  it('puts the larger oscillations ahead inside and behind outside, weakening with distance', () => {
    const amplitude = (z: number, downstream: boolean) =>
      Math.max(
        ...streamline(z)
          .filter((p) => Math.abs(p.x) > 1200 && p.x * z < 0 === downstream)
          .map((p) => Math.abs(p.z - z)),
      );
    for (const z of [-halfGap, halfGap]) {
      expect(amplitude(z, false)).toBeLessThan(0.2);
      expect(amplitude(z, true)).toBeGreaterThan(1);
      expect(amplitude(z, true)).toBeLessThan(2);
      expect(amplitude(z * 2, true)).toBeLessThan(0.5);
    }
  });
  it('compares at the same instant and returns to the same drift and eye height', () => {
    const v = new RingVisit(true),
      back = vi.fn();
    v.rendered();
    v.height = v.target = 0;
    v.command('Show me Pan’s wakes', back);
    expect(v.pan).toBe(true);
    v.command('Turn off Pan’s gravity', back);
    v.advance(0.01, true);
    expect(v.strength).toBe(0);
    expect(v.panTime).toBe(0);
    v.command('turn it back on', back);
    v.advance(0.01, true);
    expect(v.strength).toBe(1);
    v.command('resume', back);
    v.advance(0.05, false);
    v.command('go back', back);
    expect(v.pan).toBe(false);
    expect(v.height).toBe(0);
    expect(v.seconds).toBe(0.05);
    expect(back).not.toHaveBeenCalled();
    expect(showPan('Pan to the right')).toBe(false);
    expect(showPan('Can you show me Pan?')).toBe(true);
    expect(showPan('How big is Pan?')).toBe(false);
  });
});
