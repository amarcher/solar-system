import { describe, expect, it } from 'vitest';
import { moonVisitRequest, arSceneContext, bodyName, findBodyId, findMoonId } from './arVoice';

describe('findBodyId', () => {
  it('matches planets and the Sun however they are said', () => {
    expect(findBodyId('Saturn')).toBe('saturn');
    expect(findBodyId(' the sun ')).toBe('sun');
    expect(findBodyId('EARTH')).toBe('earth');
  });

  it('gives nothing for moons, blanks and unknown names', () => {
    expect(findBodyId('Titan')).toBeNull();
    expect(findBodyId('')).toBeNull();
    expect(findBodyId(undefined)).toBeNull();
  });
});

describe('arSceneContext', () => {
  it('describes the room view', () => {
    expect(arSceneContext(null)).toContain('room view');
  });

  it('names the body being visited and gives its facts', () => {
    const context = arSceneContext('mars');
    expect(context).toContain('flew to Mars');
    expect(context).toContain('1. ');
    expect(arSceneContext('sun')).toContain('flew to the Sun');
  });

  it('lists a planet\'s moons and describes a moon being visited', () => {
    expect(arSceneContext('saturn')).toContain('Titan');
    const context = arSceneContext('titan');
    expect(context).toContain('flew to Titan, a moon of Saturn');
    expect(context).toContain('1. ');
  });
});

describe('findMoonId', () => {
  it('matches moons however they are said, and nothing else', () => {
    expect(findMoonId('Titan')).toBe('titan');
    expect(findMoonId('the Moon')).toBe('moon');
    expect(findMoonId('Saturn')).toBeNull();
    expect(findMoonId('')).toBeNull();
    expect(bodyName('europa')).toBe('Europa');
  });
});

it('keeps the headset guide aware that VR has no passthrough',()=>{
 expect(arSceneContext('jupiter',true)).toContain('[VR]');
 expect(arSceneContext('jupiter',true)).not.toContain('Go to space');
});

it('describes the visible resonance family and the chosen comparison in both headset modes', () => {
  for (const vr of [false, true]) {
    const names = (mode: 'all' | 'circular') => arSceneContext('jupiter', vr, mode)
      .split('\n').find(line => line.startsWith('Moons they can see'));
    expect(arSceneContext('jupiter', vr, 'circular')).toContain('bright arcs');
    expect(arSceneContext('jupiter', vr, 'all')).not.toContain('bright arcs');
    expect(arSceneContext('io', vr, 'eccentric')).not.toContain('bright arcs');
    expect(names('all')).toContain('Callisto');
    expect(names('circular')).toContain('Io, Europa, Ganymede.');
    expect(names('circular')).not.toContain('Callisto');
    expect(arSceneContext('io', vr, 'circular')).toContain('The bulge remains steady');
    expect(arSceneContext('europa', vr, 'eccentric')).toContain('flexing');
    expect(arSceneContext('saturn', vr, 'circular')).not.toContain('Circular comparison.');
  }
});

it.each([false, true])('describes the ice observer separately from the headset viewer (VR=%s)', (vr) => {
  const phase = 'Paused. Io is fully projected against Jupiter.';
  const context = arSceneContext('jupiter', vr, 'all', '', phase);
  expect(context).toContain('From the ice on Europa: ' + phase);
  expect(context).toContain('from outside');
  expect(context).toContain('No date prediction');
  expect(context).not.toContain('[4:2:1 illustration]');
  expect(arSceneContext('io', vr, 'all', '', phase)).not.toContain(phase);
});

it.each([false, true])('keeps the Titan headset description in step with the displayed wavelength (VR=%s)', vr => {
  expect(arSceneContext('titan', vr)).toContain('Illustrated visible haze');
  const infrared = arSceneContext('titan', vr, 'all', '', '', undefined, false, undefined, undefined, 'ground', true);
  expect(infrared).toContain('938 nm');
  expect(infrared).toContain('bring the haze back');
  expect(infrared).not.toContain('Illustrated visible haze');
  expect(arSceneContext('saturn', vr)).not.toContain('Cassini infrared selected');
});

it('only takes explicit surface requests into a headset hover', () => {
  expect(moonVisitRequest('Stella, can we fly over Europa?')).toBe('europa');
  expect(moonVisitRequest('Land on Io')).toBe('io-plains');
  expect(moonVisitRequest('Visit the surface of Ganymede')).toBe('ganymede-grooves');
  expect(moonVisitRequest('Fly us across Callisto')).toBe('callisto-basin');
  for (const phrase of ['Io', 'What if we land on Io?', 'Do not land on Io', 'Land on Io then Europa'])
    expect(moonVisitRequest(phrase)).toBeUndefined();
});

it.each([false, true])('distinguishes an illustrated Io tide from the Juno overlay (VR=%s)', vr => {
  const flex = arSceneContext('io', vr, 'eccentric', '', '', undefined, false, undefined, undefined, 'ground', false, true);
  expect(flex).toContain('dashed outline marks a sphere');
  expect(flex).not.toContain('select individual lights');
  const heat = arSceneContext('io', vr, 'eccentric');
  expect(heat).toContain('266 hot spots mapped');
  expect(heat).toContain('watch Io flex');
});
