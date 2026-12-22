import { Vector3 } from 'three';

// MoonOrbit keeps body -X facing Jupiter. The upper arc represents the
// equator, from the Jupiter-facing point to its antipode via body +Z.
export const section = { x: 216, y: 256, r: 127 };
export type TideSite = {
  id: 'far' | 'side' | 'near' | 'near-crossing' | 'far-crossing' | 'arc';
  name: string;
  cosine: number;
  x: number;
  y: number;
};
function point(cosine: number, id: TideSite['id'] = 'arc', name = 'Visit this site'): TideSite {
  return {
    id,
    name,
    cosine,
    x: section.x + section.r * cosine,
    y: section.y - section.r * Math.sqrt(1 - cosine * cosine),
  };
}

// The radial part of the leading tide vanishes where 3 cos² θ = 1.
// https://www.pmf.unizg.hr/_download/repository/A_Student__039_s_Guide_to_Geophysical_Equations.pdf#page=137
const nearCrossing = point(1 / Math.sqrt(3), 'near-crossing', 'Visit the near diamond');
const farCrossing = point(-1 / Math.sqrt(3), 'far-crossing', 'Visit the far diamond');
const side = point(0, 'side', 'Visit the dividing line');
export const tideSites = [
  point(-1, 'far', 'Visit the far side'),
  farCrossing,
  side,
  nearCrossing,
  point(1, 'near', 'Visit the near side'),
];

export function tideNormal(site: TideSite) {
  return new Vector3(-site.cosine, 0, Math.sqrt(1 - site.cosine * site.cosine));
}

// Shared by the touch surface and headset ray. Keep the centre free to
// dismiss. A drag can extend above the arc for finer angular control.
export function tideSiteAt(u: number, v: number, dragging = false) {
  const dx = u * 512 - section.x,
    dy = v * 512 - (512 - section.y);
  const r = Math.hypot(dx, dy);
  if (r < 65 || dy < -55 || (!dragging && r > 195)) return;
  const cosine = dy <= 0 ? Math.sign(dx) : dx / r;
  const site = point(cosine);
  return tideSites.find((s) => Math.hypot(site.x - s.x, site.y - s.y) < (dragging ? 10 : 25)) ?? site;
}

export function tideSiteRequest(message: string, mapVisible=true) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/, '');
  if (
    /^(?:take (?:me|us)|go|jump)(?: to)? where (?:the tide|jupiter's tide) (?:pulls|acts|is) (?:entirely |only )?sideways(?: on the (?:near|far) side)?$/.test(
      q,
    )
  )
    return q.endsWith('far side') ? farCrossing : nearCrossing;
  // Generic place names should only act when the diagram is open.
  if(!mapVisible)return;
  const visit = /^(?:take (?:me|us) to|go to|visit|jump to) (?:the )?(.+)$/.exec(q);
  if (visit) return tideSites.find((s) => s.name.slice('Visit the '.length) === visit[1]);
}

export function tideArrival(site: TideSite) {
  let where: string;
  switch (site.id) {
    case 'near':
      where = 'On the near side. Look up for Jupiter. Here it pulls harder than at the center.';
      break;
    case 'far':
      where =
        'On the far side. Jupiter is beneath us. It pulls the center harder than it pulls us, so the relative arrow points out here too.';
      break;
    case 'side':
      where =
        'On the dividing line. Jupiter’s tide points inward here, half as strongly as the outward tide at either end.';
      break;
    case 'arc':
      where = 'At the selected point on the arc. Ask “which way is Jupiter pulling here?” for a reading.';
      break;
    default:
      where =
        'At the ' +
        (site.cosine > 0 ? 'near' : 'far') +
        ' diamond. The white arrow lies along the surface. In this model the vertical part of Jupiter’s tide is zero here. The sideways pull remains.';
  }
  return where + ' Say “back to my spot” to return.';
}
