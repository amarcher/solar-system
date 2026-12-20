import { describe, expect, it } from 'vitest';
import { chapterPath, readChapter } from './chapterLink';
import { routes, type RouteId } from './routes';

describe('chapter sharing', () => {
  for (const id of Object.keys(routes) as RouteId[]) {
    it('restores each stop in ' + id, () => {
      routes[id].chapters.forEach((_,index) => {
        const path = chapterPath({id,index});
        expect(readChapter(path)).toEqual({id,index});
        expect(readChapter(path+'&utm_source=class')).toEqual({id,index});
        for (const extra of ['&viewpoint=1','&journey='+id,'&scene=europa','&stop=other'])
          expect(readChapter(path+extra)).toBeUndefined();
      });
    });
  }
  it('reopens the Pan comparison as the Saturn chapter without mixing destinations',()=>{
    const link='/planets/saturn?journey=outer-worlds&stop=ice&pan=1';
    expect(readChapter(link)).toEqual({id:'outer-worlds',index:1});
    for(const suffix of ['&pan=1','&rings=1','&breakup=1','&scene=kraken','&stop=ice']){
      expect(readChapter(link+suffix)).toBeUndefined();
    }
  });
  it('keeps the existing gallery entrances and rejects conflicting destinations', () => {
    expect(readChapter('/planets/saturn?journey=life-of-rings')).toEqual({id:'life-of-rings',index:0});
    expect(readChapter('/?scene=resonance&journey=dance-of-moons')).toEqual({id:'dance-of-moons',index:0});
    expect(readChapter('/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds&stop=plumes')).toEqual({id:'ocean-worlds',index:0});
    expect(readChapter('/planets/saturn?scene=io-flex&journey=dance-of-moons')).toBeUndefined();
    expect(readChapter('/planets/saturn/moons/enceladus?ocean=1&stop=europa-ocean&journey=ocean-worlds')).toBeUndefined();
  });
});

it('distinguishes a guided replay from other eclipses and personal viewpoints',()=>{
  const link='/?scene=eclipse&journey=standing-in-shadow';
  expect(readChapter(link)).toEqual({id:'standing-in-shadow',index:0});
  expect(readChapter(link+'&stop=shadow-tycho')).toEqual({id:'standing-in-shadow',index:2});
  for(const q of ['&viewpoint=1','&stop=ice','&stop=shadow-space&stop=shadow-earth']){
    expect(readChapter(link+q)).toBeUndefined();
  }
  expect(readChapter(link.replace('eclipse','europa-eclipse'))).toBeUndefined();
});

it('restores the local sky without copying an observer or changing the planet of a chapter',()=>{
  const sky=chapterPath({id:'long-way-home',index:5});
  expect(sky).toBe('/?stop=home-sky&journey=long-way-home');
  expect(readChapter('/planets/earth'+sky.slice(1))).toBeUndefined();
  expect(readChapter('/planets/saturn?stop=home-neptune&journey=long-way-home')).toBeUndefined();
  expect(readChapter(sky+'&scene=orbit')).toBeUndefined();
});

it('keeps robot visits distinct from standalone observations and other destinations',()=>{
  const url='/?observation=huygens&journey=human-footprint';
  expect(readChapter(url)).toEqual({id:'human-footprint',index:2});
  for(const extra of ['&observation=voyager','&story=terra','&atlas=orion','&rings=1']){
    expect(readChapter(url+extra)).toBeUndefined();
  }
  expect(readChapter('/?observation=huygens')).toBeUndefined();
  expect(readChapter(url.replace('huygens','sunsets'))).toBeUndefined();
});
