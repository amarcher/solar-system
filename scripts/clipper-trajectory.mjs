// Rebuild the Earth encounter only. Horizons gives geometric position
// and velocity in equatorial J2000 (km, km/s) at the requested UT epochs.
import { writeFile } from 'node:fs/promises';
async function vectors(target) {
  const params = {
    COMMAND: target,
    CENTER: '500@399',
    EPHEM_TYPE: 'VECTORS',
    START_TIME: '2026-12-03 19:30',
    STOP_TIME: '2026-12-03 21:00',
    STEP_SIZE: '1 m',
    TIME_TYPE: 'UT',
    REF_PLANE: 'FRAME',
    VEC_TABLE: '2',
    VEC_CORR: 'NONE',
    CSV_FORMAT: 'YES',
    OUT_UNITS: 'KM-S',
  };
  const url = new URL('https://ssd.jpl.nasa.gov/api/horizons.api?format=text');
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, "'" + value + "'");
  const text = await (await fetch(url)).text();
  const block = text.split('$$SOE')[1]?.split('$$EOE')[0];
  if (!block) throw Error(text.slice(-650));
  console.log(
    text
      .split('\n')
      .filter((line) =>
        /^(Target body|Center body|Start time|Reference frame)|tracking data through/.test(line),
      ),
  );
  const rows = block
    .trim()
    .split('\n')
    .map((line) => line.split(',').slice(2, 8).map(Number));
  if (rows.length !== 91 || !rows.flat().every(Number.isFinite)) throw Error('Invalid samples');
  return rows;
}
const [ship, sun] = await Promise.all([vectors('-159'), vectors('10')]);
const rows = ship.map((r, i) => r.concat(sun[i]).map((x, j) => +x.toFixed(j % 6 < 3 ? 3 : 7)));
console.log(
  rows
    .map((r, i) => [Math.hypot(...r.slice(0, 3)), i])
    .sort(([a], [b]) => a - b)
    .slice(0, 3),
);
await writeFile(
  'src/features/clipper/encounter.json',
  '[\n' + rows.map((r) => JSON.stringify(r)).join(',\n') + '\n]\n',
);
