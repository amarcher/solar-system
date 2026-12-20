import type { Expedition } from '../features/pilot/expedition';
import { nextDiscovery } from './discovery';

const invitations = {
  kraken: 'Would you like to skim the imagined methane waves of Kraken Mare on Titan?',
  titan: 'Want to land beside Dragonfly among Titan’s illustrated dunes?',
  europa: 'Want to see Jupiter hanging above Europa’s ice?',
  'europa-eclipse': 'Want to watch Io eclipse the Sun from the ice on Europa?',
  'io-transit': 'Want to watch Io and its shadow cross Jupiter together?',
  resonance: 'Want to see how three of Jupiter’s moons keep a rhythm of four, two and one?',
  'tide-lineup': 'Want to compare all three moons side by side as Jupiter stretches them?',
  'io-flex': 'Want to see how Jupiter’s pull flexes Io and heats it from within?',
  'europa-flex': 'Want to watch Europa stretch twice during one orbit of Ganymede?',
  'ganymede-flex': 'Want to see how slowly Ganymede flexes compared with Io?',
  'io-heat': 'Want to see the volcanic hot spots Juno measured on Io?',
  'io-plains': 'Want to see a volcanic plume rise over Io’s lava fields?',
  'ganymede-grooves': 'Want to fly over the illustrated grooves in Ganymede’s ice?',
  'callisto-basin': 'Want to skim the rim of an imagined impact basin on Callisto?',
  eclipse: 'Want to watch Earth cover the Sun from inside Tycho crater on the Moon?',
  curiosity: 'Want to look across a valley on Mars through Curiosity’s camera?',
  polar: 'Want to explore Titan’s northern seas in a real Cassini radar image?',
  'inspect-dragonfly': 'Want to turn a miniature Dragonfly in your hands and see its eight rotors?',
  'clipper-earth': 'Want to see Earth in infrared through Europa Clipper’s camera?',
} satisfies Record<Expedition | 'curiosity' | 'polar' | 'inspect-dragonfly' | 'clipper-earth', string>;

type Stop = keyof typeof invitations;
type Context = {
  platform: 'screen' | 'vr' | 'ar';
  world?: string;
  current?: Expedition;
};
function options({ platform, world, current }: Context): Stop[] {
  if (current === 'kraken') return ['polar', 'titan'];
  if (current === 'titan') return ['kraken', 'polar'];
  if (current === 'io-flex') return ['io-heat', 'tide-lineup'];
  if (current === 'tide-lineup') return ['io-flex', 'resonance'];
  if (current === 'resonance') return ['tide-lineup', 'io-transit'];
  if (current === 'io-heat') return [platform === 'ar' ? 'io-flex' : 'io-plains', 'resonance'];
  if (platform === 'screen' && current === 'io-transit') return ['europa-eclipse', 'resonance'];
  if (current === 'europa') return ['io-transit', 'tide-lineup'];
  if (current === 'io-transit') return ['resonance', 'io-flex'];
  if (!current) {
    if (world === 'mars') return ['curiosity', 'io-transit'];
    if (world === 'earth') return ['clipper-earth', platform === 'screen' ? 'eclipse' : 'io-transit'];
    if (world === 'titan' && platform === 'ar') return ['inspect-dragonfly', 'polar'];
    if (world === 'saturn' && platform === 'ar') return ['polar', 'io-transit'];
    if (world === 'titan' || world === 'saturn') return ['titan', 'kraken'];
    if (world === 'jupiter') return ['io-transit', 'tide-lineup'];
    if (world === 'io') return ['io-flex', 'io-heat'];
  }
  const first = nextDiscovery(platform, current, world);
  return [first, first === 'io-transit' ? 'tide-lineup' : 'io-transit'];
}

type Reply = { message: string; preview?: Stop } | { open: Stop };
// A suggestion belongs to one visitor turn in one scene. Never save
// transcripts or interpret a standalone yes as a navigation command.
export function sceneSuggestions() {
  let pending: { key: string; index: number; time: number } | undefined;
  return {
    clear() {
      pending = undefined;
    },
    reply(input: string, context: Context | undefined, now = performance.now()): Reply | undefined {
      const last = pending;
      pending = undefined;
      const text = input
        .toLowerCase()
        .replace(/’/g, "'")
        .replace(/[.,?!]/g, ' ')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^(?:hey )?stella /, '')
        .replace(/ please$/, '');
      const key = context && [context.platform, context.world, context.current].join('/');
      const valid = last && last.key === key && now - last.time < 45000;
      if (last && /^(?:no|no thanks|not now|stay here|never mind|nevermind)$/.test(text))
        return { message: 'We can stay here.' };
      if (
        last &&
        /^(?:yes|yes show me|sure|let's go|take me there|show me that|let's see it|go for it)$/.test(text)
      ) {
        if (!context || !valid)
          return { message: 'That suggestion has expired. Ask for a new one from here.' };
        return { open: options(context)[last.index] };
      }
      if (!context || !key) return;
      const more =
        valid && /^(?:something else|another idea|another suggestion|what else|any other ideas)$/.test(text);
      if (
        !more &&
        !/^(?:what (?:should|could) (?:i|we) (?:see|explore|visit|look at)(?: next| here)?|where should (?:i|we) go(?: next)?|what do you recommend|(?:can|could) you (?:recommend|suggest) (?:a scene|something)|any suggestions|what's (?:interesting|cool) (?:here|nearby))$/.test(
          text,
        )
      )
        return;
      const choices = options(context);
      const index = more ? (last.index + 1) % choices.length : 0;
      pending = { index, key, time: now };
      return { message: invitations[choices[index]], preview: choices[index] };
    },
  };
}

export function spokenSuggestion(message: string) {
  return 'Stay in this view. Say only this to the visitor and wait for their reply. ' + message;
}

// Dispatch through the same report and mission handlers as named requests.
export const observationCommand = {
  curiosity: 'Show me Curiosity’s panorama',
  polar: 'Show me Cassini radar',
  'clipper-earth': 'Show me Earth in infrared',
} as const;
