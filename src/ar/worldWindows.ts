export const worlds = ['kraken', 'rings', 'europa'] as const;
export type WindowWorld = (typeof worlds)[number];
export const windowNames = { kraken: 'Kraken Mare', rings: 'Saturn’s rings', europa: 'Europa' };
const observations = {
  kraken: 'an illustrated shore at Kraken Mare on Titan',
  rings: 'Saturn’s rings and the route to the Encke Gap. The approach and nearby ice are reconstructed',
  europa: 'Europa’s illustrated ice beneath the sky of Jupiter. The terrain and scale are artistic',
};

export function windowBrief(world: WindowWorld) {
  return (
    'A circular window into ' +
    observations[world] +
    '. The visitor is still in their room. Suggest a slight sideways lean while staying in place. Offer “next window” or “previous window”. Select the star “Enter ' +
    windowNames[world] +
    '” to immerse or Back to close. No walking through the window. Never say you have entered.'
  );
}
export function adjacentWindow(world: WindowWorld, step: 1 | -1) {
  return worlds[(worlds.indexOf(world) + step + worlds.length) % worlds.length];
}
export function defaultWindow(focus: string | null): WindowWorld {
  if (focus === 'jupiter' || focus === 'europa') return 'europa';
  if (focus === 'saturn') return 'rings';
  return 'kraken';
}
export function windowCommand(
  message: string,
  current?: WindowWorld,
): WindowWorld | 'enter' | 'close' | undefined {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?/, '');
  if (current) {
    if (/^(?:close (?:the |this )?(?:window|portal)|go back)$/.test(q)) return 'close';
    if (/^(?:go (?:in|inside|through)|enter(?: the (?:window|portal))?)$/.test(q)) return 'enter';
    for (const world of worlds) {
      if (q === 'enter ' + windowNames[world].toLowerCase().replace(/’/g, "'"))
        return world === current ? 'enter' : world;
    }
    if (/^(?:show me )?(?:the )?next (?:window|portal)$/.test(q)) return adjacentWindow(current, 1);
    if (/^(?:show me )?(?:the )?previous (?:window|portal)$/.test(q)) return adjacentWindow(current, -1);
  }
  const target =
    /^(?:(?:open|show me) (?:a |the )?(?:window|portal) (?:to|into|on) |preview )(.+)$/.exec(q)?.[1] ??
    /^open (?:the )?(.+) (?:window|portal)$/.exec(q)?.[1];
  if (target === 'kraken mare' || target === 'titan') return 'kraken';
  if (target === 'europa') return 'europa';
  if (target === "saturn's rings" || target === 'saturn' || target === 'the rings' || target === 'the ring ice')
    return 'rings';
}
