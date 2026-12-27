import { pullBack, travel, type Place } from './model';
import { expect, it } from 'vitest';
import { Vector3 } from 'three';
import { castsOn, transitReading, transitRequest, transitButton, fullTransit, transitStopRequest, diskContact, shadowCenter, shadowReport } from './ioTransit';
import { guideRequest } from '../../voice/guideRequests';

it('distinguishes a transit from a far-side occultation at the same bearing', () => {
  const parent = new Vector3(0, 0, -10);
  const contact = (x: number, z = -5) => diskContact(new Vector3(x, 0, z), parent, 0.25, 2);
  expect(contact(0)).toContain('fully projected');
  expect(contact(0, -15)).toContain('behind');
  expect(contact(1)).toContain('limb');
  expect(contact(-1)).toContain('limb');
  expect(contact(2)).toContain('separate');
});

it('only stages an illustrative transit on explicit request', () => {
  expect(guideRequest('Show me Io crossing Jupiter from Europa.', false)).toBe('io-transit');
  expect(guideRequest('Replay the Io transit', true)).toBe('io-transit');
  expect(guideRequest('When is the next Io transit?', true)).toBeUndefined();
  expect(guideRequest('Show me the Io transit tonight', true)).toBeUndefined();
  expect(guideRequest('Do not replay the Io transit', true)).toBeUndefined();
});

it('only replays to full contact for deliberate transit requests', () => {
  expect(transitStopRequest('Stella, pause at full transit.')).toBe(true);
  expect(transitStopRequest('Can we stop when Io is fully in front of Jupiter?')).toBe(true);
  expect(transitStopRequest("Don't pause at full transit")).toBe(false);
  expect(transitStopRequest('When is Io fully in front of Jupiter?')).toBe(false);
  expect(transitStopRequest('Pause')).toBe(false);
});

it('keeps a single passage across the pullback and local changes of focus', () => {
  const surface: Place = {
    planet: 'jupiter',
    moon: 'europa',
    level: 'surface',
    feature: 'io-transit',
    ioPass: 4,
  };
  const overview = pullBack(surface);
  expect(overview).toEqual({ ...surface, level: 'orbit' });
  const io = travel(overview, { kind: 'moon', id: 'io', name: 'Io' });
  expect(io).toEqual({ level: 'orbit', moon: 'io', planet: 'jupiter', ioPass: 4 });
  expect(pullBack(io).ioPass).toBe(4);
  expect(pullBack(pullBack(io)).ioPass).toBeUndefined();
  expect(travel(io, { kind: 'moon', id: 'titan', name: 'Titan' }).ioPass).toBeUndefined();
});

it('limits changes of transit viewpoint to a live passage', () => {
  expect(guideRequest('Can we see this from above?', true, 'jupiter', true)).toBe('transit-above');
  expect(guideRequest('Back to the ice', true, undefined, true)).toBe('transit-ice');
  expect(guideRequest('Show this from above', true)).toBeUndefined();
  expect(guideRequest('Never take us back to Europa', true, undefined, true)).toBeUndefined();
});

it('traces the shadow from the Sun independently of the observer', () => {
  const center = new Vector3(7, -3, 2);
  const sun = new Vector3(0, 0, 1);
  const hit = new Vector3();
  const trace = (x: number, z: number) => shadowCenter(new Vector3(x, 0, z).add(center), center, sun, 5, hit);
  expect(trace(3, 10)).toBe(true);
  expect(hit.toArray()).toEqual([10, -3, 6]);
  expect(shadowReport(hit, center, new Vector3(7, -3, 20))).toContain('observer-facing');
  expect(shadowReport(hit, center, new Vector3(7, -3, -20))).toContain('far hemisphere');
  expect(trace(5, 10)).toBe(false);
  expect(trace(6, 10)).toBe(false);
  expect(trace(0, -10)).toBe(false);
  expect(shadowReport(null, center, center)).toContain('misses');
});

it('separates a solar eclipse on Europa from the transit and Tycho replay', () => {
  expect(guideRequest('Show me Io covering the Sun from Europa', false)).toBe('europa-eclipse');
  expect(guideRequest('Watch a solar eclipse on Europa', false)).toBe('europa-eclipse');
  expect(guideRequest('Replay the Europa eclipse', true)).toBe('europa-eclipse');
  expect(guideRequest('Show me the eclipse from above', true, 'jupiter', true)).toBe('transit-above');
  expect(guideRequest('Back to the ice', true, undefined, true)).toBe('transit-ice');
  expect(guideRequest('Show me the eclipse from Tycho', true)).toBe('eclipse');
  expect(guideRequest('When is the next eclipse on Europa?', true)).toBeUndefined();
  expect(guideRequest('Do not replay the Europa eclipse', true)).toBeUndefined();
});

it('offers the second stop only after a hold and respects questions and negations', () => {
  expect(transitButton(true, fullTransit).target).toBe('pair');
  expect(transitButton(false, fullTransit).target).toBe('full');
  expect(transitRequest('Stella, can we see both shadows?')).toBe('pair');
  expect(transitRequest('Pause when both shadows are visible')).toBe('pair');
  expect(transitRequest('Why are there two shadows?')).toBe('shadows');
  expect(transitRequest('Do not show me both shadows')).toBeUndefined();
  expect(transitRequest('Show me both shadows tonight')).toBeUndefined();
});

it('requires the two center hits facing Europa and Io clear of the limb', () => {
  const sun = new Vector3(0,0,1), center = new Vector3();
  const observer = new Vector3(0,0,4);
  const hit = new Vector3(0.6,0,0.8);
  const separate = diskContact(new Vector3(2,0,-2), new Vector3(0,0,-4), 0.1, 1);
  const newHit = new Vector3();
  const read = (io: Vector3 | null, europa: Vector3, contact = separate) =>
    transitReading(contact,io,shadowCenter(europa,center,sun,1,newHit) ? newHit : null,center,observer);
  expect(read(hit,observer).stop).toBe('pair');
  expect(read(hit,observer,fullTransit).stop).toBe('full');
  expect(read(null,observer).stop).toBeUndefined();
  expect(read(hit,new Vector3(2,0,5)).stop).toBeUndefined();
  expect(read(hit.clone().negate(),observer).stop).toBeUndefined();
});

it('only picks the dark side of the half-light boundary, behind the moon', () => {
  const sun = new Vector3(1, 0, 0);
  const moon = new Vector3(11, 5, 2);
  expect(castsOn(new Vector3(7, 5.09, 2), moon, sun, .1)).toBe(true);
  expect(castsOn(new Vector3(7, 5.11, 2), moon, sun, .1)).toBe(false);
  expect(castsOn(new Vector3(12, 5, 2), moon, sun, .1)).toBe(false);
  expect(transitRequest('Trace both shadows')).toBe('model');
  expect(transitRequest('Do not trace both shadows')).toBeUndefined();
});
