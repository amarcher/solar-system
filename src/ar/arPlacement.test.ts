import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import {
  anchorInFront, blendViews, createGrab, createView, dragView, focusScale, measureGrab, originForView, roomPosition, roomReveal, scenePosition, shortTurn,
  FOCUS_RADIUS_METERS, SAFE_SPOT, SCALE_LIMITS, UNITS_PER_METER, type View,
} from './arPlacement';

describe('anchorInFront', () => {
  const placement = { distance: 1.5, drop: 0.5 };

  it('is straight ahead of the viewer and below eye level', () => {
    const anchor = anchorInFront(new Vector3(0.2, 1.6, -0.3), new Vector3(0, 0, -1), placement);
    expect(anchor.x).toBeCloseTo(0.2);
    expect(anchor.y).toBeCloseTo(1.1);
    expect(anchor.z).toBeCloseTo(-1.8);
  });

  it('follows the direction the viewer is facing', () => {
    const anchor = anchorInFront(new Vector3(0, 1.2, 0), new Vector3(1, 0, 0), placement);
    expect(anchor.x).toBeCloseTo(1.5);
    expect(anchor.z).toBeCloseTo(0);
  });

  it('ignores head pitch, so looking down does not pull it closer', () => {
    const anchor = anchorInFront(new Vector3(0, 1.6, 0), new Vector3(0, -0.8, -0.6), placement);
    expect(anchor.z).toBeCloseTo(-1.5);
    expect(anchor.y).toBeCloseTo(1.1);
  });

  it('still works when the viewer looks straight down', () => {
    const anchor = anchorInFront(new Vector3(0, 1.6, 0), new Vector3(0, -1, 0), placement);
    expect(anchor.z).toBeCloseTo(-1.5);
  });
});

describe('views', () => {
  const room: View = { scale: UNITS_PER_METER, focus: new Vector3(), anchor: new Vector3(0, 1.1, -1.4), yaw: 0 };
  const earth = new Vector3(10, 0, 0);
  const atEarth: View = { scale: focusScale(0.32), focus: earth, anchor: new Vector3(0, 1.45, -1.6), yaw: 0 };

  it('shows the focus at the anchor', () => {
    const origin = originForView(room);
    // The Sun, at the scene origin, lands on the anchor: origin + scale * anchor = Sun.
    expect(origin.clone().addScaledVector(room.anchor, room.scale).length()).toBeCloseTo(0);
    expect(roomPosition(room, new Vector3()).distanceTo(room.anchor)).toBeCloseTo(0);
  });

  it('makes a focused body the same size whatever its scene radius', () => {
    expect(0.32 / focusScale(0.32)).toBeCloseTo(FOCUS_RADIUS_METERS);
    expect(2 / focusScale(2)).toBeCloseTo(FOCUS_RADIUS_METERS);
  });

  it('starts and ends a flight exactly on the two views', () => {
    const start = blendViews(room, atEarth, 0, createView());
    expect(start.scale).toBeCloseTo(room.scale);
    expect(start.focus.distanceTo(room.focus)).toBeCloseTo(0);
    const end = blendViews(room, atEarth, 1, createView());
    expect(end.scale).toBeCloseTo(atEarth.scale);
    expect(end.focus.distanceTo(earth)).toBeCloseTo(0);
    expect(end.anchor.distanceTo(atEarth.anchor)).toBeCloseTo(0);
  });

  it('brings the destination steadily closer, flying in and flying back out', () => {
    const view = createView();
    for (const [from, to, target] of [[room, atEarth, earth], [atEarth, room, new Vector3()]] as const) {
      let previous = Infinity;
      for (let step = 0; step <= 20; step++) {
        blendViews(from, to, step / 20, view);
        const distance = roomPosition(view, target).distanceTo(view.anchor);
        expect(distance).toBeLessThanOrEqual(previous + 1e-9);
        previous = distance;
      }
      expect(previous).toBeCloseTo(0);
    }
  });

  it('flies between two bodies of the same size without changing scale', () => {
    const atTwin: View = { scale: atEarth.scale, focus: new Vector3(-7, 0, 3), anchor: atEarth.anchor, yaw: 0 };
    const half = blendViews(atEarth, atTwin, 0.5, createView());
    expect(half.scale).toBeCloseTo(atEarth.scale);
    expect(half.focus.x).toBeCloseTo(1.5);
  });
});

