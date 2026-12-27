import { pairRequest } from '../astronomy/moonPair';
import { beltRequest, beltStory, nextBelt, noBelt } from '../astronomy/twilight';
import {
  getHorizontalPosition,
  getMoonIllumination,
  isReady,
  isRiseBody,
  type RiseBody,
  nextDarkSky,
  skyNightAltitude,
} from '../astronomy/AstronomyService';
import {
  isDiscPlanet,
  planetDisc,
  discRadius,
  isSatellite,
  jovianLightTravel,
  skyDirection,
} from '../astronomy/telescope';
import { compassPoint, type SkyBody } from '../astronomy/skyFinder';
import type { ObserverLocation } from '../astronomy/types';
import type { ShadowCommand, ShadowResult } from '../hooks/useSkyShadow';
import type { LensRequest } from '../features/pilot/optics';
import { riseWindow } from '../astronomy/skyRise';
import { DEFAULT_OBSERVER } from '../astronomy/types';
import { skyRequest, tonightRequest } from './guideRequests';

interface Actions {
  shadow(command: ShadowCommand, target?: RiseBody): ShadowResult;
  find(body: SkyBody): void;
  dusk(date: Date, opposite?: boolean): void;
  launch(id: string): void;
  clear(): void;
  lens(request: LensRequest): void;
}

function describe(body: SkyBody) {
  return body.name + ' ' + Math.round(body.altitude) + '° up ' + compassPoint(body.azimuth);
}

// Use the same apparent horizontal coordinates as the rendered markers.
// A close pair on the sky need not be close in space.
function closestPair(bodies: SkyBody[]) {
  const rad = Math.PI / 180;
  const hav = (angle: number) => Math.sin((angle * rad) / 2) ** 2;
  let best: { a: SkyBody; b: SkyBody; degrees: number } | undefined;
  for (const [index, a] of bodies.entries()) {
    for (const b of bodies.slice(index + 1)) {
      const h =
        hav(a.altitude - b.altitude) +
        Math.cos(a.altitude * rad) * Math.cos(b.altitude * rad) * hav(a.azimuth - b.azimuth);
      const degrees = (2 * Math.asin(Math.sqrt(Math.min(1, h)))) / rad;
      if (degrees <= 5 && (!best || degrees < best.degrees)) best = { a, b, degrees };
    }
  }
  return best;
}

export function lightReading(message: string, date: Date, observer: ObserverLocation, focus?: string | null) {
  if (!isReady()) return;
  const text = message
    .toLowerCase()
    .replace(/[.,?!]/g, ' ')
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '');
  const named = /\b(jupiter|io|europa|ganymede|callisto)\b/.exec(text)?.[1];
  const id = named ?? focus;
  if (!id || (id !== 'jupiter' && !isSatellite(id))) return;
  if (
    !/^(?:how old is (?:this|that|the) light|how old is the light (?:from|of) (?:jupiter|io|europa|ganymede|callisto)|how long (?:does|did) (?:the )?light (?:from (?:jupiter|io|europa|ganymede|callisto) )?take to (?:reach (?:us|earth)|get here)|why did (?:it|io|europa|ganymede|callisto) (?:move|shift)(?: between views)?|how far did (?:it|io|europa|ganymede|callisto) move (?:while|as) (?:its |the )?light travel(?:l)?ed)$/.test(
      text,
    )
  )
    return;
  const moon = id === 'jupiter' ? 'io' : id;
  const { minutes, degrees } = jovianLightTravel(date, observer, moon);
  const name = moon[0].toUpperCase() + moon.slice(1);
  return (
    'Stay in this view. At the selected time light from the Jupiter system takes about ' +
    Math.round(minutes) +
    ' minutes to reach Earth. In that time ' +
    name +
    ' moves about ' +
    degrees.toFixed(1) +
    ' degrees around Jupiter. Sky shows the earlier light. The Orrery shows the moons at the selected instant. This is orbital motion around Jupiter. Camera angle and compressed spacing also change between views.'
  );
}

