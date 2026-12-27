import { shadowPath } from './saturnShadow';
import { readForcing } from './ioForcing';
import { readSource } from './tideSource';
import { followsPull, readPull, type PullPair } from './pullGuide';
import { readPhases, type SkyFrame } from './skyFrame';
import { Quaternion, Vector3 } from 'three';
import { galilean } from './galileanSky';
import { groundHeight } from './relief';
import { eclipseAim, eclipseEnd, eclipseStart } from './eclipse';
import type { Host } from './expedition';
import { inspectFrom, showPart } from '../dragonfly/inspection';
import { launch } from './flight';
import type { Aim, Place } from './model';
import { moonRates, type MoonRate } from './alignment';
import { cycleSeconds, resonant } from './resonance';
import { titanFloor } from './titan';
import { inletCoordinate, photographic } from './kraken';

// Stable IDs independent of the order of buttons in the lens picker.
const eclipseLenses = ['wide', 'natural', 'telephoto', 'telescope'] as const;

// Only explicit aids in a Galilean surface snapshot travel with the camera.
export type MoonDisplay = { meanSky?: boolean; localTide?: boolean };

type View = MoonDisplay & {
  ioForcing?: import('./ioForcing').IoForcing;
  tideSource?: import('./tideSource').TideSource;
  tidalArrows?: boolean;
  acceleration?: boolean;
  pullPair?: PullPair;
  fromPair?: PullPair;
  phases?: ReadonlyMap<string, number>;
  skyFrame?: SkyFrame;
  site?: import('./ioHeat').IoSite;
  eclipseTime?: number;
  aim: Aim;
  paused: boolean;
  seaTime?: number;
  rain?: boolean;
  phase?: number;
  lapElapsed?: number;
  callisto?: boolean;
  pace?: MoonRate;
  follow?: 'europa' | 'ganymede';
  insideIo?: boolean;
  reference?: boolean;
  circular?: boolean;
  portraitHeat?: boolean;
  heat?: boolean;
  light?: boolean;
};

