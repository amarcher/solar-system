// Match explicit requests locally. A passing mention of the Moon or a
// question about tonight's phase should leave the current view alone.
export function asksAboutLunarPhases(message: string) {
  const text = message.toLowerCase().replace(/’/g, "'");
  if (/\b(?:don't|do not|stop|never|without|not now)\b/.test(text)) return false;
  return /\b(?:why|how)\b.{0,32}\bmoon\b.{0,24}\b(?:change(?:s)? (?:its )?shape|look(?:s)? different|have (?:different )?phases)\b/.test(text)
    || /\b(?:show|explain|teach|what causes|why|how)\b.{0,44}\b(?:lunar phases|moon(?:'s)? phases|phases of (?:the )?moon|crescent moon)\b/.test(text);
}
