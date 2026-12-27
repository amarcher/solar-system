// A.G. Davies, J.E. Perry, D.A. Williams & D.M. Nelson, Table S1,
// https://doi.org/10.1038/s41550-023-02123-5 (CC BY 4.0).
// Reduced and rounded by scripts/assets/prepare-io-heat.py.
// JRM ID, north latitude, west longitude, mean unsaturated 4.8 μm spectral radiance, designation.
import { eruption, fountainSource } from './ioEruption';
import raw from '../../data/ioHeat.json';
import { MathUtils, Vector3, type Camera, type Points, type Vector2 } from 'three';
import type { Aim } from './model';
export const catalog = raw as [number, number, number, number, string][];
export const sites = catalog.map(([id, lat, west, radiance, name], index) => {
  const code = 'JRM' + String(id).padStart(3, '0');
  return { index, code, name: name || code, lat, west, radiance };
});
export type IoSite = (typeof sites)[number];
export function measurement(site: IoSite) {
  return site.radiance.toPrecision(3) + ' GW/μm';
}
// The spacecraft views describe the site. They were not necessarily
// taken during the flybys that contributed to this catalog average.
const observations: Partial<Record<string, { fact: string; source: string; label: string }>> = {
  JRM207: {
    fact: 'Loki Patera is a lava lake with islands inside it. A reflection Juno measured suggests parts of the lake are as smooth as glass.',
    source: 'https://www.nasa.gov/missions/juno/nasas-juno-gives-aerial-views-of-mountain-lava-lake-on-io/',
    label: 'NASA · Loki’s lava lake',
  },
  JRM173: {
    fact: 'Pele’s plume left a red ring of sulfur more than 1,300 km across. The amber marker shows a separate infrared reading.',
    source: 'https://science.nasa.gov/photojournal/peles-glow/',
    label: 'NASA · Galileo at Pele',
  },
  JRM168: {
    fact: 'Juno saw a hot ring around Chors Patera, a lava lake about 50 km wide. Scientists think exposed lava around the rim made it shine.',
    source: 'https://science.nasa.gov/photojournal/juno-captures-lava-lake-chors-patera-on-io/',
    label: 'NASA · Chors in infrared',
  },
};
export function ioObservation(site: IoSite) {
  return observations[site.code];
}

export function siteBrief(site: IoSite) {
  const observation = ioObservation(site);
  return (
    'Selected on Io: ' +
    site.name +
    ' (' +
    site.code +
    '), ' +
    Math.abs(site.lat) +
    (site.lat < 0 ? '° south, ' : '° north, ') +
    site.west +
    '° west. Juno JIRAM mean unsaturated spectral radiance at 4.8 μm: ' +
    measurement(site) +
    '. Rank ' +
    brightnessRank(site) +
    ' of ' +
    sites.length +
    ' by this measure. This is a historical infrared measurement, not temperature or total heat output.' +
    (observation ? ' ' + observation.fact + ' Offer “show me the spacecraft image”. Source ' + observation.source : '')
  );
}
export function linkedSite(search: string) {
  const code = new URLSearchParams(search).get('jiram');
  return sites.find((s) => s.code === code);
}

