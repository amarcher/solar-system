import type { Sea } from './dive';

export type OceanStop = 'ice' | 'floor' | 'cryobot';
export type OceanLink = { moon: Sea; stop: OceanStop };

const europa = '/planets/jupiter/moons/europa';
const enceladus = '/planets/saturn/moons/enceladus';

// Share a stable destination, never the visitor’s head pose or a moving camera.
export function oceanPath({ moon, stop }: OceanLink, headset = false) {
  const path = headset ? '/ar' : moon === 'europa' ? europa : enceladus;
  const q = new URLSearchParams({ ocean: '1' });
  if (headset) q.set('moon', moon);
  if (stop === 'floor') q.set('depth', 'floor');
  if (moon === 'europa' && stop === 'cryobot') q.set('cryobot', '1');
  return path + '?' + q.toString();
}

// The installed shell preserves the moon path. An in-browser transfer names
// the moon explicitly. Journey URLs still belong to the chapter reader.
export function linkedOcean(path: string | null): OceanLink | undefined {
  if (!path || path.length > 8192) return;
  const [route, query] = path.split('#', 1)[0].split('?');
  const q = new URLSearchParams(query);
  if (q.get('ocean') !== '1' || q.getAll('ocean').length !== 1 ||
      ['journey', 'stop', 'plumes', 'viewpoint', 'scene', 'observation'].some(key => q.has(key))) return;
  const browser = route === '/ar' || route === '/ar/';
  if (q.getAll('moon').length !== (browser ? 1 : 0)) return;
  const moon = browser ? q.get('moon')
    : route === europa ? 'europa'
    : route === enceladus ? 'enceladus' : undefined;
  if (moon !== 'europa' && moon !== 'enceladus') return;
  if (q.has('depth')) {
    if (!q.has('cryobot') && q.getAll('depth').length === 1 && q.get('depth') === 'floor')
      return { moon, stop: 'floor' };
    return;
  }
  if (q.has('cryobot')) {
    if (moon === 'europa' && q.getAll('cryobot').length === 1 && q.get('cryobot') === '1') return { moon, stop: 'cryobot' };
    return;
  }
  return { moon, stop: 'ice' };
}