describe('dragging the scene by hand', () => {
  const start: View = { scale: UNITS_PER_METER, focus: new Vector3(3, 0, -2), anchor: new Vector3(0, 1.1, -1.4), yaw: 0.4 };
  const grab = (first: Vector3, second: Vector3 | null = null) => measureGrab(first, second, createGrab());
  /** The scene point under a room point must still be under wherever that room point was carried to. */
  const held = (view: View, roomPoint: Vector3) => scenePosition(view, roomPoint);

  it('turns the scene about the anchor and back again', () => {
    const scenePoint = new Vector3(12, 1, -5);
    const inRoom = roomPosition(start, scenePoint);
    expect(scenePosition(start, inRoom).distanceTo(scenePoint)).toBeCloseTo(0);
    // The viewer's origin agrees: origin + scale * turned room point = scene point.
    const origin = originForView(start);
    const viaOrigin = inRoom.clone().applyAxisAngle(new Vector3(0, 1, 0), -start.yaw).multiplyScalar(start.scale).add(origin);
    expect(viaOrigin.distanceTo(scenePoint)).toBeCloseTo(0);
  });

  it('slides the scene with one hand, without resizing or turning it', () => {
    const from = new Vector3(0.2, 1.2, -0.5);
    const to = new Vector3(0.5, 1.0, -0.4);
    const view = dragView(start, grab(from), grab(to), createView());
    expect(view.scale).toBeCloseTo(start.scale);
    expect(view.yaw).toBeCloseTo(start.yaw);
    expect(view.anchor.distanceTo(start.anchor.clone().add(to).sub(from))).toBeCloseTo(0);
    expect(held(view, to).distanceTo(held(start, from))).toBeCloseTo(0);
  });

  it('keeps hold of the same two points of the scene when two hands stretch and twist it', () => {
    const left = new Vector3(-0.2, 1.2, -0.5);
    const right = new Vector3(0.2, 1.2, -0.5);
    const newLeft = new Vector3(-0.3, 1.3, -0.3);
    const newRight = new Vector3(0.4, 1.3, -0.7);
    const view = dragView(start, grab(left, right), grab(newLeft, newRight), createView());
    // Hands further apart: the scene is bigger, so fewer scene units fit in a metre.
    expect(view.scale).toBeCloseTo(start.scale * 0.4 / newLeft.distanceTo(newRight));
    expect(held(view, newLeft).distanceTo(held(start, left))).toBeCloseTo(0);
    expect(held(view, newRight).distanceTo(held(start, right))).toBeCloseTo(0);
  });

  it('stops growing and shrinking at the limits', () => {
    const near = grab(new Vector3(-0.01, 1, 0), new Vector3(0.01, 1, 0));
    const wide = grab(new Vector3(-0.6, 1, 0), new Vector3(0.6, 1, 0));
    const hands = (metres: number) => grab(new Vector3(-metres / 2, 1, 0), new Vector3(metres / 2, 1, 0));
    expect(dragView({ ...start, scale: 0.02 }, hands(0.1), hands(1.5), createView()).scale).toBeCloseTo(SCALE_LIMITS[0]);
    expect(dragView({ ...start, scale: 150 }, hands(1.5), hands(0.1), createView()).scale).toBeCloseTo(SCALE_LIMITS[1]);
    // Hands almost touching give no reliable stretch: treat it as a slide.
    expect(dragView(start, near, wide, createView()).scale).toBeCloseTo(start.scale);
  });

  it('unwinds a turned view the short way', () => {
    expect(shortTurn(Math.PI * 2 + 0.3)).toBeCloseTo(0.3);
    expect(shortTurn(-Math.PI * 2 - 0.3)).toBeCloseTo(-0.3);
  });
});

describe('roomReveal', () => {
  it('hides the room while the viewer stays on their spot', () => {
    expect(roomReveal(0)).toBe(0);
    expect(roomReveal(SAFE_SPOT.radius)).toBe(0);
  });

  it('brings the whole room back within a step of leaving it', () => {
    expect(roomReveal(SAFE_SPOT.radius + SAFE_SPOT.edge)).toBe(1);
    expect(roomReveal(5)).toBe(1);
    expect(SAFE_SPOT.radius + SAFE_SPOT.edge).toBeLessThan(0.8);
  });

  it('fades steadily in between', () => {
    let previous = 0;
    for (let step = 0; step <= 10; step++) {
      const reveal = roomReveal(SAFE_SPOT.radius + SAFE_SPOT.edge * step / 10);
      expect(reveal).toBeGreaterThanOrEqual(previous);
      previous = reveal;
    }
  });
});
