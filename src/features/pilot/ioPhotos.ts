// NASA Photojournal JPEGs, unmodified. Keys are JIRAM catalog identifiers,
// never image coordinates or a claim that both observations are simultaneous.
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

const plates: Partial<Record<string, IoPhoto>> = {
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
    focus: { x: 0.655, y: 0.4, zoom: 2.7 },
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
  const match = text.match(
    /^(?:show(?: me| us)?|see|open|view) (?:the )?(?:real |original )?(?:(juno|galileo|voyager(?: 1)?|spacecraft)(?:'s)? )?(?:image|photo|picture|observation)(?: of (?:this|that)(?: hot ?spot)?)?$/,
  );
  return !!match && (!match[1] || match[1] === 'spacecraft' || photo.label.toLowerCase().includes(match[1]));
}

export function ioPhotoBrief(photo: IoPhoto, status: 'ready' | 'failed' | 'loading', detail: boolean) {
  if (status === 'loading') return 'Loading ' + photo.label + '. Wait for the image.';
  if (status === 'failed') return 'Spacecraft image unavailable. Offer to go back.';
  return [
    photo.label,
    photo.description,
    'This is a separate observation from the catalog average.',
    detail ? 'Part of the image is enlarged.' : 'The full image is visible.',
    'Offer “back to Io” to return.',
    photo.credit,
    photo.source,
  ].join(' ');
}
