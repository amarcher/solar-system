import {expect,it,vi} from 'vitest';
import { DiameterDisplay, pairLayout, requestedPair, readDiameterLink } from './diameterPair';
import { createOrbitGuide } from './orbitGuide';

it('keeps catalog diameter ratios and centers both silhouettes with a fixed gap',()=>{
  for (const [names,ratio] of [
    ['earth and jupiter',12756/142984], ['jupiter and earth',142984/12756],
    ['earth and the moon',12756/3474], ['europa and ganymede',3122/5268],
  ] as const) {
    const [a,b] = pairLayout(requestedPair('show '+names+' to scale')!);
    expect(a.radius/b.radius).toBeCloseTo(ratio,10);
    expect(a.x-a.radius).toBeCloseTo(-b.x-b.radius);
    expect(b.x-b.radius-a.x-a.radius).toBeCloseTo(.3);
  }
});

it('shows a pair only by request and keeps relative travel deliberate',()=>{
  const display = new DiameterDisplay();
  const changed = vi.fn();
  const off = display.subscribe(changed);
  const guide = createOrbitGuide(undefined,()=>'',()=>['saturn','jupiter'],display);
  const session={};
  const say=(message:string)=>guide(message,session);
  expect(say('Which one is bigger?')).toContain('1.19');
  expect(display.snapshot()).toBeUndefined();
  expect(say('Can we see them to scale?')).toContain('Saturn on the left and Jupiter on the right');
  expect(say('Take me there')).toContain('Ask which world');
  expect(say('Take me to the larger one')).toMatchObject({visit:{id:'jupiter'}});
  expect(display.snapshot()).toBeUndefined();
  off();
  expect(say('Show Earth and the Moon side by side')).toContain('spheres with proportional diameters');
  expect(say('Back to orbits')).toContain('Closed');
  expect(changed).toHaveBeenCalledTimes(2);
  for(const text of ['Do not show them to scale','Show Io and Io to scale','Show Io and Unknown to scale','Show them to scale'])
    expect(say(text)).toBeUndefined();
});

it('opens known pairs without overriding other shared scenes',()=>{
  for(const path of ['/?diameters=earth,moon','/ar?diameters=earth%2Cmoon'])
    expect(readDiameterLink(path)).toMatchObject({a:{id:'earth'},b:{id:'moon'}});
  for(const path of ['/?diameters=earth,earth','/ar?diameters=moon,unknown','/?scene=titan&diameters=moon,io','/planets/earth?diameters=earth,moon'])
    expect(readDiameterLink(path)).toBeUndefined();
});

it('identifies the comparison target, then focuses the confirmed world even after the pointer moves',()=>{
  const display=new DiameterDisplay();
  const guide=createOrbitGuide('jupiter',()=>'',()=> 'io',display);
  const session={};
  const say=(message:string)=>guide(message,session);
  say('Show Earth and the Moon side by side');
  display.pointers.aim(1,'moon');
  expect(say('What am I pointing at?')).toContain('3474 km');
  expect(say('Tell me about it')).toContain('Keep the comparison in view');
  display.pointers.aim(1,'earth');
  expect(say('Take me there')).toMatchObject({visit:{id:'moon'}});
  expect(display.snapshot()).toBeUndefined();
  expect(display.pointers.read()).toBeUndefined();
  say('Show Earth and the Moon side by side');
  expect(say('What am I pointing at?')).toContain('No globe');
  display.pointers.aim(1,'moon');
  display.pointers.aim(2,'earth');
  expect(say("What's that?")).toContain('Two different');
  expect(say('Take me there')).toContain('Ask which world');
});

it('keeps rotations local to a globe and preserves them through distance changes',()=>{
  const display=new DiameterDisplay();
  display.show(readDiameterLink('/?diameters=earth,moon')!);
  display.turn('moon',.25);
  display.toggleDistance();
  expect(display.rotation('moon')).toBe(.25);
  expect(display.rotation('earth')).toBe(0);
  display.close();
  expect(display.rotation('moon')).toBe(0);
});

it('keeps room for both ring systems and tips them independently on an explicit request',()=>{
  const display=new DiameterDisplay();
  const guide=createOrbitGuide(undefined,()=>'',undefined,display);
  const session={};
  const say=(message:string)=>guide(message,session);
  expect(say('Show Saturn and Uranus side by side')).toContain('Main ring radii');
  const [a,b]=pairLayout(display.snapshot()!);
  expect(a.extent/a.radius).toBeCloseTo(144643.2/60268);
  expect(b.extent/b.radius).toBeCloseTo(51800/25559);
  expect(b.x-b.extent-a.x-a.extent).toBeCloseTo(.3);
  expect(a.x-a.extent).toBeCloseTo(-b.x-b.extent);
  expect(say('Show both rings edge-on')).toContain('edge-on');
  expect(display.opening('saturn')).toBe(0);
  expect(display.opening('uranus')).toBe(0);
  expect(say('Can we see Saturn’s rings face on?')).toContain('face-on');
  expect(display.opening('saturn')).toBe(Math.PI/2);
  expect(display.opening('uranus')).toBe(0);
  say('Do not show the rings edge on');
  expect(display.opening('saturn')).toBe(Math.PI/2);
  display.tip('saturn',-4);
  expect(display.opening('saturn')).toBe(-Math.PI/2);
  display.close();
  expect(display.orientRings('show the rings face on')).toBeUndefined();
  expect(display.opening('saturn')).toBeCloseTo(.39);
});
