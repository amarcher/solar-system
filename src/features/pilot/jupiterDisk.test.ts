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
