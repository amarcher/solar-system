import { describe, expect, it, vi } from 'vitest';
import { ringDemo, wakeCue } from '../../journey/rings';
import { RingVisit } from './edge';
import { duration, halfGap, showPan, steps, streamline } from './pan';

describe('Pan and the Encke wakes', () => {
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
