import {readDouble} from '../astronomy/doubleEclipse';
import {readMeeting} from '../astronomy/jovianMeetings';
import { seasonLaunch } from '../features/seasons/model';
import { findBodyId, findMoonId } from './arVoice';

/**
 * The body a link to the main site points at, for the installed headset app.
 * The headset hands the app every link to the site, and the app opens the room
 * view with the link's path attached, so a link to Mars flies to Mars. Links
 * to anything the room view cannot show give null: the room view as it is.
 */
export function linkedBodyId(path: string | null): string | null {
  const parts = (path ?? '').split(/[?#]/)[0].toLowerCase().split('/').filter(Boolean);
  if (parts.length === 1 && parts[0] === 'sun') return 'sun';
  if (parts[0] !== 'planets') return null;
  if (parts.length === 2) return findBodyId(parts[1]) === 'sun' ? null : findBodyId(parts[1]);
  if (parts.length === 4 && parts[2] === 'moons') return findMoonId(parts[3]);
  return null;
}

// Launch the stationary scene only. Any change of immersion or a flyover
// must still be requested after the headset session starts.
export function linkedStudy(path: string | null) {
  if (!path) return;
  const [route, query] = path.split('#')[0].split('?');
  const params = new URLSearchParams(query);
  if (['/', '/ar', '/ar/'].includes(route) && params.getAll('scene').length === 1 && params.get('scene') === 'eclipse') return 'lunar';
  if (['/planets/jupiter','/ar','/ar/'].includes(route) && (readMeeting(query)||readDouble(query))) return 'approach';
  if (route === '/planets/saturn' && params.get('rings') === '1' && !params.has('journey')) return 'rings';
  if (route === '/planets/earth' && params.get('sky') === 'tonight') return 'earth';
  if (route === '/planets/earth' && params.get('pale') === '1') return 'pale';
  if (route === '/planets/neptune' && params.get('encounter') === '1') return 'neptune';
  const year = seasonLaunch(route,query);
  if (year === 'earth') return 'earth-year';
  if (year === 'saturn') return 'saturn-year';
  if (year === 'uranus') return 'uranus';
  if (route === '/planets/venus' && params.get('descent') === '1') return 'venus';
  if (route === '/planets/earth/moons/moon' && params.get('site') === 'shackleton') return 'shackleton';
  if (route === '/planets/mercury' && params.get('dawn') === '1') return 'mercury';
  if (route === '/planets/jupiter' && params.get('inside') === '1') return 'jupiter';
  if (route === '/planets/saturn/moons/enceladus' && params.get('plumes') === '1')
    return params.get('journey') === 'ocean-worlds' ? 'oceans' : 'enceladus';
}
