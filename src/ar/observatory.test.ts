import { describe, it, expect, vi } from 'vitest';
import { Vector3 } from 'three';
import { surfacePoint } from '../astronomy/earthSite';
import { getHorizontalPosition } from '../astronomy/AstronomyService';
import { linkedStudy } from './arLink';
import { Observatory, siteFromNormal, nightRequest, fromSky, skyReturn, ceilingRequest } from './observatory';

describe('Earth observatory', () => {
  it('shares public entry without accepting a site in a link', () => {
    expect(linkedStudy('/planets/earth?sky=tonight')).toBe('earth');
    expect(linkedStudy('/planets/earth?latitude=45&longitude=-90')).toBeUndefined();
    expect(linkedStudy('/planets/venus?sky=tonight')).toBeUndefined();
  });
  it('recovers the site from the rotating globe local normal', () => {
    for (const [latitude, longitude] of [
      [-44, 179.99],
      [13, -179],
      [80, 0],
      [0, 45],
    ]) {
      const site = { latitude, longitude, elevation: 0 };
      const point = new Vector3(...surfacePoint(site, 1));
      expect(siteFromNormal(point).latitude).toBeCloseTo(latitude, 8);
      expect(siteFromNormal(point).longitude).toBeCloseTo(longitude, 8);
    }
  });
  it('tracks horizontal coordinates while the visitor changes the time', async () => {
    const date = new Date('2026-12-17T01:30:00Z');
    const m = new Observatory();
    await m.start(date);
    expect(m.running).toBe(true);
    const j = m.sky.find((b) => b.id === 'jupiter')!;
    const angle = m.bearing;
    expect(m.command('Where is the Sun?', () => {})).toMatch(/below/);
    expect(m.command('Find Jupiter', () => {})).toMatch(/circled/);
    expect(m.selected).toBe('jupiter');
    expect(j.direction.y).toBeCloseTo(
      Math.sin((getHorizontalPosition('jupiter', date, m.site).altitude * Math.PI) / 180),
      10,
    );
    expect(j.direction.clone().applyAxisAngle(new Vector3(0, 1, 0), (angle * Math.PI) / 180).x).toBeCloseTo(
      0,
      9,
    );
    m.tick(+date + 6000);
    expect(m.time).toBe(+date + 6000);
    m.setRunning(false);
    m.tick(+date + 30000);
    expect(m.time).toBe(+date + 6000);
    m.step(1);
    expect(m.sky.find((b) => b.id === 'jupiter')!.direction.distanceTo(j.direction)).toBeGreaterThan(0.15);
    expect(m.bearing).toBe(angle);
    m.step(-1);
    expect(m.time).toBe(+date + 6000);
  });
  it('uses the next dusk during daylight and retains polar daylight if there is no dusk', async () => {
    const date = new Date('2026-06-21T12:00:00Z');
    const mid = new Observatory({ latitude: 20.1234, longitude: -11.2345, elevation: 0 });
    await mid.start(date);
    expect(mid.time).toBeGreaterThan(+date);
    expect(mid.running).toBe(false);
    expect(mid.sky.find((b) => b.id === 'sun')!.altitude).toBeCloseTo(-12, 1);
    expect(mid.brief()).not.toMatch(/20\.1234|-11\.2345/);
    const polar = new Observatory({ latitude: 86, longitude: 0, elevation: 0 });
    await polar.start(date);
    expect(polar.time).toBe(+date);
    expect(polar.target).toBeDefined();
    expect(polar.up.some((b) => b.id === 'sun')).toBe(true);
  });
  it('separates questions from travel and passthrough requests', () => {
    expect(fromSky('Where is Jupiter?')).toBeUndefined();
    expect(fromSky('Stella, fly to Jupiter.')).toBe('jupiter');
    expect(fromSky('Go to the Moon')).toBe('moon');
    expect(ceilingRequest('Put the stars on my ceiling')).toBe(true);
    expect(nightRequest('Could you show me tonight’s sky from there?')).toBe(true);
    expect(skyReturn('Return to my sky')).toBe(true);
    expect(nightRequest('Why is the sky blue?')).toBe(false);
  });
});

it('frames twilight in a window without rotating the immersive compass', async () => {
  const model = new Observatory();
  await model.start(new Date('2026-12-17T01:30:00Z'));
  const heading = model.bearing;
  model.ceiling = true;
  expect(model.command('Show me the Belt of Venus', () => {})).toContain('window');
  expect(model.running).toBe(false);
  expect(model.window).toBe(true);
  expect(model.target).toBeUndefined();
  const sun = model.sky.find(b => b.id === 'sun')!;
  expect(Math.abs(sun.azimuth - model.archBearing!)).toBeCloseTo(180);
  model.room = false;
  expect(model.command('Show me the Belt of Venus at dawn', () => {})).toContain('original forward');
  expect(model.bearing).toBe(heading);
  model.next();
  expect(model.archBearing).toBeUndefined();
  expect(model.target).toBeDefined();
});

it('keeps the immersive compass and restores the original sky across shower switches', async () => {
  const model = new Observatory();
  await model.start(new Date('2026-12-17T01:30:00Z'));
  model.room=false;
  model.setRunning(false);
  const {time,selected,bearing}=model;
  expect(model.playMeteors('Perseids')).toContain('Perseids replay');
  expect(model.selected).toBe('');
  expect(model.bearing).toBe(bearing);
  model.playMeteors('Geminids');
  expect(model.bearing).toBe(bearing);
  model.playMeteors('stop');
  expect(model).toMatchObject({time,selected,bearing,running:false,meteor:undefined});
  model.playMeteors('Geminids');
  model.next();
  expect(model.meteor).toBeUndefined();
  model.playMeteors('Geminids');
  model.now();
  expect(model.meteor).toBeUndefined();
  expect(Math.abs(Date.now()-model.time)).toBeLessThan(500);
});

it('plans from real time without moving and restores a different sky after preview', async () => {
  const now = vi.spyOn(Date,'now').mockReturnValue(Date.UTC(2026,11,27));
  try {
    const model = new Observatory();
    await model.start(new Date('2027-10-03T01:15:00Z'));
    model.setRunning(false);
    const {time, selected, bearing} = model;
    const ask = (text: string) => model.command(text, () => undefined);
    const response = ask('When is the next meteor shower?');
    expect(response).toContain('Quadrantids');
    expect(model).toMatchObject({time, selected, bearing, running:false, meteor:undefined});
    expect(ask('Show me the next meteor shower')).toContain('Quadrantids preview');
    expect(response).toContain(new Date(model.time).toISOString().slice(0,16).replace('T',' '));
    expect(model.bearing).toBe(bearing);
    ask('Stop the meteors');
    expect(model).toMatchObject({time, selected, bearing, running:false, meteor:undefined});
    now.mockReturnValue(Date.UTC(2028,0,1));
    expect(ask('Show me the next meteor shower')).toContain('No upcoming dark hour');
    expect(model.time).toBe(time);
  } finally {
    now.mockRestore();
  }
});
