// Part numbers come from the twelve printable assemblies in scripts/assets/dragonfly.py.
// Parts 1 and 2 include the two skid rails, so use their local height as well.
export const skidHeight = 0.19;
export type CraftPart = 'antenna' | 'rotors' | 'skids';
export const partIds = { antenna: 1, rotors: 2, skids: 3 };
export const hardwareSource =
  'https://science.nasa.gov/blogs/dragonfly/2026/07/09/nasas-dragonfly-clears-key-tests-as-titan-rotorcraft-takes-shape/';
export const dimensionSource = 'https://science.nasa.gov/mission/dragonfly/spacecraft-and-instruments/';
export const rotorDiameter = 1.35;
export const dimensions =
  'NASA lists Dragonfly as 3.85 metres long and wide and 1.75 metres tall. The printable model has approximate proportions.';

export const hardware = {
  antenna: {
    name: 'High-gain antenna',
    fact: 'The round antenna on top sends science data to Earth. A motorized arm raises it when parked and folds it down before flight.',
    source: hardwareSource,
  },
  rotors: {
    name: 'Rotor assemblies',
    fact: `Each of four arms carries two rotors designed to turn in opposite directions. That makes eight. Each sweeps a circle ${rotorDiameter} metres across. Titan’s dense air helps them lift the science lab.`,
    source: dimensionSource,
  },
  skids: {
    name: 'Landing skids',
    fact: 'The two long runners under Dragonfly support the craft on the ground. To reach another site it takes off again.',
    source: hardwareSource,
  },
};

export function assemblyPart(index: number, height: number): CraftPart | undefined {
  if (index >= 3 && index <= 5) return 'antenna';
  if (index >= 7 && index <= 10) return 'rotors';
  if ((index === 1 || index === 2) && height < skidHeight) return 'skids';
}

export function partBrief(part?: CraftPart) {
  if (!part) return 'Offer “show me the rotors”, “highlight the antenna” or “show the skids”.';
  const item = hardware[part];
  return (
    item.name +
    (part === 'rotors'
      ? ' highlighted in cyan and amber on the model. '
      : ' highlighted in cyan on the model. ') +
    item.fact +
    (part === 'rotors'
      ? ' The pale blue circles trace the upper rotors and amber circles trace the lower ones. The craft is parked. The demonstration speed and sound are illustrative.'
      : '') +
    ' The color is a guide. The part may be hidden from this angle. Offer “clear highlight”. Source: ' +
    item.source
  );
}

// Separate questions from commands. A fact request never changes the selection.
export function craftReading(
  message: string,
  selected: CraftPart | undefined,
  select?: (part?: CraftPart) => void,
  frame?: (part: CraftPart) => string | void,
) {
  const text = message
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:please )?(?:could|can|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (
    /^(?:how (?:big|large|wide|long|tall) is (?:it|dragonfly|the (?:lander|rotorcraft))|what (?:size is dragonfly|are dragonfly's dimensions))$/.test(
      text,
    )
  )
    return dimensions + ' Source: ' + dimensionSource;
  if (/^(?:clear|hide|remove|turn off) (?:the )?(?:highlight|highlights|selection)$/.test(text)) {
    if (!select) return;
    select();
    return 'Highlight cleared.';
  }
  const match = text.match(
    /^(show(?: me| us)?|point out|highlight|light up|where (?:is|are)|find|what (?:is|are)|tell (?:me|us) about) (?:the |its |dragonfly's )?(?:high[- ]gain )?(antenna|dish|rotors?|propellers?|blades?|(?:landing )?(?:skids?|gear))$/,
  );
  if (match) {
    const part = /antenna|dish/.test(match[2]) ? 'antenna' : /skid|gear/.test(match[2]) ? 'skids' : 'rotors';
    if (!/^(what|tell)/.test(match[1])) {
      if (frame && match[1].startsWith('show')) {
        const unavailable = frame(part);
        if (unavailable) return unavailable;
      } else if (select) select(part);
      else return 'Inspect Dragonfly first to highlight individual parts.';
      return hardware[part].name + ' highlighted. ' + hardware[part].fact;
    }
    return hardware[part].fact;
  }
  if (
    /^(?:how (?:does|will) (?:it|dragonfly) (?:talk to earth|communicate(?: with earth)?|send (?:data|pictures) (?:back )?(?:to earth|home))|what does (?:the |its )?(?:antenna|dish) do)$/.test(
      text,
    )
  )
    return hardware.antenna.fact;
  if (
    /^(?:how many rotors (?:does (?:it|dragonfly) have|are there)|how (?:does|can|will) (?:it|dragonfly) fly(?: on titan)?)$/.test(
      text,
    )
  )
    return hardware.rotors.fact;
  if (
    selected &&
    /^(?:what (?:is|are) (?:that|those|these|this)|what(?:'s| is) highlighted|what (?:does|do) (?:that|it|they|those) do)$/.test(
      text,
    )
  )
    return hardware[selected].name + '. ' + hardware[selected].fact;
}