export function guideSky(
  message: string,
  now: Date,
  observer: ObserverLocation,
  selected: string | null,
  actions: Actions,
) {
  const belt = beltRequest(message);
  if (belt === 'explain') return beltStory;
  if (belt) {
    if (!isReady()) return 'Sky positions are loading. Try again shortly.';
    const at = nextBelt(now, observer, belt);
    if (!at) return noBelt;
    actions.dusk(at, true);
    return 'Looking opposite the Sun at ' + belt + ', paused. ' + beltStory;
  }
  if (pairRequest(message)) return actions.shadow('pair').message;
  const reading = lightReading(message, now, observer, selected);
  if (reading) return reading;
  const request = skyRequest(message);
  if (!request) return;
  if (!isReady()) return 'Sky positions are loading. Stay here and try again shortly.';
  if (request.kind === 'planetRise') return actions.shadow('rise', request.id).message;
  if (request.kind === 'planetRiseTime') {
    const event = riseWindow(now, observer, request.id);
    return event ? event.description + ' Stay here. Offer “watch ' + request.id[0].toUpperCase() + request.id.slice(1) + ' rise”.'
      : 'No rise found for ' + request.id + ' here in the next 32 days.';
  }
  if (request.kind === 'riseTime') {
    const event = riseWindow(now, observer);
    return event ? event.description + ' Stay here. Offer “watch moonrise”.' : 'No moonrise found here in the next 32 days.';
  }
  if (request.kind === 'rise' || request.kind === 'shadow' || request.kind === 'twins' || request.kind === 'holdTwins' || request.kind === 'lunar' || request.kind === 'restore')
    return actions.shadow(request.kind).message;
  if (request.kind === 'lens') {
    actions.lens(request.lens);
    if (request.lens === 'telescope' && isDiscPlanet(selected)) {
      const body = planetDisc(selected, now, observer);
      const name = selected[0].toUpperCase() + selected.slice(1);
      const arcsec = (2 * 3600 * 180 * Math.asin(body.radius)) / Math.PI;
      return (
        'Adjusting the simulated Sky lens. Stay on Earth. ' +
        name +
        ' spans about ' +
        arcsec.toFixed(1) +
        ' arcseconds and ' +
        (body.fraction * 100).toFixed(1) +
        '% of its disc is sunlit at this site and time. ' +
        (selected === 'venus'
          ? 'The clouds are illustrated. The surface is hidden. '
          : 'The map is static. ') +
        (selected === 'venus' || selected === 'mercury'
          ? 'Like the Moon it shows phases. Its lit side faces the Sun. '
          : '') +
        'This is a simulation. Offer “panoramic” to return.'
      );
    }
    if (request.lens === 'telescope' && selected === 'moon') {
      const size = (360 * Math.asin(discRadius('moon', now, observer))) / Math.PI;
      return (
        'Adjusting the simulated Sky lens. The Moon spans about ' +
        size.toFixed(2) +
        ' degrees at this site and time. Its tilt follows the local horizon. Libration lets us peek around different edges as we watch over a month. The surface map has fixed shading. Stay in Sky.'
      );
    }
    return 'Adjusting the simulated Sky lens. Stay on Earth. At telescope zoom Jupiter and Saturn have illustrated discs. Their rings or moons may be out of frame or hidden. Select Mercury, Venus, Mars, Uranus or Neptune to resolve its disc. Offer “panoramic” for the wide view.';
  }
  if (request.kind === 'launch' || request.kind === 'find') {
    const id = request.kind === 'launch' ? selected : request.id;
    if (!id) return 'No marker selected. Ask which object to find. Stay in Sky.';
    if (id === 'ceres') {
      actions.clear();
      return 'Ceres has no Sky marker. Stay here and offer the Orrery.';
    }
    const body = { id, name: id[0].toUpperCase() + id.slice(1), ...skyDirection(id, now, observer) };
    if (body.altitude <= 0) {
      actions.clear();
      const event = isRiseBody(id) ? riseWindow(now, observer, id) : null;
      return body.name + ' is at or below the horizon at the selected site and time. Stay here. No launch.' +
        (event ? ' ' + event.description + ' Offer “watch ' + body.name + ' rise”.' : '');
    }
    if (body.hidden) {
      actions.clear();
      return (
        body.name +
        ' is hidden by Jupiter’s modeled disc in Sky. Stay here and offer Jupiter. Do not infer an actual occultation.'
      );
    }
    if (request.kind === 'launch') {
      actions.launch(id);
      return 'Leaving Sky for ' + body.name + ' in the Orrery. Wait for the scene update.';
    }
    actions.find(body);
    if (isSatellite(id))
      return (
        'Aiming the telescope at ' +
        body.name +
        ', a moon of Jupiter, from Earth. Stay in Sky and offer “fly there”.'
      );
    return 'Aiming the simulated sky toward ' + describe(body) + '. Stay on Earth. Offer “fly there”.';
  }

  const plan = tonightPlan(now, observer);
  if (typeof plan === 'string') return plan;
  const {dark,at,summary,target} = plan;
  if (request.kind === 'dusk') {
    if (dark) return 'It is already dark here at the selected time. No clock change.';
    actions.dusk(at);
    return 'Paused at dusk, ' + at.toISOString() + '. Looking toward the evening horizon.';
  }

  if (request.kind === 'preview') return summary + ' No view or time change. Offer “show me tonight’s sky”.';
  if (!dark) actions.dusk(at);
  if (!target) {
    actions.clear();
    return summary + ' Stay in Sky. No target selected.';
  }
  actions.find(target);
  return summary + ' Aiming at ' + target.name + ' from Earth. Offer “fly there”.';
}

