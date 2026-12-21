import { rockyWorld } from './rockyWorld';
import { cloudWorld } from './cloudWorld';
import { galilean, isSkyTurn, skyTargets } from './galileanSky';
import {nearLander} from './titan';
import { isFlightControl } from './flightControls';
import { isAlignment, isOrbitPace } from './alignment';
import { isLensRequest } from './optics';
import type { Pilot } from './model';
import type { Expedition } from './expedition';
import type { GuideRequest } from '../../voice/guideRequests';

// Bare subjects are shorthand only in the one-shot command box. A
// mention in a live conversation should never change scenes on its own.
export function commandShortcut(text: string): GuideRequest | undefined {
  const phrase = text
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^please /, '');
  if (
    /^(?:show (?:me|us) (?:the )?|fly over (?:the )?)?(?:kraken(?: mare)?|(?:methane )?(?:waves|seas?|oceans?)|titan['’]?s (?:seas?|oceans?))$/.test(
      phrase,
    )
  )
    return 'kraken';
  if (/^(?:(?:show me|fly over) (?:the )?)?(?:dunes|dragonfly|titan['’]?s dunes)$/.test(phrase))
    return 'titan';
  if (/^(?:resonance|jupiter['’]?s tides|tidal heating)$/.test(phrase)) return 'resonance';
  if (phrase === 'europa ice') return 'europa';
  if (phrase === 'land') return 'touchdown';
  if (/^what['’]?s new$/.test(phrase)) return 'news';
}

// Shared by the command box, browser dictation and Stella's client tools.
// Dispatch only against the current pilot so a site is never guessed.
export function runFlightAction(pilot: Pilot, action: Exclude<GuideRequest, Expedition | 'news' | 'discover' | 'unseen'>): string {
  const place = pilot.place;
  if(action==='jupiter-horizon') return pilot.markHorizon?.() ?? 'First focus a Galilean moon in ordinary orbit view.';
  if (action === 'orbit' || action === 'return-site')
    return pilot.siteView?.(action) ?? 'No surface viewpoint is available here.';
  const orbitSpeed = pilot.alignmentClock ?? (pilot.aim?.cruise?.moving ? undefined : pilot.surfaceClock);
  if (isOrbitPace(action) || (orbitSpeed && (action === 'slower' || action === 'faster')))
    return (pilot.alignmentClock ?? pilot.surfaceClock)?.setPace(action) ?? 'Open Jupiter’s orbital resonance scene first.';
  if (isFlightControl(action)) return pilot.flightControl?.(action) ?? 'Start a free flight first.';
  if (isLensRequest(action)) return pilot.frame?.(action) ?? 'Lens controls are unavailable here.';
  if (isAlignment(action)) return pilot.align?.(action) ?? 'Open Jupiter’s orbital resonance scene first.';
  if (action === 'transit-above' || action === 'transit-ice') {
    if (place.feature !== 'io-transit' && place.feature !== 'europa-eclipse') return 'Open the Io transit or Europa eclipse first.';
    const above = action === 'transit-above';
    if (above === (place.level === 'orbit')) return 'Already at that viewpoint.';
    pilot.send(above ? 'up' : 'back');
    return above
      ? 'Pulling back from the ice during this passage.'
      : 'Returning to the same observer on Europa.';
  }
  if(action==='return-dragonfly')return pilot.returnDragonfly?.()??'Open Titan first.';
  if(action==='inspect-dragonfly')return pilot.inspectDragonfly?.()??'Land on Titan first.';
  if (isSkyTurn(action)) return pilot.lookParent?.(skyTargets[action]) ?? 'Choose a site on a Galilean moon first.';
  if (action === 'look-parent')
    return pilot.lookParent?.() ?? 'Choose an untimed site on a Galilean moon or the Moon first.';
  if (action === 'shore') {
    if (!pilot.shore) return 'Open Kraken Mare first.';
    return pilot.shore() ?? 'Requested a shoreline hover. Wait for the scene update.';
  }
  if (action === 'touchdown') {
    if (place.level === 'orbit' && !place.moon && rockyWorld(place.planet) && pilot.landingTarget?.id === place.planet) {
      pilot.send('land', pilot.landingTarget);
      return 'Descending toward the selected terrain.';
    }
    if (place.level === 'orbit' && !place.moon && cloudWorld(place.planet) && pilot.landingTarget?.id === place.planet) {
      pilot.send('land', pilot.landingTarget);
      return 'Descending to the cloud tops. There is no solid landing surface here.';
    }
    const { aim, landingTarget } = pilot;
    if (place.level === 'orbit' && (galilean(place.moon) || place.moon === 'moon')) {
      if (!landingTarget?.site || landingTarget.id !== place.moon)
        return 'Tap a spot on the globe first, then say “land here”.';
      pilot.send('land', landingTarget);
      return (
        'Descending to the selected site on ' + landingTarget.name + '. Wait for the local horizon update.'
      );
    }
    if (place.level === 'surface' && (galilean(place.moon) || place.moon === 'moon'))
      return 'Already in surface view. Return to orbit to choose another landing site.';
    if (place.level !== 'surface' || place.moon !== 'titan')
      return 'Select a spot on a Galilean moon or the Moon in orbit view, or fly over Titan’s dunes first.';
    if (aim.mare) return 'Choose Titan’s dunes first. The sea has no landing pad.';
    if (!aim.cruise || aim.grounded) return 'Already on the ground.';
    pilot.send('land', { kind: 'moon', id: 'titan', name: 'Titan' });
    if(nearLander(aim.cruise.east,aim.cruise.south))return 'Hovering over Dragonfly. Fly clear of the vehicle before landing.';
    return 'Setting down at the current position on the illustrated dunes.';
  }
  if (action === 'circular' || action === 'eccentric') {
    if (!pilot.resonance || place.planet !== 'jupiter' || place.level !== 'orbit' || !pilot.compareShape)
      return 'Open Jupiter’s orbital resonance scene first.';
    pilot.compareShape(action === 'circular');
    return action === 'circular'
      ? 'Comparing circular orbits with steady tidal bulges.'
      : 'Restoring the exaggerated eccentric orbits and changing tidal bulges.';
  }
  if (action === 'fly' || action === 'hover') {
    if (rockyWorld(place.planet) && (place.level === 'sky' ||
        (action === 'fly' && place.level === 'orbit' && !place.moon && !place.feature))) {
      pilot.send(action);
      return action === 'fly' ? 'Requested terrain flight.' : 'Requested hover.';
    }
    if (action === 'fly' && place.level === 'orbit' && !place.moon && !place.feature && cloudWorld(place.planet)) {
      pilot.send('fly');
      return 'Descending toward the illustrated cloud layer.';
    }
    if (place.level === 'sky' && cloudWorld(place.planet)) {
      pilot.send(action);
      return action === 'fly' ? 'Flying through the illustrated clouds.' : 'Hovering in the atmosphere.';
    }
    const lunar = place.moon === 'moon' && !pilot.aim.dated && !pilot.aim.sunrise;
    if (place.level !== 'surface' || (!lunar && place.moon !== 'titan' && !galilean(place.moon)))
      return 'Open a Galilean moon, Titan or the Moon’s free-flight surface first.';
  }
  pilot.send(action);
  return 'Requested ' + action + ' in the current illustration.';
}
