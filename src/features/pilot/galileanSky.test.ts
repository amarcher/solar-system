import { expect, it, vi } from 'vitest';
import { skyTurns } from '../../voice/sightline';
import { Group, Mesh, PlaneGeometry, Quaternion, Scene, Vector3 } from 'three';
import { guideRequest } from '../../voice/guideRequests';
import { GalileanSky, markedSkyQuestion } from './galileanSky';

const origin = new Vector3(20, 2, -4);
const up = new Vector3(0, 1, 0);
const relative = (x: number, y: number, z: number) => origin.clone().add(new Vector3(x, y, z));

it('separates a transit from an occultation and respects the local horizon', () => {
  const sky = new GalileanSky('europa');
  sky.frame(origin, up, new Quaternion(), relative(0, 3, -10), 2);
  sky.record('io', relative(-0.6, 1.5, -5), 0.3);
  sky.record('ganymede', relative(0, 6, -20), 0.5);
  sky.record('callisto', relative(-5, -0.2, 0), 0.4);
  expect(sky.answer('Is Io visible?')).toContain('in front of Jupiter');
  expect(sky.answer('Where’s Ganymede?')).toContain('hidden behind Jupiter');
  expect(sky.blocked('ganymede')).toContain('Staying here');
  expect(sky.blocked('callisto')).toBeUndefined();
  expect(sky.answer('Where is Callisto?')).toContain('crossing the horizon, 90° to your left');
  expect(sky.answer('Which moons are above the horizon?')).toContain('Io and Callisto');
  sky.record('ganymede', relative(4, 6, -20), 0.5);
  expect(sky.answer('Where is Ganymede?')).toContain('partly behind Jupiter');
  sky.record('callisto', relative(0, -4, 1), 0.4);
  expect(sky.blocked('callisto')).toContain('below the horizon');
  sky.frame(origin, up, new Quaternion(), relative(0, 3, -10), 2);
  expect(sky.blocked('io')).toContain('Wait');
});

it('uses the local vertical and current view instead of world north', () => {
  const sky = new GalileanSky('europa');
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.PI / 2);
  sky.frame(origin, up.clone().applyQuaternion(rotation), rotation, relative(0, 0, -12), 2);
  sky.record('io', relative(-4, 4, 0), 0.2);
  expect(sky.answer('Stella, where is Io right now?')).toContain('45° above the horizon, 90° to your right');
  expect(sky.answer('Look at Io')).toBeUndefined();
  expect(sky.answer('Is Io volcanic?')).toBeUndefined();
});

it('only turns on explicit local commands', () => {
  expect(guideRequest('Can we look at Io?', true, 'jupiter')).toBe('look-io');
  expect(guideRequest('Face Callisto', true, 'jupiter')).toBe('look-callisto');
  expect(guideRequest('Turn toward Ganymede', true, 'jupiter')).toBe('look-ganymede');
  for (const q of ['Where is Io?', 'Do not look at Io', 'Look at Io then fly', 'Land on Io'])
    expect(guideRequest(q, true, 'jupiter')).not.toBe('look-io');
  expect(guideRequest('Look at Io', true, 'earth')).toBeUndefined();
});

it('reads from the actual host and checks a foreground moon even away from Jupiter', () => {
  const sky = new GalileanSky('io');
  sky.frame(origin, up, new Quaternion(), relative(0, 3, -12), 2);
  sky.record('callisto', relative(4, 2, 0), 0.8);
  sky.record('europa', relative(8, 4, 0), 0.4);
  sky.record('ganymede', relative(-4, 3, -1), 0.5);
  expect(sky.answer('Where is Europa?')).toContain('hidden behind Callisto');
  expect(sky.blocked('europa')).toContain('Staying here');
  expect(sky.answer('Where is Io?')).toBe('You are on Io.');
  expect(sky.answer('Which moons are up?')).toContain('Ganymede and Callisto');
  expect(guideRequest('Look at Europa', true, 'jupiter')).toBe('look-europa');
  expect(guideRequest('Look back at Jupiter', true, 'jupiter')).toBe('look-parent');
  expect(guideRequest('Look back at Earth', true, 'earth')).toBe('look-parent');
});

it('uses the pitched center ray and picks the near moon over the planet during a transit', () => {
  const sky = new GalileanSky('europa');
  const aim = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 4);
  sky.frame(origin, up, aim, relative(0, 10, -10), 2);
  sky.record('io', relative(0, 5, -5), 0.3);
  sky.record('callisto', relative(0, 20, -20), 0.6);
  expect(sky.answer('What am I looking at?')).toContain('Io was in your line of sight');
  expect(sky.answer('Which moon is that?')).toContain('in front of Jupiter');
  sky.record('io', relative(2, 5, -5), 0.3);
  expect(sky.answer('What’s straight ahead?')).toContain('Jupiter was in your line of sight');
  expect(sky.answer('What am I looking at?', true)).toBeUndefined();
  expect(sky.answer('Which moon is the largest?')).toBeUndefined();
});

it('distinguishes a near miss, empty sky and looking into the ground', () => {
  const sky = new GalileanSky('io');
  const ask = () => sky.answer('What are we looking at right now?');
  sky.frame(origin, up, new Quaternion(), relative(0, 3, -10), 1);
  sky.record('europa', relative(0.5, 0, -10), 0.2);
  expect(ask()).toContain('nearest edge was Europa');
  sky.record('europa', relative(0, 0, 10), 1);
  expect(ask()).toContain('between the disks');
  sky.frame(origin, up, new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -0.2), relative(0,-2,-10), 2);
  expect(ask()).toContain('below the local horizon');
});

