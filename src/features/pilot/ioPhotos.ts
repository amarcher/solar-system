// Original NASA Photojournal JPEGs. JRM keys refer to the separate JIRAM catalog.
export type IoPhoto = {
  instrument: 'io';
  code: string;
  src: string;
  source: string;
  label: string;
  credit: string;
  description: string;
  aspect: number;
  // First inspection point in image fractions from the top left.
  focus: { x: number; y: number; zoom: number };
};

// Image fractions locate the two published insets, not surface coordinates.
// The illustrated vent has no corresponding Juno catalog identifier.
export const plumePhoto: IoPhoto = {
  code: 'PIA00703',
  instrument: 'io',
  src: '/scenes/PIA00703.jpg',
  source: 'https://science.nasa.gov/photojournal/active-volcanic-plumes-on-io/',
  label: 'Io’s plumes · Galileo',
  credit: 'NASA/JPL · PIA00703',
  description:
    'Galileo imaged Io on June 28, 1997. The upper inset shows Pillan rising about 140 km against space. In the lower inset, look right of Prometheus for the reddish shadow of its roughly 75 km plume.',
  focus: { x: 0.799, y: 0.665, zoom: 3 },
  aspect: 1000 / 800,
};
export const pillan = { x: 0.799, y: 0.326, zoom: 3 };

export function plumeInset(message: string) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we|i) /, '');
  const target = /^(?:show(?: me| us)?|see|find|zoom (?:in )?(?:on|to)) (?:the )?(.+)$/.exec(text)?.[1];
  if (!target) return;
  if (/^(?:pillan(?: patera)?(?:'s)?(?: plume)?|upper inset|taller plume)$/.test(target)) return 'pillan';
  if (/^(?:prometheus(?:'s|')?(?: plume| shadow)?|lower inset|(?:plume )?shadow)$/.test(target))
    return 'prometheus';
}

// The two longitude grids in PIA26525 are 251 pixels apart. A third of
// the plate around each point keeps region 2 in place when switching.
export const voyager = { x: 175 / 651, y: 154 / 415, zoom: 3 };
export const jiram = { ...voyager, x: 426 / 651 };

export function lokiInset(message: string) {
  const match = message.trim().match(/^(?:show(?: me| us)?|switch to|zoom in on) (?:the )?(voyager(?: 1)?|juno|jiram)(?:['’]s)?(?: infrared)?(?: view| image| photo| map)?[.!?]*$/i);
  if (match) return /^v/i.test(match[1]) ? 'voyager' : 'juno';
}

const plates: Partial<Record<string, IoPhoto>> = {
  [plumePhoto.code]: plumePhoto,
  JRM207: {
    code: 'JRM207',
    instrument: 'io',
    src: '/scenes/PIA26525.jpg',
    source:
      'https://science.nasa.gov/photojournal/the-islands-of-loki-as-viewed-by-voyager-1-and-junos-jiram/',
    label: 'Loki · Voyager 1 & Juno',
    credit: 'NASA/JPL-Caltech/SwRI/ASI/INAF/JIRAM · PIA26525',
    description:
      'Compare the islands at Loki Patera in Voyager 1’s view on the left with Juno’s infrared map on the right. Yellow signals stronger infrared emission than blue. The white gap is missing coverage.',
    focus: jiram,
    aspect: 651 / 415,
  },
  JRM173: {
    code: 'JRM173',
    instrument: 'io',
    src: '/scenes/PIA02510.jpg',
    source: 'https://science.nasa.gov/photojournal/peles-glow/',
    label: 'Pele · Galileo',
    credit: 'NASA/JPL/University of Arizona · PIA02510',
    description:
      'Galileo saw Pele in October 1999. The left panel shows the sulfur ring in approximate natural color. In the false-color infrared view on the right, look for the tiny red glow of lava near the center.',
    focus: { x: 0.732, y: 0.463, zoom: 3.2 },
    aspect: 1114 / 567,
  },
  JRM168: {
    code: 'JRM168',
    instrument: 'io',
    src: '/scenes/PIA26371.jpg',
    source: 'https://science.nasa.gov/photojournal/juno-captures-lava-lake-chors-patera-on-io/',
    label: 'Chors · Juno',
    credit: 'NASA/JPL-Caltech/SwRI/ASI/INAF/JIRAM/MSSS · PIA26371',
    description:
      'Juno’s infrared map of Chors Patera from October 15, 2023. The white ring marks the strongest infrared signal. Scientists think lava is exposed around the edge of a cooler crust.',
    focus: { x: 0.455, y: 0.405, zoom: 2 },
    aspect: 3333 / 2500,
  },
};

export function ioPhoto(code?: string) {
  return code && Object.hasOwn(plates, code) ? plates[code] : undefined;
}

export function ioPhotoRequest(message: string, photo: IoPhoto) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we|i) /, '');
  if (
    photo === plumePhoto &&
    /^(?:show(?: me| us)?|see|open|view) (?:the |a )?(?:real |original )?(?:galileo(?:'s)? |spacecraft )?(?:(?:image|picture|photo) of (?:the |that |this |io's )?(?:volcanic )?plumes?|(?:volcanic )?plumes? (?:image|picture|photo)|real plume)$/.test(
      text,
    )
  )
    return true;
  const match = text.match(
    /^(?:show(?: me| us)?|see|open|view) (?:the )?(?:real |original )?(?:(juno|galileo|voyager(?: 1)?|spacecraft)(?:'s)? )?(?:image|photo|picture|observation)(?: of (?:this|that)(?: hot ?spot)?)?$/,
  );
  if (photo === plumePhoto && text.includes('spot')) return false;
  return !!match && (!match[1] || match[1] === 'spacecraft' || photo.label.toLowerCase().includes(match[1]));
}

export function ioPhotoBrief(
  photo: IoPhoto,
  status: 'ready' | 'failed' | 'loading',
  detail: boolean,
  inset?: 'pillan' | 'prometheus' | 'voyager' | 'juno',
) {
  if (status === 'loading') return 'Loading ' + photo.label + '. Wait for the image.';
  if (status === 'failed') return 'Spacecraft image unavailable. Offer to go back.';
  return [
    photo.label,
    inset === 'voyager'
      ? 'Voyager 1 detail. Find the two pale islands left of the number 2. Offer “show me Juno’s view”.'
      : inset === 'juno'
        ? 'Juno infrared detail. The two dark blue islands on the left emit less infrared radiation than the yellow area around them. White is missing coverage. Offer “show me Voyager’s view”.'
        : photo.description,
    photo === plumePhoto
      ? 'A composite using green, violet and near-infrared filters. The illustrated vent is imagined. Offer “show me the shadow” or “show me Pillan”.'
      : 'This is a separate observation from the catalog average.',
    inset === 'pillan'
      ? 'Pillan is enlarged against space.'
      : inset === 'prometheus'
        ? 'Prometheus and its shadow are enlarged.'
        : '',
    detail ? 'Part of the image is enlarged.' : 'The full image is visible.',
    'Offer “back to Io” to return.',
    photo.credit,
    photo.source,
  ]
    .filter(Boolean)
    .join(' ');
}