// Coordinates are local simulation metres and angles. Build a clean URL
// without copying the source page's query, visitor location or session.
export function viewLink(origin: string, place: Place, view: View) {
  if (place.ringShadow) return new URL(shadowPath, origin).href;
  const { aim, phase } = view;
  const url = new URL('/', origin);
  const yaw = Math.atan2(Math.sin(aim.yaw), Math.cos(aim.yaw));
  const camera = [yaw, aim.pitch, aim.zoom];
  let values: number[];
  if (
    place.level === 'surface' &&
    place.feature === 'tycho' &&
    aim.eclipse &&
    view.eclipseTime !== undefined
  ) {
    url.searchParams.set('scene', 'eclipse');
    const time = Math.min(eclipseEnd, Math.max(eclipseStart, Math.round(view.eclipseTime)));
    values = [...camera, time, eclipseLenses.indexOf(aim.eclipse), Number(!!aim.manual)];
  } else if (place.level === 'surface' && galilean(place.moon) && !place.ioPass) {
    // Capture the local frame, never a viewer's location or a live flight.
    const eclipse = place.feature === 'europa-eclipse';
    if (!eclipse) {
      url.pathname = '/planets/jupiter/moons/' + place.moon;
      if (view.meanSky) url.searchParams.set('skySize','mean');
      if (view.localTide) url.searchParams.set('localTide','1');
    }
    url.searchParams.set('scene', eclipse ? 'europa-eclipse' : 'orbit');
    const cruise = aim.cruise;
    const phases = view.skyFrame?.encode();
    if (phases) url.searchParams.set('phases', phases);
    values = [...camera, Number(!!aim.manual), Number(!!phases || view.paused)];
    if (cruise) values.push(...cruise.orientation, cruise.height, cruise.clearance, cruise.tilt);
    if (phase !== undefined && phases && resonant(place.moon))
      values.push(phase, Number(!!view.circular), view.pace ?? 1);
  } else if (place.level === 'surface' && place.moon === 'titan') {
    const mare = !!aim.mare;
    const f = aim.cruise ?? launch('titan', mare);
    url.searchParams.set('scene', mare ? 'kraken' : 'titan');
    if (!mare && aim.dragonfly?.part) url.searchParams.set('part', aim.dragonfly.part);
    if (mare && view.rain) url.searchParams.set('rain','1');
    if (mare && photographic) url.searchParams.set('coast', '2');
    if (mare && !photographic) url.searchParams.set('look', 'classic');
    values = [
      ...camera,
      f.east,
      f.south,
      f.height,
      f.clearance,
      view.seaTime ?? 0,
      Number(view.paused),
      Number(!!aim.grounded || (!mare && !aim.cruise)),
      ...(!mare && aim.dragonfly
        ? [
            Math.atan2(Math.sin(aim.dragonfly.yaw), Math.cos(aim.dragonfly.yaw)),
            aim.dragonfly.elevation,
            aim.dragonfly.zoom,
          ]
        : []),
    ];
  } else if (
    phase !== undefined &&
    place.level === 'orbit' &&
    place.planet === 'jupiter' &&
    (!place.moon || resonant(place.moon))
  ) {
    if (view.tidalArrows && place.moon && resonant(place.moon)) {
      url.searchParams.set('pull', 'tides');
      if(view.tideSource?.target===place.moon) url.searchParams.set('tideSource',view.tideSource.source);
      if (view.fromPair && followsPull(view.fromPair, place.moon))
        url.searchParams.set('fromPair', view.fromPair);
    }
    if (view.pullPair && !place.moon && !place.feature) url.searchParams.set('pull',view.pullPair);
    if (view.acceleration && (readPull(url.searchParams.get('pull')) || url.searchParams.has('fromPair')))
      url.searchParams.set('quantity', 'acceleration');
    if (place.feature === 'tide-lineup' && view.portraitHeat) url.searchParams.set('jiram', 'map');
    if (place.moon==='io' && view.reference && view.insideIo && !view.heat) {
      url.searchParams.set('section','io');
      if (view.ioForcing && !view.circular) url.searchParams.set('forcing',
        view.ioForcing.driven === 'half' ? 'half' : (view.ioForcing.driven ? 'on-' : 'off-') + Math.round(view.ioForcing.fraction * 100000));
    }
    if (place.moon === 'io' && view.heat && view.site) url.searchParams.set('jiram', view.site.code);
    url.searchParams.set(
      'scene',
      place.feature === 'tide-lineup' ? 'tide-lineup' : place.moon === 'io' ? (view.reference ? 'io-flex' : 'io-heat') : 'resonance',
    );
    // Keep old, normal-speed links unchanged. The optional fields apply
    // only to a validated resonance snapshot, never to a live clock.
    if (view.pace && view.pace !== 1) url.searchParams.set('pace', String(view.pace));
    if (place.moon && place.moon !== 'io') url.searchParams.set('follow', place.moon);
    if (place.moon !== 'io' && view.reference) url.searchParams.set('outline', '1');
    values = [
      ...camera,
      aim.optical ?? 1,
      phase,
      Number(!!view.circular),
      Number(!!view.heat),
      Number(!!view.light),
    ];
  } else return;
  // Keep ordinary links unchanged. Preserve which side of an orbit
  // boundary was shared, even a fraction of a microsecond before it.
  if (view.lapElapsed !== undefined && phase !== undefined && place.planet === 'jupiter' && place.level === 'orbit') {
    const elapsed = Math.floor((view.lapElapsed + 1e-8) * 1e6) / 1e6;
    if (place.feature === 'tide-lineup') values.push(elapsed);
    else {
      url.searchParams.set('lap',String(elapsed));
      if (view.callisto && !place.moon) url.searchParams.set('compare','callisto');
    }
  }
  const data = [1, ...values.map((value) => Number(value.toFixed(6)))].join(',');
  url.searchParams.set('viewpoint', data);
  return url.href;
}

