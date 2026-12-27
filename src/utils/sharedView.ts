// Path-only snapshots work with both the original and query-aware Quest launchers.
// Use only values from a clean, app-generated snapshot.
// The normal scene readers remain responsible for ranges and pose validity.
const scenes = new Set([
  'titan',
  'kraken',
  'resonance',
  'tide-lineup',
  'io-heat',
  'io-flex',
  'europa-flex',
  'ganymede-flex',
  'europa-eclipse',
]);
const options = new Set([
  'phases',
  'part',
  'coast',
  'rain',
  'section',
  'forcing',
  'quantity',
  'look',
  'pull',
  'tideSource',
  'fromPair',
  'jiram',
  'pace',
  'follow',
  'outline',
  'lap',
]);

export function sharedViewSearch(path: string | null) {
  if (!path?.startsWith('/view/') || path.length > 768) return;
  const [, , scene, viewpoint, ...fields] = path.replace(/%2c/gi, ',').replace(/\/$/, '').split('/');
  if (
    !scenes.has(scene) ||
    !viewpoint ||
    viewpoint.length > 200 ||
    !/^1(?:,-?\d+(?:\.\d+)?)+$/.test(viewpoint) ||
    fields.length % 2
  )
    return;
  const params = new URLSearchParams({ scene, viewpoint });
  for (let i = 0; i < fields.length; i += 2) {
    const key = fields[i],
      value = fields[i + 1];
    if (!options.has(key) || params.has(key) || !/^[a-zA-Z0-9-][a-zA-Z0-9.-]{0,127}$/.test(value)) return;
    if(key==='section' && (scene!=='io-flex'||value!=='io'))return;
    if(key==='forcing' && (scene!=='io-flex'||!/^(?:half|(?:on|off)-(0|[1-9]\d{0,4}|100000))$/.test(value)))return;
    if(key==='quantity' && value!=='acceleration')return;
    if(key==='rain' && (scene!=='kraken'||value!=='1'))return;
    params.set(key, value);
  }
  return '?' + params.toString();
}

// The installed shell passes one encoded path plus its query. A social
// tag must never override a snapshot or become an app/session parameter.
export function linkedViewSearch(link: string | null) {
  if (!link || link.length > 8192) return;
  const [address] = link.split('#', 1);
  const index = address.indexOf('?');
  const path = index < 0 ? address : address.slice(0, index);
  if (path.startsWith('/view/')) return sharedViewSearch(path);
  if (index < 0 || !['/', '/ar', '/ar/'].includes(path)) return;
  const query = new URLSearchParams(address.slice(index + 1));
  const scene = query.get('scene');
  if (!scene || query.getAll('scene').length !== 1) return;
  // The headset restages the alignment around the visitor's heading.
  // A named replay is valid here, but there is no portable camera snapshot.
  if (scene === 'io-transit') {
    if (query.has('viewpoint') || [...options].some(key => query.has(key))) return;
    return '?scene=io-transit';
  }
  if (!scenes.has(scene)) return;
  const params = new URLSearchParams({ scene });
  for (const [key, value] of query) {
    if (key !== 'viewpoint' && !options.has(key)) continue;
    if (params.has(key) || value.includes('/')) return;
    params.set(key, value);
  }
  if(scene==='io-flex' && params.size===2 && params.get('section')==='io')return '?'+params.toString();
  if(scene==='resonance' && params.size===(params.has('quantity')?3:2) &&
    /^(io-europa|io-ganymede|europa-ganymede)$/.test(params.get('pull') ?? '') &&
    (!params.has('quantity') || params.get('quantity')==='acceleration')) return '?'+params.toString();
  if(scene==='kraken' && params.size===2 && params.get('rain')==='1')return '?'+params.toString();
  if (params.size === 1) return '?' + params.toString();
  return sharedViewSearch(snapshotPath(scene, params));
}

function snapshotPath(scene: string, params: URLSearchParams) {
  const path = ['view', scene, params.get('viewpoint')];
  for (const [key, value] of params) {
    if (options.has(key)) path.push(key, value);
  }
  return '/' + path.join('/') + '/';
}

export function sharedViewLink(href: string) {
  const { origin, pathname, searchParams } = new URL(href);
  const scene = searchParams.get('scene');
  if (pathname !== '/' || !scene || !scenes.has(scene)) return href;
  const route = snapshotPath(scene, searchParams);
  return sharedViewSearch(route) ? origin + route : href;
}