export function tonightPlan(now: Date, observer: ObserverLocation) {
  if (!isReady()) return 'Sky positions are loading. Try again shortly.';
  const place = (id: string, at: Date): SkyBody => ({
    id,
    name: id[0].toUpperCase() + id.slice(1),
    ...getHorizontalPosition(id, at, observer),
  });
  const dark = place('sun', now).altitude <= skyNightAltitude + 0.001;
  const at = dark ? now : nextDarkSky(now, observer);
  if (!at)
    return 'The Sun does not reach 12° below the horizon here in the next 24 simulated hours. Keep this time.';
  // A short list for unaided viewing. Prefer a well-placed planet over a
  // nearly new Moon or a marker grazing the simulated horizon.
  const lit = getMoonIllumination(at);
  const candidates = ['venus', 'jupiter', 'saturn', 'mars', 'mercury', 'moon']
    .map((id) => place(id, at))
    .filter((body) => body.altitude >= 10 && (body.id !== 'moon' || lit >= 0.08));
  const pair = closestPair(candidates);
  const target = pair?.a ?? candidates[0];
  const highlight = pair
    ? ` Highlight ${pair.a.name} and ${pair.b.name}, ${pair.degrees.toFixed(2)}° apart in the simulated sky. This is apparent separation only. Offer “telescope” after aiming for a narrower view.`
    : '';
  const summary =
    (dark ? 'At the current simulation time ' : 'At the next simulated dusk ') +
    at.toISOString() +
    (target
      ? ', suggested targets at least 10° up: ' + candidates.map(describe).join(', ') + '.'
      : ', no bright planet or substantially lit Moon in our shortlist is 10° up. Suggest exploring the stars.') +
    highlight +
    ' Actual visibility depends on local conditions.';
  return {dark,at,summary,target};
}

// An accelerated Orrery can be years away from tonight. Only a direct
// request to see the sky may borrow the clock or leave the current world.
export function tonightFromSpace(
  message: string, now: Date, observer: ObserverLocation, marked: ObserverLocation | null,
  show: (at: Date, dark: boolean, target?: SkyBody) => void,
) {
  const request = tonightRequest(message);
  if (!request) return;
  if (request.there && !marked) return 'Tap a spot on Earth first. Stay here.';
  const site = marked ?? observer;
  const location = marked ? 'Using the marked spot on Earth. ' : site === DEFAULT_OBSERVER
    ? 'Using the default site in Greenwich. Say this explicitly. The visitor can choose their location with the pin in Sky. '
    : 'Using the selected observing site on Earth. ';
  const plan = tonightPlan(now, site);
  if (typeof plan === 'string') return location + plan;
  const {at,dark,summary,target} = plan;
  if (request.kind === 'preview') return location + summary + ' No view or time change. Offer “show me tonight’s sky”.';
  show(at, dark, target);
  return location + summary + (target ? ' Aiming at ' + target.name + ' from Earth. Offer “fly there”.'
    : ' Opening Sky for the stars. No planet selected.');
}
