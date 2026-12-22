import { riseRequest } from './flightEntry';
import type { Expedition } from './expedition';
import type { Place } from './model';

// Use the current place, not the initial deep link. The same visitor can
// cross several moons without leaving the mounted flight.
export const nearbyTitles = {
  canyons: 'Vid Flumina radar',
  huygens: 'Huygens surface photo',
  radar: 'Cassini radar',
  sunglint: 'Cassini sunglint',
  landingMap: 'Dragonfly landing map',
  kraken: 'Kraken Mare',
  titan: 'Land beside Dragonfly',
  resonance: 'Orbital resonance',
  'tide-lineup': 'Compare tides',
  'io-flex': 'Watch Io flex',
  'europa-flex': 'Watch Europa flex',
  'ganymede-flex': 'Watch Ganymede flex',
  'io-heat': 'Io’s volcanoes',
  'europa-eclipse': 'Eclipse on Europa',
  'io-transit': 'Watch Io cross Jupiter',
  europa: 'Jupiter over the ice',
  'io-plains': 'Io’s volcanic plains',
  'ganymede-grooves': 'Ganymede’s grooved ice',
  'callisto-basin': 'Callisto’s impact basin',
} satisfies Partial<Record<Expedition | 'canyons' | 'huygens' | 'radar' | 'sunglint' | 'landingMap', string>>;
export type Nearby = keyof typeof nearbyTitles;

export function relatedScenes(place: Place, current?: Expedition, maps = false): Nearby[] {
  if (place.level === 'system') return [];
  if (place.planet === 'saturn' && (!place.moon || place.moon === 'titan')) {
    if (current === 'kraken') return [];
    const choices: Nearby[] = current === 'titan' ? ['kraken'] : ['titan', 'kraken'];
    if (maps && place.moon === 'titan') choices.push('radar', 'landingMap');
    if (maps && current === 'titan' && place.moon === 'titan') choices.push('huygens');
    return choices;
  }
  if (place.planet !== 'jupiter') return [];
  const choices: Nearby[] =
    current === 'tide-lineup'
      ? ['io-flex', 'europa-flex', 'ganymede-flex', 'resonance']
      : place.moon === 'europa'
        ? ['europa', 'io-transit', 'europa-eclipse', 'europa-flex', 'tide-lineup', 'resonance']
        : place.moon === 'io'
          ? ['io-flex', 'io-heat', 'io-plains', 'tide-lineup', 'resonance']
          : place.moon === 'ganymede'
            ? ['ganymede-flex', 'ganymede-grooves', 'tide-lineup', 'resonance', 'callisto-basin']
            : place.moon === 'callisto'
              ? ['callisto-basin', 'ganymede-grooves', 'europa', 'resonance', 'io-transit']
              : ['resonance', 'tide-lineup', 'io-transit', 'io-flex', 'europa'];
  return choices.filter((id) => id !== current).slice(0, 4);
}

// Only call while the row is visible. Never infer a destination from a
// mention, a question about a preview or an index outside the visible row.
export function previewIndex(message: string, count: number) {
  const text = message
    .toLowerCase()
    .replace(/[,.!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  const ordinal = text.match(
    /^(?:(?:open|play|try|visit|show(?: me| us)?|take (?:me|us) to) )?(?:the )?([a-z]+) (?:preview|scene|one|option)$/,
  )?.[1];
  const number = text.match(
    /^(?:(?:open|play|try|show(?: me| us)?) )?(?:preview|scene|option|number) (?:number )?([a-z]+|[1-9]\d?)$/,
  )?.[1];
  if (!ordinal && !number) return;
  const i = ordinal === 'last' ? count - 1
    : ordinal ? ordinals.indexOf(ordinal)
    : Number(number) ? Number(number) - 1 : numbers.indexOf(number!);
  if (i >= 0 && i < count) return i;
}

const ordinals = 'first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth fifteenth sixteenth seventeenth eighteenth nineteenth twentieth'.split(' ');
const numbers = 'one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen twenty'.split(' ');

export function galleryRequest(message: string, count: number, focused = -1, ids?: readonly (string|undefined)[]) {
  const command = message.toLowerCase().replace(/[,.!?]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(?:hey )?stella /, '').replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  if (ids && riseRequest(message)) {
    const index = ids.indexOf('europa-rise');
    if (index >= 0 && index < count) return { index, preview: false };
  }
  // A named preview only addresses a tile the visitor can actually see.
  // In the room, keep the live portal closed until an explicit selection.
  const named = /^(preview|open|visit) (?:the )?(.+)$/.exec(command.replace(/’/g,"'"));
  if (named && ids) {
    const name=named[2];
    const firstViews=ids[0]==='earth-night' && ids[1]==='kraken' && (ids[2]==='io-heat'||ids[2]==='io-plains');
    const id=firstViews && name==='familiar one' ? ids[0]
      : firstViews && name==='beautiful one' ? ids[1]
      : firstViews && /^(?:terrifying|scary) one$/.test(name) ? ids[2]
      : /^(?:saturn's rings|rings|ring ice)$/.test(name) ? 'ring-ice'
      : /^(?:kraken mare|titan's sea)$/.test(name) ? 'kraken'
      : /^(?:io's interior|io cutaway|inside io)$/.test(name) ? 'inside-io'
      : /^(?:earth at night|city lights)$/.test(name) ? 'earth-night'
      : /^(?:io's )?volcanic plains$/.test(name) ? 'io-plains'
      : /^(?:io's )?(?:volcanoes|hot spots)$/.test(name) ? 'io-heat'
      : /^(?:mercury's )?double sunrise(?: on mercury)?$/.test(name) ? 'mercury-dawn'
      : /^(?:earth ?set|(?:orion|artemis (?:ii|2|two))(?: lunar)? flyby)$/.test(name) ? 'orion-flyby'
      : /^apollo (?:11|eleven)$/.test(name) ? 'apollo11'
      : /^(?:shackleton(?: crater)?|lunar south pole)$/.test(name) ? 'shackleton'
      : /^(?:prokofiev(?: crater)?|ice on mercury|mercury's (?:polar )?ice)$/.test(name) ? 'prokofiev'
      : /^(?:descent to venus|venus descent)$/.test(name) ? 'venus-descent'
      : /^(?:a )?year on (earth|uranus|saturn)$/.test(name) ? name.split(' ').at(-1)+'-year'
      : /^voyager (?:2|two) at neptune$/.test(name) ? 'neptune-pass'
      : /^(?:io's )?(?:auroral )?footprint$/.test(name) ? 'io-footprint'
      : name==='rise from europa' ? 'europa-rise'
      : name==='dragonfly' ? 'titan' : undefined;
    const index=id ? ids.indexOf(id) : -1;
    if (index>=0 && index<count) return {index,preview:named[1]==='preview'};
  }
  const question = command.match(/^(?:what(?: is|['’]s)|tell (?:me|us) about) (.+)$/);
  if (question) {
    const index = /^(?:this|that)(?: one| scene| preview)?$/.test(question[1]) && focused >= 0 && focused < count
      ? focused : previewIndex(question[1], count);
    if (index !== undefined) return { index, describe: true } as const;
    return;
  }
  const subject = command.replace(/^(?:preview|give (?:me|us) a preview of) (?:the )?/, '');
  if (/^(?:open|visit|try) (?:this|that)(?: one| scene)?$/.test(command) && focused >= 0 && focused < count)
    return { index: focused, preview: false };
  const preview = command !== subject;
  const index = previewIndex(subject, count) ?? (preview ? previewIndex('scene ' + subject, count) : undefined);
  if (index !== undefined) return { index, preview };
}
