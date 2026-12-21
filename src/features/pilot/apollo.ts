// NASA AS11-40-5903, untrimmed 5189 × 5067 scan, scaled to 3584 px wide.
// https://images-assets.nasa.gov/image/as11-40-5903/as11-40-5903~orig.jpg
export const apollo = {
  code: 'apollo11',
  instrument: 'hasselblad',
  src: '/scenes/apollo11.webp',
  source: 'https://starchild.gsfc.nasa.gov/docs/StarChild/space_level2/aldrin.html',
  label: 'Apollo 11 · Tranquility Base',
  credit: 'NASA · Neil Armstrong · AS11-40-5903',
  description: 'Buzz Aldrin on the Moon. Neil Armstrong and part of Eagle are reflected in his visor.',
  aspect: 5189 / 5067,
  focus: { x: 2664 / 5189, y: 445 / 5067, zoom: 7 },
} as const;

export function apolloCommand(message: string, open: boolean) {
  const q = message.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:we|you|i) /, '')
    .replace(/^please /, '').replace(/ please$/, '');
  const subject = q.replace(/^(?:show|open|see|find|visit|take|look at|zoom in on|where is|where's) (?:me |us )?(?:to )?/, '').replace(/^the /, '');
  if (/^(?:apollo ?(?:11|eleven)(?: landing)?|tranquility base|buzz aldrin)(?: (?:photo|photograph|picture|image))?$/.test(subject)) return 'full';
  if (!open) return;
  if (/^(?:zoom in|get closer|(?:neil )?armstrong|neil|photographer|(?:(?:buzz |buzz aldrin|aldrin)'s )?(?:visor|reflection|helmet)|reflection in (?:his|the) visor)$/.test(subject)) return 'spot';
  if (/^(?:pull back|zoom out|(?:whole|full) (?:image|photo|picture))$/.test(subject)) return 'full';
  if (/^(?:(?:go )?back(?: to the moon)?|close(?: the (?:photo|image))?)$/.test(q)) return 'close';
}

export function apolloBrief(status: string, view: 'full' | 'spot' | 'detail') {
  if (status === 'loading') return 'Loading the Apollo 11 photograph. Wait for confirmation.';
  if (status === 'failed') return 'The Apollo 11 photograph could not load. Offer Back.';
  return [
    'Tranquility Base, July 1969. Neil Armstrong photographed Buzz Aldrin on the Moon.',
    view === 'spot'
      ? 'Centered on the visor. The small white figure is Armstrong taking this photograph. Look right for Eagle’s gold landing leg and footpad. Offer “full photo”.'
      : view === 'detail'
      ? 'The visitor has framed a crop. Offer “find Neil Armstrong” to center the visor.'
      : 'Full photograph. Invite the visitor to find the photographer. Say “find Neil Armstrong” to zoom into the reflection in Aldrin’s visor.',
    apollo.credit, apollo.source,
  ].join(' ');
}
