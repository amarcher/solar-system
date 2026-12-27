import { isRiseBody } from '../astronomy/AstronomyService';
import { rockyWorld, type FlightPlanet } from '../features/pilot/rockyWorld';
import { cloudWorld } from '../features/pilot/cloudWorld';
import { mutualPullRequest } from '../features/pilot/pullGuide';
import { isSkyTurn, type SkyTurn } from '../features/pilot/galileanSky';
import { generalNews, newsTopic } from './newsTopic';
import { flightControl, type FlightControl } from '../features/pilot/flightControls';
import { alignmentCommand, isNamedStop, type OrbitPace, type AlignmentRequest } from '../features/pilot/alignment';
import { lensCommand, type LensRequest } from '../features/pilot/optics';
import type { Expedition } from '../features/pilot/expedition';

export type GuideRequest =
  OrbitPace | FlightControl | Expedition | 'discover' | 'unseen' | 'jupiter-horizon' | 'orbit' | 'return-site' | AlignmentRequest | LensRequest | 'transit-above' | 'transit-ice' | SkyTurn | 'look-parent' | 'return-dragonfly' | 'inspect-dragonfly' | 'shore' | 'touchdown' | 'fly' | 'hover' | 'pause' | 'play' | 'news' | 'circular' | 'eccentric';
