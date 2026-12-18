import { describe, expect, it } from 'vitest';
import { linkedBodyId } from './arLink';

describe('linkedBodyId', () => {
  it('finds the Sun, planets and moons from the main site’s addresses', () => {
    expect(linkedBodyId('/sun')).toBe('sun');
    expect(linkedBodyId('/planets/mars')).toBe('mars');
    expect(linkedBodyId('/Planets/Saturn/')).toBe('saturn');
    expect(linkedBodyId('/planets/saturn/moons/titan')).toBe('titan');
    expect(linkedBodyId('/planets/jupiter?utm=x')).toBe('jupiter');
  });

  it('gives nothing for the home page and for pages the room view cannot show', () => {
    expect(linkedBodyId(null)).toBeNull();
    expect(linkedBodyId('/')).toBeNull();
    expect(linkedBodyId('/ar')).toBeNull();
    expect(linkedBodyId('/rubin')).toBeNull();
    expect(linkedBodyId('/missions/artemis-2')).toBeNull();
    expect(linkedBodyId('/planets/nowhere')).toBeNull();
    expect(linkedBodyId('/planets/sun')).toBeNull();
    expect(linkedBodyId('/planets/saturn/moons/nowhere')).toBeNull();
  });
});
