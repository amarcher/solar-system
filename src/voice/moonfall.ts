import type { NewsItem } from './news';

export const moonfallLink = 'https://www.nasa.gov/missions/moonfall/nasas-moonfall-lunar-drones-taking-shape-at-jpl/';

export function polarStory(item: NewsItem) {
  return item.link === moonfallLink ||
    /\b(?:lunar south pole|moon['’]s south pole|south pole of the moon|shackleton crater)\b/i.test(item.title + ' ' + item.excerpt);
}

const power = 'NASA says the fixed solar arrays recharge the batteries between hops. As the Sun moves, the drones need to hop again within about 72 hours.';
const flight = 'Each of NASA’s three MoonFall drones would use six small rocket engines. They push exhaust out to move, so they can fly without air.';

export function poleOffer(item: NewsItem) {
  return (item.link === moonfallLink ? flight + ' ' + power + ' ' : '') +
    'Offer “Show me Shackleton crater”, then “Show three days of sunlight”. This illustrates polar lighting. No landing site is implied.';
}

export function moonfallAnswer(item: NewsItem, message: string) {
  if (item.link !== moonfallLink || !/\b(?:how|why|what|can|do|does)\b/i.test(message)) return;
  if (/\b(?:72|seventy[- ]two|three days|3 days|sunlight|solar|batteries|recharge|power|between hops)\b/i.test(message))
    return power + ' Try “Show me Shackleton crater”, then “Show three days of sunlight”.';
  if (/\b(?:fly|flying|air|vacuum|rotors?|rockets?|engines?|propellers?)\b/i.test(message)) return flight;
}