export function nearbyRequest(message: string) {
  const text = message.toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(?:hey )?stella /, '').replace(/^(?:can|could|will|would) (?:you|we|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (/^show (?:me|us) (?:the|those|my) (?:choices|options)$/.test(text)) return true;
  if (/^show (?:me|us) where (?:i|we) can (?:go|visit|explore)$/.test(text)) return true;
  return /^(?:show(?: me| us)?|open|see|browse) (?:the )?(?:scenes|available scenes|scene gallery|nearby scenes|local scenes|scenes here|scenes for this (?:planet|moon|world)|scene choices)$/.test(text);
}

function globeCommand(message: string) {
  return message.toLowerCase().replace(/’/g, "'").replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ').trim().replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|will|would) (?:you|we|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
}

export function eclipseSideRequest(message: string, destination: 'earth' | 'tycho') {
  const command = globeCommand(message);
  const target = /^(?:(?:show(?: me| us)?|watch|see) (?:(?:the|this|that|the same) (?:lunar )?eclipse|it|this) from|(?:fly|go|take me|take us|go back|back|return) to|look from) (?:the )?(earth|moon|tycho(?: crater)?)$/.exec(command)?.[1];
  if (target === 'moon' && !command.includes('from')) return false;
  return !!target && (target === 'earth') === (destination === 'earth');
}

export function returnSkyRequest(message: string) {
  const command = globeCommand(message);
  return /^(?:take|fly|bring) (?:me|us) (?:back )?home$/.test(command) ||
    /^(?:(?:take|fly|bring) (?:me|us) back|go back|fly back|back|return) to (?:my|our|the|earth's) (?:local |night )?(?:sky|observing site|launch site)$/.test(command);
}

export function tonightRequest(message: string) {
  const command = globeCommand(message);
  const there = / (?:from|at|over) (?:there|that spot|the pin|the marked spot)$/.test(command);
  const words = command.replace(/ (?:from|at|over) (?:here|there|that spot|the pin|the marked spot)$/, '');
  if (/^(?:what(?:'s| is) (?:up|interesting|visible|worth seeing|in (?:my|the) sky)|what (?:can (?:i|we) see|should (?:i|we) look (?:for|at))) tonight$/.test(words))
    return {kind:'preview', there} as const;
  if (/^(?:show (?:me |us )?|see |look at )(?:tonight's (?:sky|highlight)|(?:my|the) (?:night )?sky tonight|what(?:'s| is) up tonight)$/.test(words))
    return {kind:'tonight', there} as const;
}

export function skyRequest(message: string) {
  const lens = lensCommand(message);
  if (lens) return { kind: 'lens', lens } as const;
  const command = globeCommand(message);
  if (/^(?:pause|stop|hold|freeze) (?:on |at )?(?:both|the two) shadows(?: on jupiter)?$/.test(command)) return {kind:'holdTwins'} as const;
  if (/^(?:show(?: me| us)?|watch|play|replay|find) (?:the |a |next )*(?:(?:both|two) shadows on jupiter|double shadow transit(?: on jupiter)?|io and europa(?:'s)? shadows(?: on jupiter)?)(?: from (?:here|earth))?$/.test(command)) return {kind:'twins'} as const;
  if (/^(?:show(?: me| us)?|watch|play|replay|find) (?:the |a |next )*(?:total lunar eclipse|lunar eclipse|blood moon)(?: from (?:here|earth))?$/.test(command)) return {kind:'lunar'} as const;
  if (/^(?:show(?: me| us)?|watch|play|replay|find) (?:the |an |a |next )*(?:io's shadow|io shadow transit|shadow of io)(?: (?:on|cross|crossing) jupiter)?$/.test(command)) return {kind:'shadow'} as const;
  if (/^(?:restore (?:my|the previous) (?:sky|time)|leave the shadow replay)$/.test(command)) return {kind:'restore'} as const;
  const rise = /^(when does|when will|where does|where will|what time does|what time will|watch|show(?: me| us)?|see|play|replay|jump to|skip to) ([a-z]+) (?:next )?ris(?:e|ing)(?: from here)?$/.exec(command);
  if (rise && rise[2] !== 'moon' && isRiseBody(rise[2])) {
    const kind = /^(when|where|what)/.test(rise[1]) ? 'planetRiseTime' : 'planetRise';
    return { kind, id: rise[2] } as const;
  }
  if (/^(?:when (?:is|does)|what time (?:is|does)|where (?:is|does|will)) (?:the )?(?:next )?moon ?rise(?: from here)?$/.test(command)) return {kind:'riseTime'} as const;
  if (/^(?:watch|show(?: me| us)?|play|replay|jump to|skip to|see) (?:the )?(?:next )?moon ?rise(?: from here)?$/.test(command)) return {kind:'rise'} as const;
  if (/^(?:jump|skip|go|fast forward) to (?:dusk|nightfall|dark)$/.test(command)) return { kind: 'dusk' } as const;
  if (/^(?:fly|take|launch|go) (?:me |us )?(?:there|to it)$/.test(command)) return { kind: 'launch' } as const;
  const tonight = tonightRequest(message);
  if (tonight && !tonight.there) return { kind: tonight.kind } as const;
  const match = /^(find|locate|point(?: (?:me|us|the camera))? (?:at|to|towards?)|look at|show(?: me| us)?) (?:the )?(sun|moon|io|europa|ganymede|callisto|mercury|venus|mars|jupiter|saturn|uranus|neptune|pluto|ceres)(?: (?:in (?:my|the|our) (?:night )?sky|right now|overhead))?$/.exec(command);
  if (match) return { kind: 'find', id: match[2] } as const;
}

// Names are required for a jump between worlds. Unqualified commands
// like “fly through the clouds” still belong to the focused world.
export function namedFlight(message: string): FlightPlanet | 'olympus' | undefined {
  const command = globeCommand(message);
  if (/^(?:fly|take|bring) (?:(?:me|us) )?(?:through|into|over|to) olympus mons(?: on mars)?$/.test(command))
    return 'olympus';
  if (/^(?:fly|take|bring) (?:(?:me|us) )?(?:through|into|over|to) (?:valles marineris|melas chasma)(?: on mars)?$/.test(command))
    return 'mars';
  const ground = /^(?:fly|take|bring) (?:(?:me|us) )?over (?:the (?:terrain|surface) of )?(mercury|venus|mars)(?:'s (?:terrain|surface))?$/.exec(command);
  if (rockyWorld(ground?.[1])) return ground[1];
  const clouds = /^(?:fly|take|bring) (?:(?:me|us) )?(?:through|over|into) (?:the )?(?:(jupiter|saturn|uranus|neptune)'s (?:clouds|cloud tops)|(?:clouds|cloud tops) (?:of|on) (jupiter|saturn|uranus|neptune))$/.exec(command);
  const giant = clouds?.[1] ?? clouds?.[2];
  if (cloudWorld(giant)) return giant;
}

export function terrainRequest(message: string, world?: string, atDock = true) {
  if (atDock && world === 'mars' &&
    /^(?:fly|take|bring) (?:(?:me|us) )?(?:through|into|over|to) (?:valles marineris|melas chasma)(?: on mars)?$/.test(globeCommand(message))) return 'fly';
  if (!rockyWorld(world)) return;
  const request = /^(?:fly|take) (?:(?:me|us) )?over (?:the (?:surface|terrain)(?: of (mercury|venus|mars))?|(mercury|venus|mars))$/.exec(globeCommand(message));
  if (request && (!request[1] || request[1] === world) && (!request[2] || request[2] === world)) return 'fly';
}

export function cloudRequest(message: string, world?: string) {
  if (!cloudWorld(world)) return;
  const request = /^(?:fly|take) (?:(?:me|us) )?(?:through|over|into) (?:the )?(?:(jupiter|saturn|uranus|neptune)'s )?(?:clouds|cloud tops)(?: (?:of|on) (jupiter|saturn|uranus|neptune))?$/.exec(globeCommand(message));
  if (request && (!request[1] || request[1] === world) && (!request[2] || request[2] === world)) return 'fly';
}

export type EarthRequest = 'earth-site' | 'earth-night' | 'earth-day';

export function earthRequest(message: string, focused: boolean): EarthRequest | undefined {
  const command = globeCommand(message);
  if (!focused && !/\bearth\b/.test(command)) return;
  const view = command.replace(/^(?:show(?: me| us)?|see|switch (?:back )?to|look at|take (?:me|us) (?:back )?to|go (?:back )?to) /, '');
  if (focused && /^(?:the )?(?:night )?sky (?:from|at|above|over) (?:here|there|that spot|the pin|the marked spot)$/.test(view))
    return 'earth-site';
  if (/^(?:earth (?:at night|after dark|by night)|(?:earth's |the )?(?:night ?side|dark side|city lights|night lights)(?: (?:of|on) earth)?)$/.test(view))
    return 'earth-night';
  if (/^(?:earth (?:by day|in daylight)|(?:earth's |the )?(?:day ?side|sunlit side)(?: of earth)?)$/.test(view))
    return 'earth-day';
}

export type TitanRequest = 'titan-infrared' | 'titan-haze';

// Keep wavelength requests separate from landing on Titan or viewing
// infrared measurements elsewhere (for example, the Juno map of Io).
export function titanRequest(message: string, focused: boolean): TitanRequest | undefined {
  const command = globeCommand(message);
  if (!focused && !/\btitan\b/.test(command)) return;
  if (/^(?:look|see|peer) (?:through|under|beneath) (?:titan's |the )?haze$/.test(command)) return 'titan-infrared';
  if (/^(?:bring|put) (?:titan's |the )?haze back$/.test(command)) return 'titan-haze';
  const subject = command.replace(/^(?:show(?: me| us)?|see|switch to|switch back to|go back to|look at|zoom in on|restore|use) /, '');
  if (subject === command && !focused) return;
  if (/^(?:what(?:'s| is) (?:beneath|under) (?:titan's |the )?haze|titan without (?:the |its )?haze)$/.test(subject) && subject !== command)
    return 'titan-infrared';
  const view = subject.replace(/^(?:the )?(?:titan(?:'s)? (?:in )?)?(?:the )?/, '').replace(/ (?:of|on) titan$/, '');
  if (/^(?:(?:cassini's |near[- ]?)?infrared(?: view| surface| surface map| map| image)?|surface in infrared)$/.test(view))
    return 'titan-infrared';
  if (/^(?:(?:orange |visible )?haze|visible light|natural colou?r)(?: view)?$/.test(view))
    return 'titan-haze';
}

export function orbitComparison(text: string) {
  const command = text
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '');
  if (
    /^(?:(?:show(?: me)?|compare|try|use|switch to) )?(?:the )?circular orbits?$/.test(command) ||
    /^make (?:the |their )?orbits? circular$/.test(command)
  )
    return 'circular';
  if (
    /^(?:(?:show(?: me)?|restore|use|switch to) )?(?:the )?(?:oval|eccentric|elliptical) orbits?$/.test(
      command,
    )
  )
    return 'eccentric';
}
export function guideRequest(message: string, immersive: boolean, parent?: string, transit = false): GuideRequest | undefined {
  const text = message
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  // Match only a complete invitation. “Never” and “before” in this
  // particular relative clause describe the destination, not a refusal.
  const command = text.replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:can|could|will|would) (?:you|we|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (/^(?:show (?:me|us) (?:something|a (?:place|scene)|somewhere)|take (?:me|us) somewhere|(?:see|visit) (?:something|somewhere|a (?:place|scene))) (?:new|(?:(?:i|we) (?:haven't|have not)|(?:i've|we've|i have|we have) never) (?:seen|visited|been(?: to)?)(?: before| yet)?)$/.test(command))
    return 'unseen';
  // Keep questions, refusals, quoted instructions and sequences from moving the camera.
  if (
    /\b(?:don't|dont|not|never|no|without|instead|rather|what if|said|says|then|after|before|if|later|could have|would happen)\b/.test(
      text,
    )
  )
    return;
  if (/^(?:surprise (?:me|us)|(?:show (?:me|us)|see) (?:something (?:amazing|cool|beautiful|incredible|different)|(?:another|the next) (?:scene|view|destination))|(?:another|next) scene)$/.test(command))
    return 'discover';
  if (command === 'moons in resonance' || mutualPullRequest(message)) return 'resonance';
  if (newsTopic(command) || generalNews(command)) return 'news';
  if (/^(?:compare (?:the )?(?:(?:moons'|moon|jupiter's moons'|tidal) )?(?:tides|flexing|tidal flexing)|(?:show (?:me|us)|compare) (?:the )?(?:three moons|moons|tides|io(?: and)? europa(?: and ganymede)?|europa and ganymede|io and ganymede) (?:flexing )?side by side|compare (?:the )?tides (?:on|of) (?:io and europa|europa and ganymede|io and ganymede|io europa and ganymede))$/.test(command)) return 'tide-lineup';
  const flex = /^(?:show (?:me|us)|watch|see|explore) (?:the )?(?:tides on (io|europa|ganymede)|(?:how )?jupiter (?:stretches|squeezes) (io|europa|ganymede)|(?:how )?(io|europa|ganymede)(?:'s tides| flex(?:es|ing)?| stretch(?:es|ing)?))$/.exec(command);
  if (flex) {
    const moon = flex[1] ?? flex[2] ?? flex[3];
    return moon === 'io' ? 'io-flex' : moon === 'europa' ? 'europa-flex' : 'ganymede-flex';
  }
  if (/^(?:show (?:me|us)|watch|see|explore) why io (?:has volcanoes|is volcanic)$/.test(command)) return 'io-flex';
  if (/^(?:show (?:me|us)|see|open|find|explore) (?:the )?(?:io(?:'s)? (?:hot ?spots|volcanoes|heat map)|(?:hot ?spots|volcanoes) on io)$/.test(command)) return 'io-heat';
  if (/^(?:show (?:me|us)|replay|watch|see) (?:the |an )?io(?:'s)? (?:transit|cross(?:ing)? (?:in front of )?jupiter)(?: from europa)?$/.test(command))
    return 'io-transit';
  if (/^(?:show (?:me|us)|watch|see|replay|open) (?:the |an? )?(?:europa eclipse|(?:solar )?eclipse (?:on|from) europa|io (?:eclips(?:e|ing)|block(?:ing)?|cover(?:ing)?) the sun(?: from europa)?)$/.test(command))
    return 'europa-eclipse';
  // Only a requested flight or named landscape should leave orbit.
  // Bare world names and requests to look from the current site stay local.
  const flight = /^(?:fly (?:me |us )?(?:over|across)|skim) (?:the )?(.+)$/.exec(command);
  const terrain = flight?.[1] ?? /^(?:explore|show (?:me|us)|see) (?:the )?(.+)$/.exec(command)?.[1];
  if (flight && /^(?:kraken mare|(?:titan's (?:methane |liquid methane )?|(?:liquid )?methane )(?:seas?|oceans?|waves))(?: on titan)?$/.test(flight[1]))
    return 'kraken';
  if (terrain) {
    if ((flight && terrain === 'io') || /^(?:io's (?:lava|volcanic plains|lava flows|surface|(?:volcanic )?plumes?)|(?:lava|volcanic plains|lava flows|surface|(?:volcanic )?plumes?) (?:of|on) io)$/.test(terrain)) return 'io-plains';
    if ((flight && terrain === 'ganymede') || /^(?:ganymede's (?:grooves|grooved ice|surface)|(?:grooves|grooved ice|surface) (?:of|on) ganymede)$/.test(terrain)) return 'ganymede-grooves';
    if ((flight && terrain === 'callisto') || /^(?:callisto's (?:impact basin|craters|surface)|(?:impact basin|craters|surface) (?:of|on) callisto)$/.test(terrain)) return 'callisto-basin';
  }
  if (!immersive && /^(?:explore (?:this orbit|orbit (?:and|&) sky)|open (?:the )?orbit view|orbit (?:this (?:planet|moon)|this world))$/.test(command)) return 'orbit';
  const alignment = alignmentCommand(command);
  if (isNamedStop(alignment) && /^(?:show|align|watch|see|pause|stop|skip|go|freeze)\b/.test(command)) return alignment;
  // In flight, keep the existing approach to the parked craft.
  if (/^land (?:beside|near|next to) (?:the )?(?:parked )?dragonfly(?: rotorcraft)?(?: on titan)?$/.test(command))
    return immersive ? 'return-dragonfly' : 'titan';
  if (immersive) {
    if (/^(?:find|mark|choose|pick|show)(?: me| us)? (?:a |the )?(?:spot|site|place) (?:with jupiter on the horizon|where jupiter (?:is |sits )?on the horizon)$/.test(command))
      return 'jupiter-horizon';
    if (/^(?:(?:bring|take|fly|guide) (?:me|us) (?:back )?to|return to|fly (?:back )?to|back to) (?:the )?(?:parked )?dragonfly(?: rotorcraft)?$/.test(command)) return 'return-dragonfly';
    if (/^(?:(?:inspect|circle|orbit|look around|zoom in on|take a closer look at|look closely at) (?:the )?dragonfly(?: rotorcraft)?|show (?:me|us) dragonfly up close)$/.test(command)) return 'inspect-dragonfly';
    if (transit) {
      if (/^(?:show (?:me |us )?|see |watch )(?:this|it|the (?:io )?transit|the (?:europa )?eclipse|the shadow) from (?:above|orbit)$/.test(command))
        return 'transit-above';
      if (/^(?:go back|back|return|take (?:me|us) back) to (?:the ice|europa(?:'s surface)?)$/.test(command))
        return 'transit-ice';
    }
    if (/^(?:(?:show (?:me|us)|see|watch|look at) (?:this|that|it|the view) from (?:orbit|above)|(?:go|fly|pull|take (?:me|us)|bring (?:me|us)) (?:back )?(?:up )?to orbit|return to orbit|ascend to orbit)$/.test(command))
      return 'orbit';
    if (/^(?:(?:go |fly |take (?:me|us) |bring (?:me|us) )?back|return) (?:down )?to (?:my spot|our spot|the same spot|the surface|where (?:i was|we were)(?: standing)?)$/.test(command))
      return 'return-site';
    const look = /^(?:look (?:back )?(?:at|toward|towards)|face|turn (?:back )?(?:to|toward|towards)|show (?:me|us)) (?:the )?(jupiter|earth)(?: from here)?$/.exec(command);
    if (look && look[1] === parent) return 'look-parent';
    if (parent==='jupiter') {
      const moon=/^(?:look (?:back )?(?:at|toward|towards)|face|turn (?:back )?(?:to|toward|towards)|show (?:me|us)) (io|europa|ganymede|callisto)(?: from here)?$/.exec(command);
      const turn = moon && 'look-' + moon[1];
      if (isSkyTurn(turn)) return turn;
    }
    if (/^(?:(?:take|bring|fly) (?:me|us) to|fly to|approach|show (?:me|us)|look at) (?:a |the |that |nearest |the nearest )?(?:bank|shore|shoreline|waterline|coast|coastline)$/.test(command))return 'shore';
    if (/^(?:(?:play|watch|show (?:me|us)) (?:it |this |the moons )?(?:at |in )?)?(?:half speed|slow motion)$/.test(command))
      return 'half-speed';
    if (/^(?:(?:back to|restore|return to|play at) )?(?:normal|regular) speed$/.test(command))
      return 'normal-speed';
    if (/^(?:play (?:it )?at )?(?:double|twice normal) speed$/.test(command)) return 'double-speed';
    if (/^slow (?:the moons|the orbits) down$/.test(command)) return 'moons-slower';
    if (/^speed (?:the moons|the orbits) up$/.test(command)) return 'moons-faster';
    if (/^slow (?:this|it) down$/.test(command)) return 'slower';
    if (/^speed (?:this|it) up$/.test(command)) return 'faster';
    const control = flightControl(command);
    if (control) return control;
    const lens = lensCommand(command);
    if (lens) return lens;
    if (alignment) return alignment;
    const compare = orbitComparison(command);
    if (compare) return compare;
    if (/^(?:take off|fly|start flying|fly (?:over|across) (?:the )?(?:waves|sea|dunes|ice))$/.test(command))
      return 'fly';
    if (/^(?:land here|touch down|set (?:me|us) down(?: here)?)$/.test(command)) return 'touchdown';
    if (/^(?:hover|stop flying|hold position)$/.test(command)) return 'hover';
    if (/^(?:pause|freeze)(?: (?:time|motion|the scene|there|here|the moons))?$/.test(command)) return 'pause';
    if (/^(?:play|resume|continue)(?: (?:time|motion|the scene|the moons))?$/.test(command)) return 'play';
  }
  if (
    !/^(?:let's |lets |i(?:'d| would) (?:like|love) to |i want to )?(?:show|see|look at|visit|go to|take (?:me|us) to|fly (?:me |us )?to|land on|land (?:me|us) on|explore|watch|demonstrate)\b/.test(
      command,
    )
  )
    return;
  if (/\b(?:jupiter from (?:the surface of )?europa|europa'?s (?:icy )?(?:surface|ice|ridges)|(?:the )?(?:surface of|ice on) europa|land (?:me |us )?on europa)$/.test(command))
    return 'europa';
  if (
    !/\b(?:next|last|today|tonight|upcoming|future|live|[12]\d{3})\b/.test(command) &&
    /\b(?:lunar eclipse|eclipse (?:from|at|on) (?:the )?(?:moon|tycho)(?: crater)?|tycho(?: crater)? eclipse)$/.test(command)
  ) return 'eclipse';
  if (
    /\b(?:kraken mare|titan'?s (?:methane |liquid methane )?(?:seas?|oceans?|waves)|(?:methane |liquid methane )(?:waves|seas?|oceans?)|(?:waves|seas?|oceans?) on titan)\b/.test(
      command,
    )
  )
    return 'kraken';
  if (
    /\b(?:dragonfly|titan'?s dunes|dunes on titan|surface of titan|titan'?s surface|land (?:me |us )?on titan)\b/.test(
      command,
    )
  )
    return 'titan';
  if (
    /\b(?:resonance|tidal heating|jupiter'?s (?:moon )?tides|(?:io|europa|jupiter)\b.*\b(?:tides|flex|tug|stretch))\b/.test(
      command,
    )
  )
    return 'resonance';
  return;
}

// A named world in a fact question is not a navigation request. Allow
// explicit action clauses and leave ambiguous phrasing to the guide.
export function keepView(message: string) {
  const text = message.toLowerCase().replace(/’/g, "'").trim()
    .replace(/^(?:hey )?stella[, ]+/, '').replace(/^please /, '');
  if (/^(?:don't|do not|never) (?:surprise|take|move|fly|land|go|show|switch|zoom|change|navigate|leave)\b/.test(text))
    return true;
  if (/\b(?:and |then |can you |could you )(?:take|move|fly|land|go|show|switch|zoom|change|navigate|open|visit)\b/.test(text))
    return false;
  return /^(?:why\b|how (?:big|small|hot|cold|far|fast|long|many|much|old|deep|thick|wide|heavy|large|does|do|did|is|are|can|would)\b|what(?:'s| is| are| makes| causes| happens| would| does| did)\b|(?:can you |could you )?(?:tell (?:me|us) about|explain|describe)\b|(?:is|are|did|does|do|has|have|was|were)\b)/.test(text);
}

// One transcript can also cause the remote agent to call an older navigation
// tool. A late fallback must not pull the visitor out of the requested scene.
export function createTurnGuard() {
  type Request = 'planet-flight' | 'sky-action' | 'nearby' | GuideRequest | EarthRequest | TitanRequest | 'controls' | 'atlas' | 'stay';
  let intercepted: Request | undefined;
  return {
    begin(request?: Request) {
      intercepted = request;
    },
    holding() { return intercepted === 'stay'; },
    duplicate(name: string) {
      if (!intercepted) return false;
      if (intercepted === 'planet-flight' || intercepted === 'sky-action') return true;
      if (intercepted === 'earth-site' || intercepted === 'earth-night' || intercepted === 'earth-day') return true;
      if (intercepted === 'titan-infrared' || intercepted === 'titan-haze') return true;
      if (intercepted === 'nearby' || intercepted === 'discover' || intercepted === 'unseen') return true;
      // Publication filters and report questions never seek the Orrery or
      // open a second view, even when an older hosted tool arrives late.
      if (intercepted === 'news' || intercepted === 'atlas') return name !== 'get_astronomy_news';
      if (intercepted === 'stay') return name !== 'get_astronomy_news';
      if ((intercepted==='orbit' || intercepted==='return-site' || intercepted==='transit-ice' || intercepted==='look-behind') && name==='go_back') return true;
      return [
        'navigate_to_sun',
        'navigate_to_planet',
        'navigate_to_moon',
        'switch_view_mode',
        'explore_scene',
        'set_time_speed',
        'set_earth_tides',
      ].includes(name);
    },
  };
}
export const guideBrief =
  'From the system overview or Jupiter, offer “Show me a double eclipse” to play the July 2027 Io and Europa sequence. Wait for the app before describing the view. '+
  'From Explore or the Orrery, “What’s up tonight?” checks the selected Earth site without moving. “Show me tonight’s sky” enters Sky. The default site is Greenwich. Never assume it is the visitor’s location. For recent reports, offer “any news about Mars?” or another named subject. Keep the current view for fact questions or mentions of a world. Only move on request. On this device explicit visitor requests can open scenes directly. Offer “send a signal to Voyager” for a one-light-day radio trip. Offer “show me Curiosity’s panorama” or “show me Singing Canyon” for Mars through the eyes of Curiosity or Perseverance. Offer “show me Bennu” to explore the OSIRIS-REx laser model. On request “Find Loki Patera” or “Find Pele on Io” opens the Juno measurements. For an undecided visitor offer “surprise me”. For a fresh stop offer “show me something I haven’t seen before”. This checks only the current page visit. Offer “Show me Titan in infrared” or “Show me Titan’s haze” for the same globe in different wavelengths. Offer “Show me Jupiter from Europa”, “Land on Titan”, “Show me Kraken Mare”, “Show me Io and Europa lining up”, “Show me the eclipse from the Moon”, or “Space news”. You can also locate the Orion Nebula, Northern Coalsack in Cygnus, southern Coalsack and Galactic center on a star map by inviting the visitor to say “Find the Orion Nebula”. From a surface offer “show me this from orbit” and after pulling back offer “take me back to my spot” when confirmed available. During an immersive flight offer “get closer”, “zoom out”, “panoramic”, “natural”, “telephoto” or “telescope”. Wait for the visitor. If the screen changes, guide what is now visible. Do not navigate a second time. Never claim a scene opened before the app confirms it.';
