import { expect, it } from 'vitest';
import { gradientArc, insetDistance, insetMoons, insetRadius, mapRequest } from './orbitInset';
import { beats, displayEccentricity } from './resonance';

it('keeps each dot on its displaced ellipse as the eccentricity changes',()=>{
  for(const id of insetMoons) for(const fraction of [0,.33,1]) {
    const e=displayEccentricity(id)*fraction;
    const a=insetRadius[id], b=a*Math.sqrt(1-e*e);
    const cx=-a*e*Math.cos(beats[id].peri);
    for(let i=0;i<48;i++){
      const angle=i*Math.PI/24;
      const d=insetDistance(id,angle,e);
      expect(((d*Math.cos(angle)-cx)/a)**2+(d*Math.sin(angle)/b)**2).toBeCloseTo(1,9);
    }
  }
});

it('only acts on a request for the small orbit map',()=>{
  expect(mapRequest('Stella, could you please hide the orbital map?')).toBe('hide');
  expect(mapRequest('Bring back the orbit map')).toBe('bring back');
  expect(mapRequest('Explain this tide map')).toBe('explain');
  for (const q of ['Hide controls','Show the Hubble map','Do not hide the orbit map','Show the orbit map of Mars'])
    expect(mapRequest(q)).toBeUndefined();
});

it.each([
  ['io', 'europa', 1.86],
  ['ganymede', 'io', 1.66],
  ['ganymede', 'europa', 3.09],
] as const)('gives the longer arc to the receiver of the stronger gradient from %s', (heavy, light, ratio) => {
  const longer = gradientArc(light, heavy);
  expect(longer / gradientArc(heavy, light)).toBeCloseTo(ratio, 2);
  expect(longer * 180 / Math.PI).toBeCloseTo(220);
});
