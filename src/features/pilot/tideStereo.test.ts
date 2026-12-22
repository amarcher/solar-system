import { describe, expect, it } from 'vitest';
import { Group, PerspectiveCamera } from 'three';
import { TideStereo } from './tideStereo';

describe('tidal music', () => {
  it('follows the projected moon and lets the visible portrait take over temporarily', () => {
    const sound = new TideStereo();
    const camera = new PerspectiveCamera(90, 1);
    const orbit = new Group();
    const portrait = new Group();
    const pan = () => sound.pan('io', camera, 1000);
    expect(pan()).toBe(0);
    orbit.position.set(-1, 0, -2);
    const leave = sound.bind('orbit', 'io', orbit);
    expect(pan()).toBeCloseTo(-0.44);
    const close = sound.bind('portrait', 'io', portrait);
    expect(pan()).toBe(0);
    portrait.position.x = 250;
    expect(pan()).toBeCloseTo(0.44);
    close();
    expect(pan()).toBeCloseTo(-0.44);
    orbit.position.x = 50;
    expect(pan()).toBeCloseTo(0.88);
    leave();
    expect(pan()).toBe(0);
  });

  it('uses both eyes after walking and turning, without attenuating distant moons', () => {
    const sound = new TideStereo();
    const eyes = [new PerspectiveCamera(), new PerspectiveCamera()];
    const head = new Group();
    head.position.set(3, 1, 2);
    head.add(...eyes);
    eyes[0].position.x = -0.032;
    eyes[1].position.x = 0.032;
    const moon = new Group();
    moon.position.set(3, 1, 0);
    sound.bind('orbit', 'europa', moon);
    const pan = () => {
      head.updateMatrixWorld();
      return sound.pan('europa', eyes[0], 800, eyes);
    };
    expect(pan()).toBeCloseTo(0);
    head.rotation.y = Math.PI / 2;
    expect(pan()).toBeCloseTo(0.88);
    moon.position.z = -100;
    expect(pan()).toBeCloseTo(0.88);
    head.rotation.y = -Math.PI / 2;
    expect(pan()).toBeCloseTo(-0.88);
  });
});
