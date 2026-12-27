import { detectorReport, detectorRequest } from '../../data/dragns';

export const detectorNote = 'Gold traces represent gamma rays reaching a detector on a skid. Blue traces represent neutrons bouncing back into a detector inside the craft. The paths, colors, locations and timing are illustrative. No data from Titan are shown.';

// Part numbers come from the twelve printable assemblies in scripts/assets/dragonfly.py.
// Parts 1 and 2 include the two skid rails, so use their local height as well.
export const skidHeight = 0.19;
export type CraftPart = 'antenna' | 'rotors' | 'skids' | 'dragns';
export const partIds = { antenna: 1, rotors: 2, skids: 3, dragns: 4 };
export const hardwareSource =
  'https://science.nasa.gov/blogs/dragonfly/2026/07/09/nasas-dragonfly-clears-key-tests-as-titan-rotorcraft-takes-shape/';
export const dimensionSource = 'https://science.nasa.gov/mission/dragonfly/spacecraft-and-instruments/';
export const rotorDiameter = 1.35;
export const dimensions =
  'NASA lists Dragonfly as 3.85 metres long and wide and 1.75 metres tall. The printable model has approximate proportions.';

export const sampleSource = 'https://ntrs.nasa.gov/citations/20210011122';
export const sampleFact =
  'Dragonfly’s DrACO drill will loosen grains beside a landing skid. A stream of Titan’s dense air will carry them through a tube into a sample cup. The DraMS mass spectrometer will study the molecules in the sample.';
export const sampleNote =
  'The gold trail shows one sample transfer. The route, drill, cup, grain size and timing are illustrated. No results from Titan are implied.';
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
  dragns: {
    name: 'DraGNS',
    fact: 'Dragonfly’s gamma-ray and neutron spectrometer will identify elements in the ground without drilling. This can help the team decide where to drill for samples to study molecules.',
    source: detectorReport.link,
  },
  skids: {
    name: 'Landing skids',
    fact: 'The two long runners under Dragonfly support the craft on the ground. ' + sampleFact,
    source: sampleSource,
  },
};

export function assemblyPart(index: number, height: number): CraftPart | undefined {
  if (index >= 3 && index <= 5) return 'antenna';
  if (index >= 7 && index <= 10) return 'rotors';
  if ((index === 1 || index === 2) && height < skidHeight) return 'skids';
}

export function partBrief(part?: CraftPart) {
  if (!part) return 'Offer “show me the rotors”, “highlight the antenna” or “show me how Dragonfly collects samples”.';
  if (part === 'dragns') return 'DraGNS. ' + hardware.dragns.fact + ' ' + detectorNote +
    ' Offer “show me the drill” to compare. Source: ' + detectorReport.link;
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
    (part === 'skids' ? ' ' + sampleNote + ' Offer “show me the detectors” to compare.' : '') +
    ' The color is a guide. The part may be hidden from this angle. Offer “clear highlight”. Source: ' +
    item.source
  );
}

// Separate questions from commands. A fact request never changes the selection.
// At the sea, “how big is it?” refers to the sea. Only carry explicit
// hardware requests over to the model at the separate dune site.
export function coastHardware(message: string) {
  return /\b(?:dragonfly|dragns|drill|rotors?|skids?|antenna|sampling system)\b/i.test(message);
}

export function craftReading(
  message: string,
  selected: CraftPart | undefined,
  select?: (part?: CraftPart) => void,
  frame?: (part: CraftPart) => string | void,
  flying = false,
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
  if (/^(?:what is dragns|what (?:does|will) dragns (?:measure|do)|how (?:does|will) dragonfly study the ground)$/.test(text) ||
      (selected === 'dragns' && /^(?:what (?:is|are|do) (?:the |those )?(?:gold|blue|gold and blue|blue and gold) (?:dots|lines|traces|particles|signals)(?: mean)?|how is (?:this|it) different from (?:the )?drill)$/.test(text)))
    return hardware.dragns.fact + (selected === 'dragns' ? ' ' + detectorNote : '') + ' Source: ' + detectorReport.link;
  const sampling = /^(?:show(?: me| us)? (?:how (?:dragonfly|it) (?:collects?|takes?|analyzes?) (?:a sample|samples)|(?:the |a |dragonfly's )?(?:sample (?:path|transfer|route)|drill|sampling system))|(?:collect|take|trace|follow) (?:a |the )?sample)$/.test(text);
  if (/^(?:how (?:does|will|can) (?:dragonfly|it) (?:take|collect|analyze) (?:a sample|samples)|what (?:is|are) (?:draco|drams))$/.test(text) ||
      (selected === 'skids' && /^(?:what are (?:the |those )?(?:gold|golden|glowing) (?:dots|grains|particles)|where (?:does|do) (?:the |those )?(?:sample|grains|particles) go|what happens (?:to the sample|next))$/.test(text)))
    return sampleFact + (selected === 'skids' ? ' ' + sampleNote : '') + ' Source ' + sampleSource;
  if (sampling || detectorRequest(text)) {
    const part = sampling ? 'skids' : 'dragns';
    if (flying) return sampling ? 'Wait until Dragonfly lands before sampling.' : 'Wait until Dragonfly lands before inspecting DraGNS.';
    if (frame) {
      const unavailable = frame(part);
      if (unavailable) return unavailable;
    } else if (select) select(part);
    else return 'Inspect the parked Dragonfly first.';
    if (!sampling) return partBrief(part);
    return 'Landing skids highlighted. ' + sampleFact + ' ' + sampleNote;
  }
  if (selected === 'skids' && /^(?:hide|stop|clear) (?:the )?(?:sample (?:path|transfer|route)|sampling)$/.test(text) && select) {
    select();
    return 'Sample path hidden.';
  }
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
      if (flying) return 'Wait until Dragonfly lands before inspecting its parts.';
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
