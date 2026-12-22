import type { Expedition } from '../features/pilot/expedition';

// Follow the visible scene, including after manual navigation and Back.
// A visitor chooses each step. There is no timer or saved tour position.
const routes: Record<'screen' | 'vr' | 'ar', readonly Expedition[]> = {
  screen: ['kraken', 'titan', 'europa', 'io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'europa-flex', 'ganymede-flex', 'io-heat', 'io-plains', 'ganymede-grooves', 'callisto-basin', 'eclipse'],
  vr: ['kraken', 'titan', 'europa', 'io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat', 'io-plains', 'europa-flex', 'ganymede-flex', 'ganymede-grooves', 'callisto-basin'],
  ar: ['io-transit', 'europa-eclipse', 'resonance', 'tide-lineup', 'io-flex', 'io-heat', 'europa-flex', 'ganymede-flex'],
};

export function nextDiscovery(
  platform: keyof typeof routes,
  current?: Expedition,
  world?: string,
): Expedition {
  const route = routes[platform];
  if (current && route.includes(current)) return route[(route.indexOf(current) + 1) % route.length];
  if (platform !== 'ar') {
    if (platform === 'screen' && (world === 'moon' || world === 'earth')) return 'eclipse';
    if (world === 'ganymede') return 'ganymede-grooves';
    if (world === 'callisto') return 'callisto-basin';
    if (world === 'europa') return 'europa';
  }
  // Room mode can examine the moon in place without requesting a landing.
  if (platform === 'ar' && world === 'europa') return 'europa-flex';
  if (platform === 'ar' && world === 'ganymede') return 'ganymede-flex';
  if (world === 'io') return 'io-flex';
  if (world === 'ganymede' || world === 'callisto') return 'resonance';
  if (world === 'jupiter' || world === 'europa') return 'io-transit';
  return route[0];
}

// One running page, shared by manual navigation, typed commands and Stella.
// Only committed destinations count. Looking for a candidate never consumes it.
export function discoveryHistory() {
  const seen = new Set<Expedition>();
  return {
    visit(scene?: Expedition) {
      if (scene) seen.add(scene);
    },
    fresh(platform: keyof typeof routes, start: Expedition, current?: Expedition) {
      const route = routes[platform];
      const first = Math.max(0, route.indexOf(start));
      for (let i = 0; i < route.length; i++) {
        const candidate = route[(first + i) % route.length];
        if (candidate !== current && !seen.has(candidate)) return candidate;
      }
    },
  };
}

export const discoveries = discoveryHistory();
export const finishedDiscoveries = 'We’ve visited every stop on this discovery route in this view. Say “surprise me” to revisit one.';

const cues: Record<Expedition, string> = {
  'io-plains': 'Look for the plume left of Jupiter at the start of the flight. The eruption and lava flows are imagined. Juno measurements are available in the separate heat map.',
  'ganymede-grooves': 'Look for bright grooves crossing darker ground. This landscape illustrates the contrast on Ganymede.',
  'callisto-basin': 'Look for the raised rim of the impact basin. These craters are illustrative.',
  kraken:
    'Look for the streak of light across the sea. Here the liquid is methane and ethane. The waves are imagined.',
  titan:
    'Look for the rounded stones between the dunes. This imagined landscape takes inspiration from Huygens and Dragonfly.',
  europa: 'Look up at Jupiter from the ice. Europa keeps the same face toward Jupiter as it orbits.',
  'europa-eclipse': 'Watch the glint on the ice fade as Io blocks sunlight. This alignment is staged, with enlarged moons.',
  'io-transit':
    'Compare Io with its shadow. The moon follows an orbit and the shadow follows the sunlight it blocks.',
  resonance: 'Count four trips around Jupiter for Io while Europa makes two and Ganymede makes one.',
  'tide-lineup': 'Follow the gold, blue and violet dots. Count how often each moon stretches during a lap of the violet dot.',
  'europa-flex': 'Compare Europa with the outline. On the exaggerated oval, it flexes twice in one Ganymede orbit.',
  'ganymede-flex': 'Compare Ganymede with the outline. Its illustrated stretching has one cycle per orbit.',
  'io-flex':
    'Compare Io with the outline. Repeated stretching heats its interior. The change in shape is magnified.',
  'io-heat':
    'The lights mark historical infrared measurements from Juno. Invite the visitor to find Loki Patera.',
  eclipse: 'Watch Earth cover the Sun from Tycho. Someone on Earth would see the Moon enter our shadow.',
};

const galleryCues: Record<string, string> = {
  plumes:'See Cassini’s south polar map, compare two ice grains or fly through the illustrated jets on Enceladus.',
  ...cues,
  'mercury-dawn':'Watch the Sun rise, slip back below the ridge and rise again in this reconstruction.',
  shackleton:'Sweep sunlight around the Moon’s south pole on LRO terrain. Blue shows persistent shadow in the simulation.',
  prokofiev:'Trace the shifting shadows on MESSENGER terrain. Blue marks persistent modeled shadow, not measured ice.',
  'venus-descent':'Follow the illustrated probe descent through the clouds to a volcanic plain.',
  'earth-year':'Watch how the tilted axis changes the length of daylight through a year on Earth.',
  'saturn-year':'Watch the rings turn edge-on to the Sun as Saturn moves along its orbit.',
  'uranus-year':'Watch the poles of sideways Uranus take turns facing the Sun.',
  'neptune-pass':'Follow the reconstructed Voyager 2 encounter with Neptune and Triton.',
  'europa-rise':'Start on Europa’s ice and pull back to compare the three moons in an illustrated 4:2:1 orbit model.',
  'io-footprint':'Follow the illustrated magnetic path from Io to a moving patch of aurora on Jupiter.',
  pale:'Find Earth in the photograph Voyager 1 took from the outer solar system.',
  'orion-flyby':'Watch Earth slip behind the Moon in a simulation of the Artemis II flyby. Go back to see the crew’s photograph.',
  apollo11:'See the Moon through the eyes of Apollo 11.',
  ocean:'Descend through an illustrated ice shell into the ocean below.',
  odyssey:'Look for Mount Sharp in the Mars Odyssey view of Gale Crater.',
  'gale-sunset':'Watch the Sun set in a sequence of Curiosity images from Mars.',
  'ring-ice': 'Fly toward Saturn’s rings until the bands resolve into individual chunks of ice. The approach is reconstructed.',
  'inside-io': 'Look inside Io as Jupiter’s tides flex the rock. The cutaway and glowing seams are illustrative.',
  'mercury-flight': 'Skim crater rims and watch their shadows stretch across the ground.',
  'venus-flight': 'Follow the ridges as they disappear into amber haze.',
  'uranus-flight': 'Look for the pale turquoise glow along the cloud tops.',
  'neptune-flight': 'Look up for a second layer of clouds above the blue deck.',
  survey: 'Follow a coastline traced from Cassini radar. The flight path and lighting are imagined.',
  phases: 'Move between orbit and the ground to see how much of the Moon’s sunlit half faces Earth.',
  perseverance: 'Find Perseverance’s wheel tracks near Singing Canyon.',
  curiosity: 'Look around Mars from Curiosity’s camera position.',
  voyager: 'Send a simulated signal and watch how far light travels in one day.',
  bennu: 'Turn the asteroid to inspect its boulder-covered surface.',
  orion: 'Explore Hubble’s image of the Orion Nebula.',
  'galactic-center': 'Explore Roman’s infrared image of the center of our galaxy.',
  'earth-night': 'Turn to the night side without changing time. City lights use an enhanced NASA composite from 2016 when available.',
  'earth-day': 'Turn toward the sunlit hemisphere. The cloud texture is illustrative and does not show current weather.',
  terra: 'Explore Earth observations from Terra.',
};

export function galleryCue(id: string) {
  return galleryCues[id] ?? '';
}

export function discoveryBrief(id: Expedition) {
  return (
    'After scene confirmation, offer one observation in your own words. Respect the current framing and pause state. ' +
    cues[id] +
    ' Invite “show me another scene” and wait. Never advance automatically.'
  );
}
