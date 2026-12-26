import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { forgetMoonPosition, getMoonPosition, setMoonPosition } from '../../utils/planetPositions';
import { galileans } from './galileanSky';
import { JupiterDisk } from './jupiterDisk';
import { viewLink, readView } from './viewpoint';
import { neutral } from './model';
import { moonView } from '../../ar/moonView';

const center = new Vector3(2, 0, 0);
const eye = new Vector3(2, 0, 4);
it.each(galileans)('holds Jupiter at its mean angular width from %s across observer movement', site => {
  const disk = new JupiterDisk(site);
  const degrees = {io:19.517,europa:12.231,ganymede:7.659,callisto:4.352};
  disk.toggle();
  for (const pos of [eye,eye.clone().multiplyScalar(1.1)]) {
    const radius=disk.update(pos,center,.9,.01,true);
    expect(360/Math.PI*Math.asin(radius/pos.distanceTo(center))).toBeCloseTo(degrees[site],2);
  }
  const link=viewLink('https://spaceexplorer.tech',{level:'surface',planet:'jupiter',moon:site},
    {aim:neutral(),paused:true,meanSky:true})!;
  const url=new URL(link);
  expect(readView('orbit',url.search,site)?.meanSky).toBe(true);
  expect(moonView(url.pathname+url.search)?.meanSky).toBe(true);
});

it('uses current orbital directions without moving the host or modifying stored orbits',()=>{
  const disk = new JupiterDisk('europa');
  setMoonPosition('io',3,0,0);
  try{
    disk.toggle();
    disk.update(eye,center,.9,.01,true);
    const shown = disk.companion('io')!;
    expect(shown.center.x).toBeCloseTo(2+4*421800/671100,8);
    expect(shown.radius).toBeCloseTo(4*1821.5/671100,8);
    expect(getMoonPosition('io')!.x).toBe(3);
    expect(disk.companion('europa')).toBeUndefined();
    disk.toggle();
    expect(disk.update(eye,center,.9,.01,true)).toBe(.9);
    expect(disk.companion('io')).toBeUndefined();
  }finally{forgetMoonPosition('io');}
});

it('answers without changing the sky and reverses smoothly on command',()=>{
  const disk=new JupiterDisk('europa');
  expect(disk.command('How big would Jupiter really look from here?')).toContain('24 full Moons');
  expect(disk.command('Do not show Jupiter at actual size')).toBeUndefined();
  expect(disk.natural).toBe(false);
  expect(disk.command('Stella, can you show me Jupiter’s real size?')).toContain('mean apparent');
  const between=disk.update(eye,center,.9,.05,false);
  expect(between).toBeLessThan(.9);
  expect(between).toBeGreaterThan(.5);
  disk.command('Enlarge Jupiter');
  expect(disk.update(eye,center,.9,.05,false)).toBe(.9);
});

it.each(galileans)('scales the shadow of %s without moving its terrain', site => {
  const disk = new JupiterDisk(site);
  const host = new Vector3(2, 0, 4.1);
  const km = { io: 1821.5, europa: 1561, ganymede: 2634, callisto: 2410.5 };
  setMoonPosition(site, host.x, host.y, host.z);
  try {
    disk.toggle(true);
    disk.update(eye, center, .9, .05, false);
    const intermediate = disk.caster(site)!.radius;
    expect(disk.caster(site)!.center).toEqual(host);
    const radius = disk.update(eye, center, .9, .05, true);
    const caster = disk.caster(site)!;
    expect(caster.radius).toBeLessThan(intermediate);
    expect(caster.radius / radius).toBeCloseTo(km[site] / 71492, 9);
    expect(caster.center).toEqual(host);
    expect(getMoonPosition(site)).toEqual(host);
    expect(disk.companion(site)).toBeUndefined();
    disk.toggle(false);
    disk.update(eye, center, .9, .05, true);
    expect(disk.caster(site)).toBeUndefined();
  } finally {
    forgetMoonPosition(site);
  }
});

it('opens one surface guide at a time without changing the sky scale or saving an extra overlay', () => {
  const disk = new JupiterDisk('europa', () => {}, true);
  expect(disk.orbitVisible).toBe(false);
  expect(disk.mapCommand('Explain this orbit map')).toContain('Offer');
  expect(disk.mapCommand('What is an orbit?')).toBeUndefined();
  disk.toggleTide(true);
  expect(disk.mapCommand('Stella, show the orbit map')).toContain('Europa');
  expect(disk.tideVisible).toBe(false);
  expect(disk.orbitVisible).toBe(true);
  expect(disk.display).toEqual({ meanSky:true, localTide:false });
  disk.toggleTide(true);
  expect(disk.orbitVisible).toBe(false);
  disk.mapCommand('Bring back the orbital map');
  expect(disk.mapCommand('Hide the orbit map')).toBe('Orbit map hidden.');
  expect(disk.orbitVisible).toBe(false);
});

it('compares the two directions on the surface and clears the selection with the chart', () => {
  const disk = new JupiterDisk('europa');
  expect(disk.mapCommand('Could we compare tides with Io?')).toContain('Europa and Io');
  expect(disk.mapCommand('Compare tides with Io')).toContain('longer arc');
  expect(disk.mapCommand('Which way is stronger?')).toContain('1.86 times');
  expect(disk.mapCommand('What do the arcs mean?')).not.toContain('arrow field');
  expect(disk.mapCommand('How much does it change?')).toContain('84 times');
  expect(disk.mapCommand('Show the weakest tide', {
    seek: (field, stop) => [field.target, field.source, stop].join(' '),
  })).toBe('europa io weakest');
  expect(disk.mapCommand('Which way is stronger?', { hidden: true })).toBeUndefined();
  disk.selectDot('ganymede');
  expect(disk.orbitField).toEqual({ target: 'europa', source: 'ganymede' });
  disk.selectDot('ganymede');
  expect(disk.orbitField).toBeUndefined();
  expect(disk.orbitVisible).toBe(true);
  disk.selectDot('io');
  disk.toggleTide(true);
  expect(disk.mapCommand('Which way is stronger?')).toBeUndefined();
  expect(disk.orbitVisible).toBe(false);
  disk.selectDot('io');
  disk.selectDot();
  expect(disk.orbitField).toBeUndefined();
  expect(disk.orbitVisible).toBe(false);
  expect(disk.mapCommand('Compare tides with Europa')).toContain('standing on Europa');
  expect(new JupiterDisk('callisto').mapCommand('Compare tides with Io')).toBeUndefined();
});
