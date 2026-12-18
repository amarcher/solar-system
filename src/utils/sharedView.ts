// The installed Quest launcher passes Android Uri.getPath(), discarding
// search and hash. Use only values from a clean, app-generated snapshot.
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
  const [, , scene, viewpoint, ...fields] = path.replace(/\/$/, '').split('/');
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
    params.set(key, value);
  }
  return '?' + params.toString();
}

export function sharedViewLink(href: string) {
  const { origin, pathname, searchParams } = new URL(href);
  const scene = searchParams.get('scene');
  if (pathname !== '/' || !scene || !scenes.has(scene)) return href;
  const path = ['view', scene, searchParams.get('viewpoint')];
  for (const [key, value] of searchParams) {
    if (options.has(key)) path.push(key, value);
  }
  const route = '/' + path.join('/') + '/';
  return sharedViewSearch(route) ? origin + route : href;
}
