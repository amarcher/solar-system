// These are geological analogues, not mapped landing sites.
const examples = {
  ganymede: {
    source: 'https://science.nasa.gov/photojournal/grooves-and-craters-on-ganymede/',
    reference: 'PIA01059',
    observation: 'Galileo saw sets of narrow ridges on broader ones in Nippur Sulcus. Some neighboring ridges there are 1 to 2 km apart.',
  },
  callisto: {
    source: 'https://science.nasa.gov/photojournal/callisto-close-up-with-jagged-hills/',
    reference: 'PIA03455',
    observation: 'Galileo saw icy knobs about 80 to 100 m tall in one region. Dark dust may collect between them as the ice erodes.',
  },
};

export function terrainExample(id: string) {
  if (id === 'ganymede' || id === 'callisto') return examples[id];
}

export function galileoContext(id: string) {
  const example = terrainExample(id);
  return example
    ? ' ' + example.observation + ' This flight borrows those forms with exaggerated relief. The site and sizes here are imagined. NASA Galileo ' + example.reference + ' ' + example.source
    : '';
}
