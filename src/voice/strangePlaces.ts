// A subjective pick and an observation behind it. Keep a trip to the
// illustrated landscape distinct from an explicit request for the data.
// https://science.nasa.gov/resource/titans-north-unannotated/
// https://www.jpl.nasa.gov/news/nasas-juno-gets-a-close-up-look-at-lava-lakes-on-jupiters-moon-io/
const strangePlaces = {
  titan: {
    fact: 'My pick is Titan. Imagine rain filling rivers and seas, only the rain is methane. The seas hold liquid methane and ethane.',
    scene: 'kraken',
    visit: 'Want to visit an imagined shoreline at Kraken Mare?',
    observation: 'polar',
    evidence: 'Cassini sent radar through Titan’s haze. The seas sent back very little of the signal, leaving dark shapes with winding shorelines.',
    inspect: 'Want to see Cassini’s radar map?',
  },
  io: {
    fact: 'I’d pick Io, a moon of Jupiter with lakes of lava. Some have a hotter rim than the middle.',
    scene: 'io-plains',
    visit: 'Want to fly over an imagined volcanic landscape on Io?',
    observation: 'io-heat',
    evidence: 'Juno saw bright rings in infrared light. Scientists think lava peeks through around the edges of a cooler crust. The map marks hot spots across Io.',
    inspect: 'Want to see the hot spots Juno measured?',
  },
} as const;
type StrangeWorld = keyof typeof strangePlaces;
export type StrangePick = { world: StrangeWorld; target: 'kraken' | 'polar' | 'io-plains' | 'io-heat' | 'io-flex' };

