import { describe, expect, it } from 'vitest';
import { linkedBodyId, linkedStudy } from './arLink';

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

it('opens only explicitly linked studies at matching destinations', () => {
  expect(linkedStudy('/planets/saturn/moons/enceladus?plumes=1&view=pass')).toBe('enceladus');
  expect(linkedStudy('/planets/neptune?encounter=1')).toBe('neptune');
  expect(linkedStudy('/planets/uranus?encounter=1')).toBeUndefined();
  expect(linkedStudy('/planets/uranus?seasons=1')).toBe('uranus');
  expect(linkedStudy('/planets/earth?seasons=1')).toBe('earth-year');
  expect(linkedStudy('/planets/saturn?seasons=1')).toBe('saturn-year');
  expect(linkedStudy('/planets/mars?seasons=1')).toBeUndefined();
  expect(linkedStudy('/planets/earth?seasons=1&seasons=1')).toBeUndefined();
  expect(linkedStudy('/planets/earth?seasons=1&pale=1')).toBe('pale');
  expect(linkedStudy('/planets/saturn?seasons=1&rings=1')).toBe('rings');
  expect(linkedStudy('/planets/uranus?seasons=0')).toBeUndefined();
  expect(linkedStudy('/planets/jupiter?inside=1')).toBe('jupiter');
  expect(linkedStudy('/planets/saturn/moons/enceladus')).toBeUndefined();
  expect(linkedStudy('/planets/jupiter?plumes=1')).toBeUndefined();
  expect(linkedStudy('/planets/saturn/moons/enceladus?plumes=0')).toBeUndefined();
});
