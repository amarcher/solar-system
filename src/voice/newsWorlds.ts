import { planets } from '../data/planets';
import { moons } from '../data/moons';
import type { Destination } from '../features/visit/picking';

// Offer only explicit subjects. Avoid turning "Earth-sized" into a visit to
// Earth or mistaking a moon of Jupiter for Earth's Moon.
export function newsWorlds(title: string): Destination[] {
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
  const target = worlds.find((world) => world.name.toLowerCase() === place || world.id === place);
  if (target) return { target };
  if (!/^(?:it|that|that world|that planet|that moon)$/.test(place)) return;
  const choices = worlds.filter((w) =>
    place.endsWith('planet') ? w.kind === 'planet' : place.endsWith('moon') ? w.kind === 'moon' : true,
  );
  if (choices.length === 1) return { target: choices[0] };
  if (!choices.length) return { question: 'No matching world is available for this report.' };
  return {
    question: 'Which world would you like to explore? ' + choices.map((w) => w.name).join(', ') + '?',
  };
}

export function returnToReport(message: string) {
  return /^(?:stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?(?:(?:go |take (?:me|us) )?back to|return to|reopen) (?:the |that |my |last )?(?:news|story|article|report|headline)(?: please)?[.!?]?$/i.test(
    message.trim(),
  );
}
