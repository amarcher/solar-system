// Regenerate the local JPL Horizons cache. Serial requests per SSD API policy.
// Geometric osculating elements in the J2000 ecliptic, km, degrees, TDB.
// https://ssd-api.jpl.nasa.gov/doc/horizons.html
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { Body, RotationAxis, RotateVector, Rotation_EQJ_ECL } from 'astronomy-engine';

const systems = {
  earth: { moon: 301 },
  mars: { phobos: 401, deimos: 402 },
  jupiter: {
    io: 501,
    europa: 502,
    ganymede: 503,
    callisto: 504,
    amalthea: 505,
    himalia: 506,
    valetudo: 562,
    carme: 511,
    pasiphae: 508,
  },
  saturn: {
    mimas: 601,
    enceladus: 602,
    tethys: 603,
    dione: 604,
    rhea: 605,
    titan: 606,
    hyperion: 607,
    iapetus: 608,
  },
  uranus: { ariel: 701, umbriel: 702, titania: 703, oberon: 704, miranda: 705 },
  neptune: { triton: 801, nereid: 802, proteus: 808 },
  pluto: { charon: 901, nix: 902, hydra: 903, kerberos: 904, styx: 905 },
};
const epoch = 2456884,
  first = epoch - 5400,
  last = epoch + 13300,
  step = 20;
const manifest = { epoch, first, last, step, poles: {}, moons: {} };
const rad = Math.PI / 180;
const output = 'public/data/moon-orbits';
mkdirSync(output, { recursive: true });
for (const [parent, moons] of Object.entries(systems)) {
  const name = parent[0].toUpperCase() + parent.slice(1);
  const axis = RotationAxis(Body[name], new Date('2014-08-14T12:00:00Z'));
  const v = RotateVector(Rotation_EQJ_ECL(), axis.north);
  manifest.poles[parent] = [v.x, v.z, -v.y];
  for (const [id, target] of Object.entries(moons)) {
    // Pluto's outer moons orbit the binary barycentre.
    const center = target > 901 ? 9 : Math.floor(target / 100) * 100 + 99;
    const query = new URLSearchParams({
      format: 'text',
      COMMAND: String(target),
      CENTER: '500@' + center,
      EPHEM_TYPE: 'ELEMENTS',
      REF_PLANE: 'ECLIPTIC',
      CSV_FORMAT: 'YES',
      OBJ_DATA: 'NO',
      ...(id === 'moon'
        ? { TLIST: String(epoch) }
        : { START_TIME: 'JD' + first, STOP_TIME: 'JD' + last, STEP_SIZE: step + 'd' }),
    });
    const data = execFileSync(
      'curl',
      ['-fsS', '--retry', '3', 'https://ssd.jpl.nasa.gov/api/horizons.api?' + query],
      { encoding: 'utf8' },
    );
    const rows = data.split('$$SOE')[1]?.split('$$EOE')[0].trim().split('\n');
    if (
      !rows ||
      rows.length !== (id === 'moon' ? 1 : 1 + (last - first) / step) ||
      !data.includes('Ecliptic of J2000.0')
    )
      throw Error(id + ': ' + data.slice(0, 800));
    const buffer = Buffer.alloc(rows.length * 10);
    const turn = (deg) => Math.round((deg / 360) * 65536) & 65535;
    let maxE = 0;
    for (const [index, line] of rows.entries()) {
      const [jd, , e, , i, node, peri, , , mean] = line.split(',').map(Number);
      if (
        ![i, node, peri, mean, e].every(Number.isFinite) ||
        !(e >= 0 && e < 1) ||
        jd !== (id === 'moon' ? epoch : first + index * step)
      )
        throw Error(line);
      if (jd === epoch) manifest.moons[id] = { i, node, peri, e, mean };
      maxE = Math.max(maxE, e);
      // Encode the eccentricity vector and mean argument of latitude to
      // avoid discontinuities when periapsis flips in nearly circular orbits.
      const k = index * 10;
      buffer.writeUInt16LE(Math.round((i / 180) * 65535), k);
      buffer.writeUInt16LE(turn(node), k + 2);
      buffer.writeInt16LE(Math.round(e * Math.cos(peri * rad) * 32767), k + 4);
      buffer.writeInt16LE(Math.round(e * Math.sin(peri * rad) * 32767), k + 6);
      buffer.writeUInt16LE(turn(peri + mean), k + 8);
    }
    console.log(id, data.match(/Target body name: (.*)/)[1], maxE.toFixed(3));
    if (id !== 'moon') writeFileSync(output + '/' + id + '.bin', buffer);
  }
}
writeFileSync(
  'src/data/moonElements.json',
  JSON.stringify(manifest, (_, x) => (typeof x === 'number' ? +x.toFixed(9) : x), 2) + '\n',
);