function strangeRequest(text: string, previous?: StrangeWorld) {
  const question = /^(?:what(?:'s| is)|where(?:'s| is)|what do you think is) /;
  const visit = /^(?:(?:can|could|would) (?:you|we) )?(?:please )?(?:take (?:me|us) to|show (?:me|us)|visit|see) /;
  const subject = text.replace(question.test(text) ? question : visit, '');
  const named = /^the (?:strangest|weirdest|most unusual) (?:place|world|moon|spot)(?: in (?:the|our) solar system)?$/.test(subject);
  if (question.test(text) && named) return 'ask';
  if (visit.test(text) && (named || /^(?:something|somewhere) (?:strange|weird|unusual)$/.test(subject)))
    return 'visit';
  if (!previous) return;
  if (/^(?:something else|another idea|another suggestion|what else|any other ideas|another one|what about another one|another strange (?:place|world|moon))$/.test(text))
    return 'another';
  if (/^(?:how do (?:we|you|scientists) know(?: that)?|is that real|what(?:'s| is) the evidence)$/.test(text))
    return 'explain';
  if (/^(?:show (?:me|us) (?:the )?(?:evidence|data|observations|measurements|proof)|(?:can|could) (?:i|we) see the (?:evidence|data))$/.test(text))
    return 'inspect';
  if (/^(?:take (?:me|us) there|let's go there|let's visit|go there)$/.test(text)) return 'travel';
  if (/^(?:why|how is that possible|tell me more|why is that)$/.test(text)) return 'cause';
  if (previous === 'io' && /^(?:why is it (?:so )?hot|what heats io)$/.test(text)) return 'cause';
}

export function strangeSuggestion(
  text: string,
  context: { platform: 'ar' | 'vr' | 'screen'; current?: string },
  pending: StrangePick | undefined,
  fresh: boolean,
) {
  // Keep the subject of the last answer. Infrared images show escaping
  // heat. Radio tracking measures the response to Jupiter's tide.
  // https://www.jpl.nasa.gov/news/nasas-juno-mission-uncovers-heart-of-jovian-moons-volcanic-rage/
  let previous = pending?.world;
  const viewingFlex = context.current === 'io-flex';
  const flex = pending?.target === 'io-flex';
  const nextIoView = viewingFlex ? 'io-heat' as const : 'io-flex' as const;
  const heatOffer = viewingFlex && pending?.target === 'io-heat';
  if (flex || heatOffer || (fresh && viewingFlex)) {
    const request = text.replace(/^(?:(?:can|could|would) (?:you|we|i) )?(?:please )?/, '');
    if (heatOffer && /^(?:show me|show us|see)(?: where)?$/.test(request))
      return { target: 'io-heat' as const };
    if (/^(?:show me|show us|see) (?:where (?:that|the) heat (?:escapes|comes out)|(?:the |juno's )?(?:hot ?spots|heat map))$/.test(request))
      return { target: 'io-heat' as const };
    if (flex && /^(?:show (?:me|us)|see)(?: how| (?:that|the) (?:stretching|bending|flexing)| how (?:it|io) (?:works|bends|flexes))?$/.test(request))
      return { target: 'io-flex' as const };
    const question = strangeRequest(text, 'io');
    if (question === 'explain' || (flex && question === 'inspect') || /^how did (?:juno|they|scientists) measure (?:that|it|the flexing)$/.test(text)) {
      const gravity = 'Io’s gravity tugged on Juno as it flew past. Tiny shifts in Juno’s radio signal revealed how its speed changed. Scientists combined those clues with other observations to measure how much Io flexes.';
      return {
        world: 'io' as const,
        target: nextIoView,
        message: gravity + (viewingFlex
          ? ' This model exaggerates the motion. Want to see where Juno detected heat escaping?'
          : ' Want to see that bending exaggerated?'),
      };
    }
  }
  // A fresh request for the measurements can also follow a manual landing.
  // Only infer a subject for evidence, never for generic assent or travel.
  if (fresh && /^show (?:me|us) the (?:evidence|data|measurements)$/.test(text)) {
    if (context.current === 'kraken') return { target: strangePlaces.titan.observation };
    if (context.current === 'io-plains') return { target: strangePlaces.io.observation };
  }
  // Arrival consumes the offer. Resolve only a specific request for another
  // pick from the visible stop. A bare yes must never cause a second trip.
  if (fresh && /^(?:another one|what about another one|another strange (?:place|world|moon))$/.test(text)) {
    if (context.current === 'kraken') previous = 'titan';
    if (context.current === 'io-plains' || context.current === 'io-heat' || context.current === 'io-flex')
      previous = 'io';
  }
  const namedIo = /^(?:why is io (?:so )?hot|what (?:heats io|keeps io (?:so )?hot)|how does io (?:get|stay) (?:so )?hot)$/.test(text);
  const action = namedIo ? 'cause' : strangeRequest(text, previous);
  if (!action) return;
  let world = previous;
  if (namedIo) world = 'io';
  else if (action === 'another') world = previous === 'io' ? 'titan' : 'io';
  else if (action === 'ask' || action === 'visit') world = context.current === 'kraken' ? 'io' : 'titan';
  if (!world) return;
  const place = strangePlaces[world];
  const map = context.platform === 'ar' || action === 'inspect' || action === 'explain' || place.scene === context.current;
  const target = map ? place.observation : place.scene;
  if (action === 'visit' || action === 'inspect' || action === 'travel') return { target };
  // https://science.nasa.gov/jupiter/jupiter-moons/io/facts/
  if (action === 'cause' && world === 'io')
    return {
      target: nextIoView, world,
      message: 'Europa and Ganymede help keep Io’s orbit slightly oval. As Io moves closer to Jupiter and farther away, changing tides bend the rock and generate heat. ' +
        (viewingFlex ? 'Want to see where Juno detected heat escaping?' : 'Want to see the bending exaggerated?'),
    };
  // https://science.nasa.gov/saturn/moons/titan/facts/
  const answer = action === 'explain' ? place.evidence : action === 'cause'
    ? 'Titan is so cold that water ice forms solid ground. Methane can turn into liquid there, fall as rain and flow through rivers.'
    : place.fact;
  const invite = world === 'io' && context.platform === 'vr'
    ? 'Want to look across an imagined volcanic plain on Io?' : place.visit;
  return { target, world, message: answer + ' ' + (map ? place.inspect : invite) };
}
