const source =
  'https://science.nasa.gov/solar-system/moon/what-you-need-to-know-about-the-march-2025-total-lunar-eclipse/';
export const shadowChapters = [
  {
    scene: 'shadow-earth',
    title: 'A missing crescent',
    line: 'Imagine watching the full Moon on March 14, 2025. How could a bright disk turn copper in a single night? Rewind to the first deep shadow. Watch its curved edge sweep across the familiar dark plains.',
    demo: 'darken',
    discovery:
      'Look closely at the last sliver of direct sunlight. Once it disappears, your eyes can pick out much fainter light. The simulation adjusts exposure to help. The Moon is still full. What could cast a shadow this big?',
    source,
  },
  {
    scene: 'shadow-space',
    title: 'Two shadows',
    line: 'Follow the white path across the two rings. Inside the blue boundary, Earth hides at least part of the Sun. Inside the amber one, it hides the whole Sun. Turn the model. Can one part of the Moon see daylight while another is dark?',
    demo: 'crossing',
    discovery:
      'Watch the last edge slip inside the amber ring. Only then is the whole Moon in totality. The gap between Earth and Moon is shortened here. The two shadow widths at the Moon are to scale with the Moon itself.',
    source,
  },
  {
    scene: 'shadow-tycho',
    title: 'Sunrise behind Earth',
    line: 'Look up from Tycho crater. From here, a lunar eclipse is an eclipse of the Sun. Sunlight skims through the air around Earth. More blue light scatters away, leaving a reddish glow. Where will the first bright sliver break through?',
    demo: 'daylight',
    discovery:
      'Watch the light return. Around seven thirty in the morning, universal time, sunlight starts reaching one edge of the Moon. At Tycho, Earth still covers the Sun for about forty more minutes. Two people on the Moon could report very different skies.',
    source,
  },
] as const;

export type ShadowStop = (typeof shadowChapters)[number]['scene'];
export function isShadowStop(scene?: string | null): scene is ShadowStop {
  return shadowChapters.some((s) => s.scene === scene);
}
export function shadowSide(scene: ShadowStop) {
  return scene === 'shadow-earth' ? 'earth' : scene === 'shadow-space' ? 'space' : 'tycho';
}
export function shadowChapter(query: URLSearchParams) {
  if (
    query.get('journey') !== 'standing-in-shadow' ||
    query.has('viewpoint') ||
    ['scene', 'journey', 'stop'].some((k) => query.getAll(k).length > 1) ||
    query.get('scene') !== 'eclipse'
  )
    return;
  const stop = query.get('stop') ?? 'shadow-earth';
  if (isShadowStop(stop)) return stop;
}
const at = (hour: number, minute: number) => Date.UTC(2025, 2, 14, hour, minute);
export const shadowMaximum = at(6, 58);
export const shadowSpeed = 60;
export function shadowRun(demo: string) {
  switch (demo) {
    case 'darken':
      return { start: at(5, 8), end: shadowMaximum };
    case 'crossing':
      return { start: at(5, 38), end: shadowMaximum };
    case 'daylight':
      return { start: at(7, 29), end: at(9, 25) };
  }
}
export const runningShadow =
  'Playing one simulated minute per second. Wait for the visitor to choose the next view.';
