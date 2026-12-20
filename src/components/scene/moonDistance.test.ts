import { expect, it } from 'vitest';
import { DiameterDisplay, moonRuler, readDiameterLink } from '../../voice/diameterPair';
import { createOrbitGuide } from '../../voice/orbitGuide';
import { DistanceFrame } from './moonDistance';

const make = (ids:string) => readDiameterLink('/?diameters='+ids+'&spacing=orbit')!;
it('keeps both bodies and orbital separation on a common scale in either order',()=>{
  for(const ids of ['earth,moon','moon,earth','jupiter,europa','titan,saturn']){
    const pair=make(ids);
    const f=new DistanceFrame(pair);
    const r=moonRuler(pair)!;
    f.update(true,true,.016,390,820);
    const [a,b]=f.items;
    expect((b.x-a.x)/(2*a.radius)).toBeCloseTo(r.km/pair.a.diameter,8);
    expect(a.radius/b.radius).toBeCloseTo(pair.a.diameter/pair.b.diameter);
    expect(f.direction).toBe(0);
    expect(f.angle).toBeCloseTo(-Math.PI/2);
    expect(f.scale*f.span).toBeLessThan(820);
  }
});

it('reverses smoothly and times each light crossing in real seconds',()=>{
  for(const ids of ['earth,moon','moon,earth']){
    const f=new DistanceFrame(make(ids));
    const frame=(far:boolean)=>f.update(far,false,1/90,1200,780);
    for(let i=0;i<100;i++)frame(true);
    const d=f.distance;
    frame(false);
    expect(f.distance).toBeLessThan(d);
    frame(true);
    expect(f.distance).toBeCloseTo(d);
    while(f.progress<1)frame(true);
    expect(f.pulse).toBe(ids.startsWith('earth')?0:1);
    for(let i=0;i<58;i++) frame(true);
    expect(f.pulse).toBeCloseTo(.5,2);
    for(let i=0;i<58;i++) frame(true);
    expect(f.direction).toBe(0);
    for(let i=0;i<64;i++) frame(true);
    expect(f.direction).toBe(ids.startsWith('earth')?-1:1);
  }
});

it('offers only parent and satellite measurements and preserves a no-motion question',()=>{
  expect(make('earth,mars').spaced).toBeUndefined();
  expect(make('io,europa').spaced).toBeUndefined();
  const display=new DiameterDisplay();
  const guide=createOrbitGuide(undefined,()=>'',undefined,display);
  const session={};
  const say=(message:string)=>guide(message,session);
  expect(say('Show me how far apart Earth and the Moon really are')).toContain('1.28 seconds');
  expect(display.snapshot()?.spaced).toBe(true);
  expect(say('Bring them together')).toContain('gap is illustrative');
  expect(display.snapshot()?.spaced).toBeFalsy();
  expect(say('Do not show their real distance')).toBeUndefined();
  expect(say('Show their real distance')).toContain('384,400');
  expect(say('Show the distance between Jupiter and Europa')).toContain('671,100');
  expect(say('Show the distance between Earth and Mars')).toContain('Keep this view');
  expect(display.snapshot()?.a.id).toBe('jupiter');
});
