import type { NewsItem } from './news';

// Original 2877 x 2480 natural-color MODIS pair from the downloads on this
// page. Both use the same crop and scale. The smaller NASA thumbnail is
// used only in navigation, never as a layer of the comparison.
export const terraReport: NewsItem = {
  title: 'Terra’s Parting Shot',
  published: '2026-12-17',
  link: 'https://science.nasa.gov/earth/earth-observatory/terras-parting-shot/',
  excerpt:
    'NASA’s Terra satellite photographed the Gulf Coast in February 2000 and again in November 2026. Compare its first and last views of the region.',
};
export const terraDates =
  'NASA published this story on December 17, 2026. Terra’s MODIS instrument recorded the Gulf Coast on February 24, 2000 and November 30, 2026. Clouds hide different parts of the coast in each view.';
export function terraDateQuestion(message: string) {
  const q = message.trim().toLowerCase().replace(/[.!?]+$/, '').replace(/^(?:hey )?stella,? /, '');
  return /^(?:when (?:was|were) (?:this|these|that|those|the)(?: (?:story|report|photos?|images?|pictures?))? (?:taken|published|recorded|captured)|when did (?:terra|they) take (?:it|them|these|those|the images)|how old (?:are|is) (?:these|those|the|this)(?: (?:photos?|images?|pictures?))?)$/.test(q);
}

export const terraHome = { x: 0.5, y: 0.64, zoom: 1.45, split: 50 };
export type TerraPose = typeof terraHome;
export const terraCredit =
  'NASA Earth Observatory · Lauren Dauphin · MODIS data from NASA EOSDIS LANCE and GIBS/Worldview';
export function terraBrief(p: TerraPose) {
  const layer =
    p.split === 0
      ? 'Only 2026 is visible.'
      : p.split === 100
        ? 'Only 2000 is visible.'
        : '2000 is on the left, 2026 on the right. Drag the divider or pick a year.';
  return (
    'Terra MODIS Gulf Coast comparison. ' +
    layer +
    ' Natural-color views from February 24, 2000 and November 30, 2026. These were the first and last Terra MODIS views of this region. Terra collected science data through December 1. Cloud cover hides much of the land in 2000 and much of the eastern coast in 2026. These two frames alone cannot measure long-term changes in the Mississippi Delta. Offer “show me 2000”, “show me 2026”, “compare both”, “zoom in”, “show the whole image” or “back to the story”. ' +
    terraCredit +
    '. ' +
    terraReport.link
  );
}

export function terraCommand(message: string, atReport: boolean, current?: TerraPose): TerraPose | undefined {
  const text = message
    .toLowerCase()
    .replace(/[.,?!]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (
    /^(?:show (?:me|us)|open|see|compare|explore) (?:the )?(?:terra(?:’s|'s)? (?:first and last (?:images|views)|parting shot|gulf coast(?: images)?|comparison)|gulf coast (?:from terra|in 2000 and 2026))$/.test(
      text,
    )
  )
    return terraHome;
  if (!atReport) return;
  if (
    /^(?:show (?:me|us)|compare|see|open) (?:the |both )?(?:images|pictures|photos|views|years|both|them)$/.test(
      text,
    )
  )
    return { ...(current ?? terraHome), split: 50 };
  if (!current) return;
  if (
    /^(?:show (?:me|us) |switch to |go to |see )?(?:the )?(?:2000|two thousand|first (?:image|view))$/.test(
      text,
    )
  )
    return { ...current, split: 100 };
  if (
    /^(?:show (?:me|us) |switch to |go to |see )?(?:the )?(?:2026|twenty twenty six|last (?:image|view))$/.test(
      text,
    )
  )
    return { ...current, split: 0 };
  if (/^(?:show (?:me |us )?(?:the )?(?:whole|full) (?:image|view)|reset view)$/.test(text))
    return { ...terraHome, zoom: 0, split: current.split };
  if (/^(?:zoom in|get closer|zoom out|go wider)$/.test(text))
    return {
      ...current,
      zoom: Math.min(
        6,
        Math.max(0.1, (current.zoom || 1) * (text === 'zoom in' || text === 'get closer' ? 1.7 : 1 / 1.7)),
      ),
    };
}

// All gestures and both layers use one common normalized registration.
export function frameTerra(p: TerraPose, w: number, h: number) {
  const scale = Math.max(w / 2877, h / 2480);
  const zoom = Math.min(6, Math.max(p.zoom, Math.min(w / 2877, h / 2480) / scale));
  const width = 2877 * scale * zoom,
    height = 2480 * scale * zoom;
  const bound = (v: number, f: number) => Math.max(Math.min(0.5, f), Math.min(v, Math.max(0.5, 1 - f)));
  const x = bound(p.x, w / (2 * width)),
    y = bound(p.y, h / (2 * height));
  return { x, y, zoom, width, height, left: w / 2 - x * width, top: h / 2 - y * height };
}
