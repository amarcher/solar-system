import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { melasMeters, melasRoute, summitPair } from '../features/pilot/melas';
import { namedFlight } from '../voice/guideRequests';
import { canyonGeometry, melasLink, metre, readings, reliefView } from './melasModel';
import { MelasFlight, floorAt, suggestedCrossing } from './melasFlight';
import { archiveRequest } from './photoView';

const bytes = gunzipSync(readFileSync('public/terrain/olympus.bin'));
const grid = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
const view = suggestedCrossing({ ...reliefView('olympus'), grid });

it('uses the same MOLA samples on the globe and relief, with absolute readings above the Mars datum', () => {
  const geometry = canyonGeometry(grid, 'olympus');
  const pts = readings(view);
  expect(pts.map((p) => p.elevation)).toEqual([17872, 20472]);
  expect(melasLink(view)).toBe('/planets/mars?scene=orbit&terrain=1&olympus=34904-30768');
  for (const [i, p] of pts.entries()) {
    const route = melasRoute(i === 0 ? summitPair : '30768-34904', 'olympus')!;
    const [x, y, z] = route.site;
    const lon = Math.atan2(-z, x),
      lat = Math.asin(y);
    expect((lon * 180) / Math.PI + 360).toBeCloseTo(i === 0 ? 226.44140625 : 226.12890625, 7);
    expect((lat * 180) / Math.PI).toBeCloseTo(i === 0 ? 18.05859375 : 18.18359375, 7);
    expect(melasMeters(grid, lon, lat, 123, 'olympus')).toBeCloseTo(p.elevation, 6);
    expect(geometry.attributes.position.getZ(p.index) / metre + 19000).toBeCloseTo(p.elevation, 3);
  }
  geometry.computeBoundingBox();
  expect(geometry.boundingBox!.min.z).toBeGreaterThan(-0.048);
  geometry.dispose();
});

it('waits in a hover and clears the western rim at the summit latitude', () => {
  const flight = new MelasFlight(view, new Vector3(), new Vector3(0, 0, -1));
  expect(flight.col).toBeCloseTo(463.0576672 * Math.cos((18.375 * Math.PI) / 180), 5);
  flight.advance(1);
  expect(flight.distance).toBe(0);
  flight.command('go');
  let min = Infinity;
  for (let i = 0; i < 3000 && !flight.arrived; i++) {
    flight.advance(1 / 72);
    const { x, y, z } = flight.eye;
    min = Math.min(min, y - floorAt(grid, x, z, flight.col));
  }
  expect(min).toBeGreaterThan(450);
  expect(flight.arrived).toBe(true);
  expect(flight.moving).toBe(false);
  expect(flight.brief()).toContain('Olympus Mons');
});

it('distinguishes an explicit request from a question', () => {
  expect(namedFlight('Take me to Olympus Mons')).toBe('olympus');
  expect(archiveRequest('Show me Olympus Mons')).toBe('olympus');
  expect(namedFlight('How high is Olympus Mons?')).toBeUndefined();
  expect(archiveRequest('How high is Olympus Mons?')).toBeUndefined();
});
