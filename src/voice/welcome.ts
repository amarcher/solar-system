// One invitation per call, with no stored profile or transcript. A short
// answer like "beautiful" only counts as a reply to the invitation.
export const welcome =
  'Hi, I’m Stella. Where shall we go? Somewhere familiar, somewhere beautiful, or somewhere a little terrifying?';
type Platform = 'screen' | 'ar' | 'vr';
type Choice = 'home' | 'beauty' | 'wild';
const answers: Record<string, Choice> = {
  'earth at night': 'home',
  "titan's sea": 'beauty',
  "titan's methane sea": 'beauty',
  'hot spots on io': 'wild',
  "io's volcanic plains": 'wild',
  familiar: 'home',
  comforting: 'home',
  'first one': 'home',
  first: 'home',
  beautiful: 'beauty',
  pretty: 'beauty',
  gorgeous: 'beauty',
  'second one': 'beauty',
  second: 'beauty',
  terrifying: 'wild',
  scary: 'wild',
  wild: 'wild',
  'third one': 'wild',
  third: 'wild',
  'last one': 'wild',
};

export function welcomeConversation(invited: boolean, start = performance.now()) {
  let expires = invited ? start + 60000 : 0;
  return (input: string, platform?: Platform, now = performance.now()) => {
    const reply = platform && welcomeReply(input, platform, now < expires);
    expires = reply?.kind === 'repeat' ? now + 60000 : 0;
    return reply;
  };
}

function welcomeReply(input: string, platform: Platform, invited: boolean) {
  const text = input
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (
    invited &&
    /^(?:what (?:are|were) (?:my |the )?(?:choices|options)|what do you mean|tell me more|say that again)$/.test(
      text,
    )
  ) {
    return {
      kind: 'repeat',
      message:
        platform === 'ar'
          ? 'Offer Earth at night, a window onto Titan’s sea, or a map of volcanic hot spots on Io. Ask which one. Stay here.'
          : 'Offer Earth at night, Titan’s methane sea, or Io’s volcanic plains. Ask which one. Stay here.',
    } as const;
  }
  if (
    invited &&
    /^(?:no(?: thanks)?|neither|none of (?:those|them)|not now|stay here|i(?:'ll| will) explore)$/.test(text)
  )
    return { kind: 'stay', message: 'Stay here. Let the visitor explore freely.' } as const;
  const answer = invited
    ? text
        .replace(/^(?:hmm+ |um+ |ok(?:ay)? )/, '')
        .replace(/^(?:i think |maybe )/, '')
        .replace(
          /^(?:let's go with|let's do|i want(?! to )|i'd like(?! to )|i'll take|i choose|how about) /,
          '',
        )
    : text;
  const choice = answer.replace(
    /^(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:take (?:me|us)|show (?:me|us)|let's (?:go|see)|go|see|i want to (?:go|see)|i'd like to (?:go|see)) (?:to )?/,
    '',
  );
  const direct = choice !== answer;
  if (!invited && !direct) return;
  const subject = choice
    .replace(/^(?:the )?(?:number|option) /, '')
    .replace(/^(?:one|1)$/, 'first')
    .replace(/^(?:two|2)$/, 'second')
    .replace(/^(?:three|3)$/, 'third')
    .replace(/^(?:somewhere|something|someplace|a place|the) /, '')
    .replace(/^(?:a little|a bit|really) /, '');
  if (!Object.hasOwn(answers, subject)) return;
  if (!invited && !/^(?:somewhere|something|someplace|a place) /.test(choice)) return;
  const mood = answers[subject];
  if (!invited && /(?:first|second|third|last)/.test(subject)) return;
  if (mood === 'home')
    return {
      kind: 'open',
      scene: 'earth-night',
      cue: 'Invite them to spot the boundary between city lights and daylight.',
    } as const;
  if (mood === 'beauty')
    return platform === 'ar'
      ? ({
          kind: 'window',
          cue: 'Opening a window onto Kraken Mare. The visitor stays in the room. Wait for the window, then invite them to notice the reflection on the imagined waves. Only the visitor can enter.',
        } as const)
      : ({
          kind: 'open',
          scene: 'kraken',
          cue: 'Look for the streak of light across the liquid methane and ethane. The waves and coastline are imagined.',
        } as const);
  return platform === 'ar'
    ? ({
        kind: 'open',
        scene: 'io-heat',
        cue: 'Show how to select a hot spot. These are historical Juno measurements, not live eruptions.',
      } as const)
    : ({
        kind: 'open',
        scene: 'io-plains',
        cue: 'Look for a plume above the horizon. This eruption and the lava fields are an artist’s impression.',
      } as const);
}