export function readView(start: Host['start'], search: string, moon?: string): View | undefined {
  if (start === 'europa-eclipse') {
    const site = readView('orbit', search, 'europa');
    return site?.phases && site.aim.cruise && site.phase === undefined ? site : undefined;
  }
  const params = new URLSearchParams(search);
  const data = params.get('viewpoint');
  if (data === null && start === 'titan' && params.get('part') === 'dragns') {
    // Story shortcut. Preserve the visitor's own camera on shared views.
    const cruise = { ...launch('titan'), east: 3, south: 6, height: 12, moving: false, tilt: 1 };
    const aim: Aim = { yaw: .28, pitch: 0, zoom: 1, cruise };
    const inspection = inspectFrom(aim);
    if (!inspection) return;
    aim.dragonfly = showPart(inspection, 'dragns');
    return { aim, seaTime: 18, paused: false };
  }
  if (!data || data.length > 200 || !/^1(?:,-?\d+(?:\.\d+)?)+$/.test(data)) return;
  const [, yaw, pitch, zoom, ...rest] = data.split(',').map(Number);
  if (
    Math.abs(yaw) > 3.141593 ||
    Math.abs(pitch) > (start === 'orbit' ? 2.1 : 2) ||
    !(zoom >= 0.023 && zoom <= 9)
  )
    return;
  const aim: Aim = { yaw, pitch, zoom };
  const flag = (n: number) => n === 0 || n === 1;
  if (start === 'orbit' && galilean(moon)) {
    const [manual, paused, x, y, z, w, height, clearance, tilt] = rest;
    if (!flag(manual) || !flag(paused) || zoom > 1.62) return;
    aim.manual = !!manual;
    const phases = readPhases(params.get('phases'));
    const surface: View = { aim, paused: !!phases || !!paused, phases };
    if (params.get('skySize')==='mean' && params.getAll('skySize').length===1) surface.meanSky = true;
    if (params.get('scene') === 'orbit' && params.getAll('localTide').length === 1 && params.get('localTide') === '1')
      surface.localTide = true;
    // Optional resonance suffix follows either a stationary or a flying site.
    if (rest.length === 5 || rest.length === 12) {
      const [phase, circular, speed] = rest.splice(-3);
      const pace = moonRates.find((rate) => rate === speed);
      if (!phases || !resonant(moon) || !pace || !flag(circular) || phase < 0 || phase > cycleSeconds) return;
      Object.assign(surface, { phase, circular: !!circular, pace });
    }
    if (rest.length === 2) return surface;
    if (
      rest.length !== 9 ||
      Math.abs(Math.hypot(x, y, z, w) - 1) > 0.000003 ||
      tilt < 0 ||
      tilt > 1 ||
      clearance < (moon === 'europa' ? 0.0004 : 0.0005) ||
      clearance > 0.018
    )
      return;
    const frame = new Quaternion(x, y, z, w).normalize();
    const site = new Vector3(0, 0, 1).applyQuaternion(frame);
    const floor = groundHeight(site, moon);
    const minimum = floor + (moon === 'europa' ? 0.00034 : 0.00046);
    if (height < minimum - 0.00001 || height > floor + 0.03) return;
    aim.cruise = {
      ...launch(moon),
      moving: false,
      orientation: frame.toArray(),
      height: Math.max(height, minimum),
      clearance,
      tilt,
    };
    return surface;
  }
  if (start === 'eclipse') {
    const [time, index, manual] = rest;
    const lens = eclipseLenses[index];
    if (
      rest.length !== 3 ||
      !lens ||
      !flag(manual) ||
      zoom > 1.62 ||
      !Number.isInteger(time) ||
      time < eclipseStart ||
      time > eclipseEnd
    )
      return;
    return {
      aim: { ...eclipseAim(lens), ...aim, manual: !!manual },
      eclipseTime: time,
      paused: true,
    };
  }
  if (start === 'titan' || start === 'kraken') {
    const [east, savedSouth, height, clearance, seaTime, paused, grounded] = rest;
    const mare = start === 'kraken';
    if (
      (rest.length !== 7 && (mare || rest.length !== 10)) ||
      zoom > 1.62 ||
      Math.max(Math.abs(east), Math.abs(savedSouth)) > 1e6 ||
      clearance < 1.65 ||
      clearance > 180 ||
      seaTime < 0 ||
      seaTime > 1e6 ||
      !flag(paused) ||
      !flag(grounded) ||
      (mare && grounded)
    )
      return;
    const south = mare && photographic && !params.has('coast') ? inletCoordinate(savedSouth) : savedSouth;
    const floor = titanFloor(east, south, mare);
    if (
      height < floor + 1.449 ||
      height > floor + 300 ||
      (grounded && Math.abs(height - floor - 1.65) > 0.001)
    )
      return;
    // Always arrive in a hover or on the ground. Never launch a recipient
    // into an ongoing descent or steer them toward an obstacle.
    const cruise = {
      ...launch('titan', mare),
      east,
      south,
      height,
      clearance,
      moving: false,
      tilt: grounded ? 0 : 1,
    };
    if (rest.length === 10) {
      const [angle, elevation, scale] = rest.slice(7);
      if (
        Math.abs(angle) > 3.141593 ||
        elevation < 0.09 ||
        elevation > 1.559 ||
        scale < 0.14 ||
        scale > 1.34 ||
        !inspectFrom({ ...aim, cruise })
      )
        return;
      aim.dragonfly = { yaw: angle, elevation, zoom: scale };
      const part = params.get('part');
      if (part === 'antenna' || part === 'rotors' || part === 'skids' || part === 'dragns') aim.dragonfly.part = part;
    }
    return { ...(mare && params.get('rain')==='1'?{rain:true}:{}),aim: { ...aim, mare, grounded: !!grounded, cruise }, seaTime, paused: !!paused };
  }
  if (start === 'tide-lineup' || start === 'resonance' || start === 'io-flex' || start === 'europa-flex' || start === 'ganymede-flex' || start === 'io-heat') {
    const [optical, phase, circular, heat, light, portraitElapsed] = rest;
    const lap = start === 'tide-lineup' ? null : params.get('lap');
    if (lap !== null && (!/^\d+(?:\.\d+)?$/.test(lap) || Number(lap)>cycleSeconds)) return;
    const lapElapsed = lap === null ? portraitElapsed : Number(lap);
    const counted = start === 'tide-lineup' && rest.length === 6;
    if (counted && (lapElapsed < 0 || lapElapsed > cycleSeconds)) return;
    if (
      (!counted && rest.length !== 5) ||
      optical < 0.023 ||
      optical > 1.62 ||
      phase < 0 ||
      phase > cycleSeconds ||
      ![circular, heat, light].every(flag)
    )
      return;
    const rate = params.get('pace');
    const moon = params.get('follow');
    const follow = start === 'resonance' && (moon === 'europa' || moon === 'ganymede') ? moon : undefined;
    const subject = start === 'io-flex' || start === 'io-heat' ? 'io'
      : start === 'europa-flex' ? 'europa' : start === 'ganymede-flex' ? 'ganymede' : follow;
    const fromPair = params.get('pull') === 'tides' ? readPull(params.get('fromPair')) : undefined;
    return {
      tideSource: params.get('pull')==='tides' ? readSource(subject,params.get('tideSource')) : undefined,
      ioForcing: start === 'io-flex' && params.get('section') === 'io' && !circular && !heat
        ? readForcing(params.get('forcing')) : undefined,
      fromPair: subject && followsPull(fromPair, subject) ? fromPair : undefined,
      lapElapsed,
      callisto: start === 'resonance' && !follow && lap !== null && params.get('compare') === 'callisto' || undefined,
      pace: moonRates.find((value) => String(value) === rate) ?? 1,
      follow,
      reference: start === 'io-flex' || start === 'europa-flex' || start === 'ganymede-flex' || (start === 'resonance' && params.get('outline') === '1'),
      aim: { ...aim, optical },
      phase,
      circular: !!circular,
      ...(start === 'tide-lineup' && params.get('jiram') === 'map' ? { portraitHeat: true } : {}),
      heat: !!heat,
      light: !!light,
      paused: true,
    };
  }
}
