import { linkedViewSearch } from '../utils/sharedView';

const destinations = {
  kraken: ['Kraken Mare', 'Titan', 'arrival/coast'],
  titan: ['Dragonfly', 'Titan', 'titan'],
  europa: ['Europa', 'Jupiter', 'arrival/europa'],
  'io-plains': ['Io', 'Jupiter', 'arrival/io-plains'],
  'ganymede-grooves': ['Ganymede', 'Jupiter', 'arrival/ganymede-grooves'],
  'callisto-basin': ['Callisto', 'Jupiter', 'arrival/callisto-basin'],
  eclipse: ['Lunar eclipse', 'Tycho', 'arrival/eclipse'],
  resonance: ['Orbital resonance', 'Jupiter', 'resonance'],
  'tide-lineup': ['Tidal forces', 'Jupiter', 'arrival/tide-lineup'],
  'io-transit': ['Io in transit', 'Jupiter', 'io-transit'],
  'europa-eclipse': ['Eclipse on Europa', 'Jupiter', 'europa-eclipse'],
  'io-heat': ['Volcanic heat', 'Io', 'io-heat'],
  'io-flex': ['Tidal flexing', 'Io', 'io-flex'],
  'europa-flex': ['Tidal flexing', 'Europa', 'europa-flex'],
  'ganymede-flex': ['Tidal flexing', 'Ganymede', 'ganymede-flex'],
} as const;

const moons = {
  europa: 'europa', io: 'io-plains', ganymede: 'ganymede-grooves', callisto: 'callisto-basin',
} as const;

// Restore the moon pathname that the XR transfer encoded as a query field.
// The web scene reader still owns validation of the pose and sky phases.
function moonDestination(params: URLSearchParams) {
  const id = params.get('moon');
  if (!id || !Object.hasOwn(moons, id) || !params.has('viewpoint')) return;
  const scene = moons[id as keyof typeof moons];
  const [title, region, image] = destinations[scene];
  const query = new URLSearchParams({scene: 'orbit'});
  for (const key of ['viewpoint', 'phases', 'skySize', 'localTide']) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return { title, region, image, portrait: true, href: '/planets/jupiter/moons/' + id + '?' + query };
}

// A browser link is a destination, not permission to start a session.
// Keep shell, diagnostic and journey URLs on the dedicated room path.
export function browserDestination(search: string) {
  const params = new URLSearchParams(search);
  const scene = params.get('scene');
  if (!scene || search.length > 8192 || new Set(params.keys()).size !== params.size ||
      ['launch', 'log', 'link', 'journey', 'observation'].some(key => params.has(key))) return;
  if (scene === 'orbit') return moonDestination(params);
  if (!Object.hasOwn(destinations, scene)) return;
  const rise = scene === 'resonance' && params.get('rise') === 'europa';
  const inside = scene === 'io-flex' && params.get('section') === 'io';
  const [title, region, art] = destinations[scene as keyof typeof destinations];
  const image = rise ? 'arrival/europa-rise' : inside ? 'inside-io' : art;
  const shared = linkedViewSearch('/ar' + search);
  if (params.has('viewpoint') && !shared && scene !== 'eclipse') return;
  const query = new URLSearchParams(shared ?? {scene});
  if (rise) query.set('rise', 'europa');
  const extras = scene === 'kraken' ? ['reach', 'rain'] : scene === 'titan' ? ['part']
    : scene === 'eclipse' ? ['viewpoint', 'shadow', 'roll'] : [];
  for (const key of extras) {
    const value = params.get(key);
    if (value) query.set(key, value);
  }
  return {
    href: '/?' + query,
    title: rise ? 'Rise from Europa' : inside ? 'Inside Io' : title,
    region,
    image,
    portrait: image.startsWith('arrival/'),
  };
}

export type BrowserDestination = NonNullable<ReturnType<typeof browserDestination>>;
