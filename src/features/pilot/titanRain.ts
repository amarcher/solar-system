export const rainSource =
  'https://science.nasa.gov/missions/cassini/cassini-prepares-to-say-goodbye-to-a-true-titan/';
export const rainFact =
  'Cassini saw evidence of methane rain on Titan. The bands of rain at Kraken Mare, drop sizes, ripples and sounds are imagined.';
export type Shower = { enabled: boolean; from: number; start: number };
export const drySky: Shower = { enabled: false, from: 0, start: 0 };
export const wetSky: Shower = { enabled: true, from: 1, start: 0 };

export function rainfall(shower: Shower | undefined, time: number) {
  if (!shower) return 0;
  const t = Math.min(1, Math.max(0, (time - shower.start) / 2.4));
  return shower.from + (Number(shower.enabled) - shower.from) * t * t * (3 - 2 * t);
}
export function weatherChange(
  previous: Shower | undefined,
  enabled: boolean,
  time: number,
  instant: boolean,
): Shower {
  if (instant) return enabled ? wetSky : drySky;
  if (previous?.enabled === enabled) return previous;
  return { enabled, from: rainfall(previous, time), start: time };
}
export function rainBrief(enabled = false) {
  return enabled
    ? ' The illustrated methane shower is selected. Offer “What are those curtains?” or “stop the rain”. ' + rainFact
    : ' Dry weather selected. Offer “make it rain” to illustrate methane rain at this sea.';
}
export function rainRequest(message: string) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (/^(?:what are (?:those|these|the) (?:bright |dark )?(?:curtains|rain bands|streaks in the sky)|why (?:is|are) (?:the |those )?(?:rain|rain bands|curtains) (?:glowing|bright))$/.test(text)) return 'curtains';
  if (
    /^(?:make it rain(?: methane)?|(?:start|turn on|see|show(?: me| us)?) (?:the |a |some )?(?:methane )?(?:rain|shower|rainstorm))$/.test(
      text,
    )
  )
    return 'start';
  if (
    /^(?:stop (?:the )?(?:methane )?(?:rain|shower)|turn off (?:the )?rain|stop raining|clear (?:the )?skies)$/.test(
      text,
    )
  )
    return 'stop';
  if (
    /^(?:does it (?:really )?rain(?: (?:here|on titan))?|is (?:this |the |that )?rain real|what(?:’s|'s| is) (?:that |the |this )?rain(?: made of)?)$/.test(
      text,
    )
  )
    return 'explain';
}
export function rainAnswer(message: string, set: (on: boolean) => void) {
  const action = rainRequest(message);
  if (!action) return;
  if (action === 'curtains')
    return 'In the illustrated shower, wind tilts sheets of methane rain. Sunlight makes them glow in one direction and they obscure the hills in another. Look for the broken reflection on the waves. ' + rainFact;
  if (action === 'explain') return rainFact;
  set(action === 'start');
  return action === 'start'
    ? 'Methane shower selected. Look across the sea for curtains of rain, then down for expanding rings. ' + rainFact
    : 'Shower switched off. The wind waves remain.';
}