// Keep the original catalog order for vertex IDs. Rank the published
// average unsaturated column only. Equal rounded measurements share a rank.
const ranked = [...sites].sort((a, b) => b.radiance - a.radiance);
export const brightest = ranked[0];
export function brightnessRank(site: IoSite) {
  return ranked.findIndex((s) => s.radiance === site.radiance) + 1;
}
export function nextFainter(site: IoSite) {
  return ranked.find((s) => s.radiance < site.radiance);
}
function namedSite(target: string) {
  const code = target.replace(/^jrm ?(\d{1,3})$/, (_, n) => 'jrm' + n.padStart(3, '0'));
  const matches = sites.filter(
    (s) =>
      s.code.toLowerCase() === code ||
      s.name.toLowerCase() === target ||
      s.name.toLowerCase() === target + ' patera',
  );
  if (matches.length === 1) return matches[0];
}
function query(message: string, onIo: boolean) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella[, ]+/, '')
    .replace(/^(?:(?:can|could) (?:we|you) )?(?:please )?/, '');
  if (!onIo && !/\b(?:on io|io's|patera|jrm ?\d+)\b/.test(text)) return;
  return text.replace(/ on io$/, '').replace(/\bio's /, '');
}
const brightestTarget =
  /^(?:the )?(?:(second|third|next)[ -])?brightest (?:infrared )?(?:hot ?spot|volcano|site|one)$/;
function rankedSite(target: string, current?: IoSite) {
  const match = target.match(brightestTarget);
  if (!match) return;
  if (match[1] === 'next') return current && nextFainter(current);
  if (match[1] === 'second') return ranked[1];
  if (match[1] === 'third') return ranked[2];
  return brightest;
}
export function requestedSite(message: string, onIo = true, current?: IoSite) {
  const target = query(message, onIo)?.match(
    /^(?:show (?:me|us)|see|find|locate|where is|go to|take me to) (.+)$/,
  )?.[1];
  if (!target) return;
  if (current && /^(?:the )?next (?:brightest|hot ?spot|one down)$/.test(target)) return nextFainter(current);
  return rankedSite(target, current) ?? namedSite(target);
}

// Data questions never navigate. Speak ratios from the source values,
// before rounding for the label. Don't infer temperature or current activity.
// https://science.nasa.gov/jupiter/jupiter-moons/io/facts/
// https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/
// Only resolve "here" and "this lava" on Io. Questions never start a flight.
export type IoAnswer = { scene: 'io-flex' | 'io-heat'; answer: string };
export function ioSurfaceAnswer(message: string): IoAnswer | undefined {
  const text = query(message, true);
  if (!text) return;
  if (/^(?:what(?: is|'s)|how (?:high|tall|big) is|tell me about|is) (?:that |this |the )?(?:volcanic )?plume(?: real| live)?$/.test(text))
    return { scene: 'io-heat', answer: 'Galileo saw a plume rise about 75 kilometers over Prometheus on Io. Our imagined eruption reaches about 72 kilometers, with enhanced colors and motion sped up 60 times. Try “Show me Galileo’s photo of the plume”.' };
  if (/^(?:why (?:is (?:it|the plume|that plume) (?:so )?blue|does (?:it|the plume|that plume) look like a fountain)|what are (?:the|those) (?:blue )?(?:strands|threads|filaments|streaks))$/.test(text))
    return { scene: 'io-heat', answer: 'Watch how the grains keep moving sideways as Io’s gravity pulls them back. New Horizons filmed fountain-like strands at a different volcano, Tvashtar. We enhanced the blue to make the arcs easier to follow. The colors and strands here are imagined. ' + fountainSource };
  if (/^how long (?:does (?:a|one|that) grain (?:stay (?:up|aloft|in the air)|take to fall back)|are (?:the|those) grains (?:up|aloft|in the air))$/.test(text))
    return { scene: 'io-heat', answer: 'In our model, a grain reaching 72 kilometers lands about ' + (eruption.flight / 60).toFixed(1) + ' minutes after launch. At 60 times speed that takes about ' + Math.round(eruption.flight / 60) + ' seconds to watch. Lower arcs finish sooner. We assume constant gravity and a flat launch plane.' };
  if (/^why (?:does (?:it|the plume|that plume)|do (?:the |those )?grains) fall back(?: down)?$/.test(text))
    return { scene: 'io-flex', answer: 'Io’s gravity slows the rising grains. They keep moving sideways as they fall, spreading into a canopy. Try “Show me Io flex” to see what powers the eruption.' };
  if (/^(?:why (?:lava|is io (?:so )?volcanic|does io have (?:so many )?volcanoes|is there lava(?: here)?|are there (?:so many )?volcanoes(?: here)?)|what (?:heats io|powers (?:the |these |that |this )?(?:volcanoes|plume|eruption))|where does (?:the|this) heat come from)$/.test(text))
    return { scene: 'io-flex', answer: 'Europa and Ganymede tug on Io in rhythm, keeping its orbit slightly oval. Jupiter stretches Io more up close. The repeated flexing heats the rock inside and fuels volcanoes. Try “Show me Io flex”.' };
  if (/^(?:is (?:this|that|the) (?:lava|glow|eruption) real|are (?:these|those|the) (?:cracks|fissures|lava flows|volcanoes) real|is (?:this|that) (?:live|a real eruption)|is (?:io|this volcano) erupting (?:right )?now)$/.test(text))
    return { scene: 'io-heat', answer: 'The glowing cracks here are imagined. Juno recorded infrared light from hot spots on Io, but those measurements cannot tell us what is erupting right now. Try “Show me Io’s hot spots”.' };
}

// Resolve a pronoun only against a selected JIRAM reading. A question
// about another named site can be answered without turning the globe.
function spotQuestion(text: string, current?: IoSite) {
  const why = text.match(/^(?:why (?:is|was) (.+?) (?:so )?(?:bright|hot|glowing)|what makes (.+?) (?:so )?(?:bright|hot|glow))$/);
  const live = text.match(/^is (.+?) (?:live|(?:still )?(?:erupting|active)(?: (?:right )?now| today)?)$/);
  const hot = text.match(/^how hot (?:is|was) (.+)$/);
  const about = text.match(/^(?:tell (?:me|us) about|what is|what's|what did juno see (?:at|on)) (.+)$/);
  const ring = /^(?:why is there|what (?:is|made|caused)|what's) (?:a|the|that|this) red ring(?: around pele)?$/.test(text);
  const term = why?.[1] ?? why?.[2] ?? live?.[1] ?? hot?.[1] ?? about?.[1];
  const site = ring
    ? (text.endsWith('around pele') ? namedSite('pele') : current?.code === 'JRM173' ? current : undefined)
    : term && (/^(?:it|(?:this|that)(?: (?:one|spot|hot ?spot|site|volcano|dot|glow|light))?)$/.test(term)
      ? current : namedSite(term));
  if (!site) return;
  const fact = ioObservation(site)?.fact;
  if (ring) return fact;
  const value = site.name + ' averaged ' + measurement(site) + ' in Juno’s 4.8 μm infrared observations.';
  if (live) return value + ' These observations span earlier flybys. We can’t tell from them whether it’s erupting now.';
  if (hot) return value + ' A larger area of warm lava can shine as brightly as a smaller, hotter patch. This reading alone can’t give us a temperature.';
  if (why) return value + ' Hot volcanic rock gives off infrared light. Hotter rock or a larger glowing area can brighten the signal. Jupiter’s repeated stretching heats Io inside.';
  if (about) return (fact ? fact + ' ' : '') + value;
}

export function ioReadingAnswer(message: string, onIo: boolean, current?: IoSite) {
  const text = query(message, onIo);
  if (!text) return;
  const detail = spotQuestion(text, current);
  if (detail) return detail;
  const target = text.match(/^(?:what is|what's|which is|which was|what was) (.+)$/)?.[1];
  const top = /^(?:which|what) (?:hot ?spot|volcano|site) (?:is|was) (?:the )?brightest$/.test(text)
    ? brightest
    : target && rankedSite(target, current);
  const caveat =
    'These are historical Juno averages at 4.8 μm from unsaturated observations. They do not tell us temperature, total heat output or what is erupting today.';
  const selected = /^(?:how bright is (?:it|this|this one|this site)|what did juno measure here)$/.test(text);
  const site = selected ? current : top;
  if (site)
    return `${site.name} ranks ${brightnessRank(site)} of ${sites.length} at ${measurement(site)}. ${caveat}`;
  const pair = text.match(
    /^(?:compare|how does|how much brighter is|is) (.+?) (?:and|with|to|compare (?:with|to)|(?:brighter|hotter) than|than) (.+)$/,
  );
  if (!pair) return;
  const resolve = (term: string) =>
    /^(?:it|this|this one|this site)$/.test(term) ? current : (rankedSite(term, current) ?? namedSite(term));
  const a = resolve(pair[1]),
    b = resolve(pair[2]);
  if (!a || !b || a.code === b.code) return;
  const [high, low] = a.radiance >= b.radiance ? [a, b] : [b, a];
  const ratio = high.radiance / low.radiance;
  const contrast =
    ratio === 1
      ? 'The catalog values are tied.'
      : ratio < 1.01
        ? 'The readings differ by less than 1%.'
        : `The reading for ${high.name} was about ${Number(ratio.toPrecision(3))} times the reading for ${low.name}.`;
  return `${high.name} averaged ${measurement(high)} and ${low.name} averaged ${measurement(low)}. ${contrast} ${caveat}`;
}
export const ioHeatBrief =
  'The amber points mark 266 hot spots mapped across multiple Juno JIRAM flybys (Davies et al., doi:10.1038/s41550-023-02123-5). Only the facing hemisphere is visible. Brighter points indicate stronger average infrared emission on a compressed scale. Size and color are illustrative. This historical overlay stays fixed even in the circular comparison. It does not predict eruptions or show heat appearing at conjunction. When a point is selected offer “why is this spot so bright?” or “is it erupting now?”. Otherwise offer “show me the brightest hot spot”, then “show me the next brightest” or “compare Loki and Pele”.';
// USGS mosaic is rolled so zero longitude meets the -X seam. Keep
// JIRAM markers and landing sites on this same body-fixed unit sphere.
// Never use a world-space hit on the magnified tidal ellipsoid.
export function ioNormal(site: IoSite) {
  const phi = MathUtils.degToRad(site.lat);
  const theta = MathUtils.degToRad(-site.west);
  return new Vector3(-Math.cos(theta) * Math.cos(phi), Math.sin(phi), Math.sin(theta) * Math.cos(phi));
}

export function ioSources() {
  const positions = new Float32Array(catalog.length * 3);
  const intensities = new Float32Array(catalog.length);
  sites.forEach((site, i) => {
    const { radiance } = site;
    ioNormal(site).toArray(positions, i * 3);
    intensities[i] = Math.log1p(12 * radiance) / Math.log1p(12 * 50);
  });
  return { positions, intensities };
}

// Only after the globe wins the solid-body raycast. Work in CSS pixels
// so the pick tolerance follows the apparent zoom and tidal deformation.
export function pickIoSite(points: Points, camera: Camera, pointer: Vector2, width: number, height: number) {
  const eye = points.worldToLocal(new Vector3().setFromMatrixPosition(camera.matrixWorld));
  const normal = new Vector3(),
    sight = new Vector3();
  const { position } = points.geometry.attributes;
  let nearest: IoSite | undefined;
  let distance = 10 ** 2;
  for (let i = 0; i < position.count; i++) {
    normal.fromBufferAttribute(position, i);
    if (sight.subVectors(eye, normal).normalize().dot(normal) < 0.085) continue;
    const projected = normal.applyMatrix4(points.matrixWorld).project(camera);
    const gap =
      (((projected.x - pointer.x) * width) / 2) ** 2 + (((projected.y - pointer.y) * height) / 2) ** 2;
    if (gap < distance) {
      nearest = sites[i];
      distance = gap;
    }
  }
  return nearest;
}

// Named destinations turn the camera, while direct taps preserve its pose.
// Ground coordinates match the rolled USGS sphere in ioSources().
export function turnToSite(aim: Aim, bearing: number, pitch: number, seconds: number) {
  const turn = aim.siteTurn ?? aim.ioTurn;
  if (!turn) return;
  turn.elapsed += seconds;
  const t = MathUtils.smootherstep(turn.elapsed, 0, 0.92);
  const latitude = 'normal' in turn ? Math.asin(turn.normal[1]) : MathUtils.degToRad(turn.site.lat);
  const longitude = 'normal' in turn ? Math.atan2(turn.normal[0],turn.normal[2]) : MathUtils.degToRad(-turn.site.west - 90);
  const delta = longitude - bearing - turn.yaw;
  aim.yaw = turn.yaw + Math.atan2(Math.sin(delta), Math.cos(delta)) * t;
  aim.pitch = MathUtils.lerp(turn.pitch, latitude - pitch, t);
  if (t === 1) {
    aim.ioTurn = undefined;
    aim.siteTurn = undefined;
  }
}

export const portraitBrief = (visible: boolean) => visible
  ? 'Amber lights on Io show historical Juno infrared measurements. The map stays fixed to the surface. The comparison does not model individual eruptions. Offer “hide the heat map”.'
  : 'Offer “show the heat map here” to overlay Juno measurements on Io while comparing all three.';

export function portraitReading(question: string, visible: boolean, setVisible: (show: boolean) => void) {
  const text = question.toLowerCase().replace(/[.,?!]/g, ' ').replace(/\s+/g, ' ').trim()
    .replace(/^(?:hey )?stella /, '').replace(/^(?:can|could|would) (?:you|we) /, '').replace(/^please /, '');
  const match = /^(show|see|add|hide|remove|turn on|turn off) (?:me |us )?(?:(?:the|io['’]s|juno['’]s) )?(?:heat map|infrared map|hot spots?|hotspots?)(?: on io)?(?: here| in (?:this|the) comparison)?$/.exec(text);
  if (match) {
    const show = !['hide','remove','turn off'].includes(match[1]);
    setVisible(show);
    return show ? portraitBrief(true) : 'Heat map hidden. The comparison continues.';
  }
  if (visible && /^(?:why (?:don['’]t|do not) (?:they|the (?:lights|spots)) (?:change|move|blink)|what are (?:those|the|these) (?:amber )?(?:lights|spots|glows)|are (?:they|these|those) (?:live|erupting now))$/.test(text))
    return 'Repeated flexing heats Io’s interior. The lights mark volcanic sites measured in infrared over many Juno flybys. They stay on the same terrain because the map combines earlier observations. A stretch does not predict when a volcano will erupt.';
}
