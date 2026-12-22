import { odyssey, odysseySpots } from '../features/curiosity/odyssey';
import { earthset, earthsetSpots, earthsetNotes } from '../data/earthset';
import { haumea, layers } from '../data/haumea';

export const marsPlate = {
  ...odyssey, spots: { crater: odysseySpots.crater, rim: odysseySpots.rim, mountain: odysseySpots.mountain, dunes: odysseySpots.dunes }, aspect: 3021 / 1515,
  title: 'Mars Odyssey orbital images',
  alt: 'Three separate strips of Mars. Gale Crater’s rim and Mount Sharp occupy the central strip.',
  notes: 'These separate views were taken before Odyssey entered safe mode on November 6, 2026. The middle strip runs from Gale’s rim to Mount Sharp. Curiosity’s earlier panorama shows the crater from beyond the edge of this image.',
};
export const earthsetPlate = {
  ...earthset, photograph: true, spots: earthsetSpots, aspect: 3 / 2, subjectWidth: .58,
  title: 'Earthset',
  alt: 'A blue and white crescent Earth slips behind the cratered lunar horizon.',
  notes: earthsetNotes,
};
export const haumeaPlate = {
  // Keep the entire world between x=.16 and x=.78 visible in portrait.
  ...haumea, spots: layers, aspect: 16 / 9, subjectWidth: .72,
  title: 'Inside Haumea',
  alt: 'Artist’s cutaway of a flattened world with a possible rocky core inside a shell of blue ice.',
  notes: 'Hubble tracked Haumea’s two moons over 20 years. Their paths reveal how gravity varies around this fast-spinning world. A uniform interior couldn’t explain the measurements. The layers shown here are one possibility.',
};
