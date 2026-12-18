import { planets } from '../data/planets';
import { moons } from '../data/moons';
import type { NewsItem } from './news';
import type { Destination } from '../features/visit/picking';

// Offer only explicit subjects. Avoid turning "Earth-sized" into a visit to
// Earth or mistaking a moon of Jupiter for Earth's Moon.
export function newsWorlds(title: string, excerpt = ''): Destination[] {
  // Prefer headline subjects. A passing reference to Earth in a summary
  // shouldn't change what “show me that planet” means for a Mars headline.
  const headline = destinations(title);
  if (headline.length || !excerpt || /\b(?:Bennu|Voyager)\b/i.test(title)) return headline;
  return destinations(excerpt.replace(/\bEuropa Clipper\b/gi, ''));
}

function destinations(text: string): Destination[] {
  const title = text.replace(/\bthe Red Planet\b/g, 'Mars')
    .replace(/\bEarth Observatory\b/gi, '');
  const names =
    title
      .replace(/\b(?:Earth|Mars|Jupiter|Neptune|Saturn|Venus)[- ](?:like|size[d]?|mass|class)\b/gi, '')
      .replace(/\b(?:super|near)[- ]Earth\b/gi, '')
      .toLowerCase()
      .match(/[a-z]+/g) ?? [];
  const result: Destination[] = [];
  for (const name of names) {
    const planet = planets.find((p) => p.id === name);
    const moon = moons.find((m) => m.id === name);
    if (result.some((d) => d.id === name)) continue;
    if (planet) result.push({ kind: 'planet', id: name, name: planet.name });
    else if (moon && (name !== 'moon' || /\b(?:the moon|earth[’']s moon)\b/i.test(title)))
      result.push({ kind: 'moon', id: name, name: moon.name });
  }
  return result.slice(0, 3);
}

export function publicationAnswer(message: string, story: NewsItem) {
  const question = message.trim().replace(/^(?:hey )?stella[, ]+/i, '').replace(/[.!?]+$/, '');
  if (!/^(?:when (?:was (?:this|that|it|the (?:story|report|article)|this (?:story|report|article)) (?:published|posted|released)|did (?:nasa (?:publish|post|release) (?:this|that|it)|(?:this|that|it) come out))|what(?:'s| is) the publication date)$/i.test(question)) return;
  return 'NASA published this ' + (story.archived ? 'archived ' : '') + 'report on ' + story.published +
    ' UTC. This is the publication date. Do not assume the observation happened then. Keep the current view and simulation time.';
}

export function newsFollowUp(message: string, worlds: Destination[], choosing = false) {
  const command = message
    .trim()
    .toLowerCase()
    .replace(/[?.!,]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  const page = command.match(/^(next|previous) (?:story|article|report|headline)$/);
  if (page) return { delta: page[1] === 'next' ? 1 : -1 };
  const place =
    command.match(/^(?:show (?:me|us)|take (?:me|us) to|visit|explore|see) (.+)$/)?.[1] ??
    (choosing ? command : undefined);
  if (!place) return;
  const requested = /^(?:the )?red planet$/.test(place) ? 'mars' : place;
  const target = worlds.find((world) => world.name.toLowerCase() === requested || world.id === requested);
  if (target) return { target };
  if (!/^(?:it|that|that world|that planet|that moon)$/.test(place)) return;
  const choices = worlds.filter((w) =>
    place.endsWith('planet') ? w.kind === 'planet' : place.endsWith('moon') ? w.kind === 'moon' : true,
  );
  if (choices.length === 1) return { target: choices[0] };
  if (!choices.length) return { question: 'No matching world is available for this report.' };
  return {
    question: 'Which world would you like to explore, ' +
      new Intl.ListFormat('en', { type: 'disjunction' }).format(choices.map((w) => w.name)) + '?',
  };
}

export function returnToReport(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?(?:(?:go |take (?:me|us) )?back to|return to|reopen) (?:the |that |my |last )?(?:news|story|article|report|headline)(?: please)?[.!?]?$/i.test(
    message.trim(),
  );
}