it('finds the exposed side of Jupiter or stays put when a ridge hides the entire disk', () => {
  const sky = new GalileanSky('europa');
  const scene = new Scene();
  const terrain = new Group();
  terrain.name = 'surface-tiles-europa';
  scene.add(terrain);
  const wall = new Mesh(new PlaneGeometry(2, 4));
  terrain.add(wall);
  wall.position.copy(relative(0.6, 0, -5));
  scene.updateMatrixWorld();
  sky.frame(origin, up, new Quaternion(), relative(0, 0.4, -10), 2, scene);
  const opening = sky.jupiterWindow();
  expect(opening?.bearing).toBeGreaterThan(0);
  expect(opening?.altitude).toBeGreaterThan(0);
  expect(sky.answer('Where is Jupiter?')).toContain('left of its center');
  wall.scale.x = 3;
  scene.updateMatrixWorld();
  expect(sky.jupiterWindow()).toBeNull();
  expect(sky.answer('Where is Jupiter?')).toContain('could not find a clear view');
  wall.visible = false;
  expect(sky.jupiterWindow()).toBeUndefined();
});


it('previews a different site and heading without moving the live observer', () => {
  const sky = new GalileanSky('europa');
  const scene = new Scene();
  const terrain = new Group();
  terrain.name = 'surface-tiles-europa';
  const wall = new Mesh(new PlaneGeometry(4, 4));
  terrain.add(wall);
  scene.add(terrain);
  wall.position.copy(relative(0, 0, -5));
  scene.updateMatrixWorld();
  sky.frame(origin, up, new Quaternion(), relative(0, .4, -10), 2, scene);
  const ask = 'Where is Jupiter?';
  const here = sky.answer(ask);
  expect(here).toContain('could not find a clear view');
  expect(sky.atWaypoint(origin, up, new Quaternion(),ask)).toContain('no clear sightline');
  const there = sky.atWaypoint(relative(6,0,0),up,new Quaternion(),ask);
  expect(there).toContain('31° to your left');
  expect(there).toContain('center cleared');
  expect(sky.answer(ask)).toEqual(here);
});

it('only previews explicit questions about a marker', () => {
  expect(markedSkyQuestion('Will Jupiter be above the horizon from that spot?')).toBe('Where is jupiter?');
  expect(markedSkyQuestion('Could we see Io from the marked spot?')).toBe('Where is io?');
  expect(markedSkyQuestion('Which moons are visible from there?')).toBe('Which moons are above the horizon?');
  expect(markedSkyQuestion('Where is Jupiter?')).toBeUndefined();
  expect(markedSkyQuestion('Fly there')).toBeUndefined();
});

it('attributes a moving eclipse to the foreground body and distinguishes nighttime', () => {
  const sky = new GalileanSky('europa');
  const sun = new Vector3(0, 1, -1).normalize();
  const ask = () => sky.answer('What’s blocking the Sun?');
  sky.frame(origin, up, new Quaternion(), relative(2, 0, -5), 1, undefined, sun);
  sky.record('io', relative(0, 3, -3), .4);
  expect(ask()).toContain('Io blocked the Sun');
  sky.record('io', relative(.4, 3, -3), .4);
  expect(ask()).toContain('Io partly blocked');
  sky.record('io', relative(0, -3, 3), .4);
  expect(ask()).toContain('clear of Jupiter');
  sky.frame(origin, up, new Quaternion(), relative(0, 5, -5), 1, undefined, sun);
  expect(sky.answer('Why did it get dark?')).toContain('Jupiter blocked');
  sky.frame(origin, up, new Quaternion(), relative(0, 5, -5), 1, undefined, sun.negate());
  expect(ask()).toContain('below the local horizon');
});

it('follows the identified disk once even after it moves, but uses live aim for direct requests', () => {
  const sky = new GalileanSky('europa');
  const aim = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 4);
  sky.frame(origin, up, aim, relative(0, 10, -10), 2);
  sky.record('io', relative(0, 5, -5), 0.3);
  const next = skyTurns(), scope = {};
  const focus = vi.fn(() => true);
  const say = (question: string) => sky.guide(question, next(), scope, focus);
  expect(say('What am I looking at?')).toContain('Io was');
  expect(focus).not.toHaveBeenCalled();
  sky.record('io', relative(2, 5, -5), 0.3);
  expect(say('Stella, take me there!')).toContain('Io from orbit');
  expect(say('Take me there')).toContain('Which world');
  expect(say('Focus on that moon')).toContain('Center a moon');
  expect(say('Focus on that planet')).toContain('Jupiter from orbit');
  expect(focus.mock.calls).toEqual([['io'], ['jupiter']]);
});

it('drops a stale answer, a near miss or a reference from another site', () => {
  const sky = new GalileanSky('io');
  const next = skyTurns(), scope = {};
  const focus = vi.fn(() => true);
  const say = (question: string, site = scope) => sky.guide(question, next(), site, focus);
  sky.frame(origin, up, new Quaternion(), relative(0, 3, -10), 1);
  sky.record('europa', relative(0.5, 0, -10), 0.2);
  expect(say('What am I looking at?')).toContain('nearest edge');
  say('Go there');
  sky.record('europa', relative(0, 0, -10), 0.2);
  expect(say('What am I looking at?')).toContain('Europa was');
  say('Take me there', {});
  say('What am I looking at?');
  say('Do not take me there');
  say('Go there');
  const now = vi.spyOn(performance, 'now');
  try {
    now.mockReturnValue(0);
    say('What am I looking at?');
    now.mockReturnValue(30000);
    say('Go there');
  } finally {
    now.mockRestore();
  }
  expect(focus).not.toHaveBeenCalled();
});
