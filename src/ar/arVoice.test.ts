import { describe, expect, it } from 'vitest';
import { arSceneContext, bodyName, findBodyId, findMoonId } from './arVoice';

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
