// node scripts/gaia-field.mjs [downloaded CSV] > src/features/gaia/field.json
import { readFile } from 'node:fs/promises';
const query =
  "SELECT TOP 1500 source_id,ra,dec,parallax,pmra,pmdec,phot_g_mean_mag,bp_rp FROM gaiadr3.gaia_source WHERE 1=CONTAINS(POINT('ICRS',ra,dec),CIRCLE('ICRS',88.52,-60,8)) AND pm<100 AND parallax>8 AND parallax_over_error>30 AND ruwe<1.4 AND bp_rp IS NOT NULL";
const params = new URLSearchParams({ REQUEST: 'doQuery', LANG: 'ADQL', FORMAT: 'csv', QUERY: query });
const csv = process.argv[2]
  ? await readFile(process.argv[2], 'utf8')
  : await (await fetch('https://gea.esac.esa.int/tap-server/tap/sync?' + params)).text();
const [header, ...rows] = csv.trim().split(/\r?\n/);
if (header !== query.split(' ')[3] || rows.length !== 1497)
  throw Error('Check Gaia archive response before replacing field');
const stars = rows
  .map((row) => {
    const [id, ...data] = row.split(',');
    if (!/^\d+$/.test(id) || data.length !== 7 || data.some((v) => !v || !Number.isFinite(+v)))
      throw Error(row);
    return [id, ...data.map((v, i) => +Number(v).toFixed(i < 2 ? 6 : 3))];
  })
  .sort((a, b) => b[3] - a[3] || a[0].localeCompare(b[0]));
// Prefer larger parallaxes, with space between the J2016 positions.
const field = [];
for (const star of stars) {
  if (
    field.every(
      (s) => Math.hypot((s[1] - star[1]) * Math.cos((star[2] * Math.PI) / 180), s[2] - star[2]) > 1.25,
    )
  )
    field.push(star);
  if (field.length === 64) break;
}
console.log('[\n' + field.map((s) => '  ' + JSON.stringify(s)).join(',\n') + '\n]');
