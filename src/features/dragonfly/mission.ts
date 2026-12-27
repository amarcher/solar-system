import { descentBrief, descentPhoto, type DescentId } from './descent';
import { isSelk, selkBrief, type SelkView } from './selk';
// NASA / Jason Barnes. Local copy resized to 3600 px with cwebp -q 91.
// https://assets.science.nasa.gov/content/dam/science/missions/dragonfly/Titan_Dragonfly_Landing_Area%201%201.jpg
export const source =
  'https://science.nasa.gov/blogs/dragonfly/2026/09/02/nasas-dragonfly-gets-wired-up-while-titan-landing-area-is-named/';
// PIA17655, NASA/JPL-Caltech/ASI/USGS. Unmodified NASA delivery
// https://images-assets.nasa.gov/image/PIA17655/PIA17655~large.jpg
// NASA PIA17655 without labels, delivered at 2746 × 2687.
// https://assets.science.nasa.gov/content/dam/science/psd/solar/2023/09/i/IMG004959.jpg
export const coastSource = 'https://science.nasa.gov/resource/titans-north-unannotated/';
export const radarSource = 'https://science.nasa.gov/resource/titans-north-annotated-with-text/';
export const seas = { kraken: 'Kraken Mare', ligeia: 'Ligeia Mare', punga: 'Punga Mare' } as const;
export type Sea = keyof typeof seas;
// Cassini VIMS T104, NASA/JPL-Caltech/Univ. Arizona/Univ. Idaho.
// https://images-assets.nasa.gov/image/PIA18432/PIA18432~orig.jpg
export const vimsSource = 'https://science.nasa.gov/resource/specular-spectacular/';
// Original JPEG from https://images-assets.nasa.gov/image/PIA07232/PIA07232~orig.jpg
// The frame excludes the white print border. No color or detail enhancement.
export const huygens = {
  instrument: 'disr',
  src: '/scenes/PIA07232.jpg',
  label: 'Huygens · Titan 2005',
  credit: 'ESA/NASA/JPL/University of Arizona · PIA07232 · Processed color',
  source: 'https://science.nasa.gov/resource/first-color-view-of-titans-surface-2/',
  frame: { x: 118, y: 34, width: 310, height: 624, fullWidth: 546, fullHeight: 693 },
} as const;
export const huygensBrief =
  'Huygens photographed Titan’s surface on January 14, 2005. Color was added using measured reflection spectra. The two objects below the middle of the full frame were about 85 cm away. The one on the left was about 15 cm across and the center one about 4 cm. This is a different site from the illustrated Dragonfly dunes. Offer “show me the Huygens descent” for the approach mosaics. ';
// Original 1400 × 788 radar frame distributed by ESA. Depths from
// https://www.jpl.nasa.gov/news/cassini-finds-flooded-canyons-on-titan/
export const canyons = {
  instrument: 'channels',
  src: '/scenes/vid-flumina.jpg',
  label: 'Vid Flumina · Cassini radar',
  credit: 'NASA/JPL-Caltech/ASI',
  source: 'https://www.esa.int/media/methane-flooded-canyons-on-titan',
} as const;
export const canyonBrief =
  'Vid Flumina feeds Ligeia Mare, a different sea from Kraken Mare. Cassini timed radar echoes from the rims and the liquid below. Some channels were 240 to 570 metres deep. That distance runs from the rim down to the liquid surface. The depth of the liquid is a separate question. ';
export const sizeBrief = 'The two rotatable shapes illustrate the published widths, about 15 and 4 centimeters. Ruler marks are one centimeter apart. Their depths, hidden sides, textures and separation are imagined. The original photograph is shown separately.';
export function pebbleCommand(message:string){
 const text=message.toLowerCase().trim().replace(/[.!?]+$/, '').replace(/^(?:hey )?stella,? /,'').replace(/^(?:can|could) (?:we|you) /,'').replace(/^please /,'');
 if(/^(?:compare (?:the |their )?(?:sizes|pebbles|stones|rocks)|(?:see|show) (?:me |us )?(?:their |the )?(?:actual |real |true )?sizes?|show (?:me |us )?(?:them|the pebbles|the rocks) (?:at (?:actual|true|real) size|to scale|in 3d))$/.test(text))return 'sizes';
 if(/^(?:hide (?:the )?(?:models|comparison)|(?:go )?back to (?:the )?photo)$/.test(text))return 'huygens';
}
export type MapView = DescentId | SelkView | 'sizes' | 'canyons' | 'branches' | 'huygens' | 'pebbles' | 'survey' | 'aerial' | 'coast' | 'vims' | 'glint' | 'titan' | 'region' | 'selk' | 'polar' | Sea;
export function isRadar(view?: MapView): view is 'polar' | Sea {
  return view === 'polar' || (!!view && Object.hasOwn(seas, view));
}
export function mapPlate(view: MapView) {
  if (view === 'huygens-descent' || view === 'huygens-low') return view;
  if (isSelk(view)) return 'selkRadar';
  if (view === 'canyons' || view === 'branches') return 'canyons';
  if (view === 'huygens' || view === 'pebbles' || view === 'sizes') return 'huygens';
  if (view === 'coast' || view === 'aerial' || view === 'survey') return 'coast';
  if (view === 'vims' || view === 'glint') return 'vims';
  return isRadar(view) ? 'radar' : 'landing';
}
export function parentMap(view: MapView) {
  if (view === 'huygens-low') return 'huygens-descent';
  if (view === 'huygens-descent') return;
  if (isSelk(view)) return view === 'selkRadar' ? 'selk' : 'selkRadar';
  if (view === 'canyons') return;
  if (view === 'branches') return 'canyons';
  if (view === 'huygens') return;
  if (view === 'pebbles' || view === 'sizes') return 'huygens';
  if (view === 'aerial' || view === 'survey') return 'coast';
  if (view === 'coast') return 'kraken';
  if (view === 'glint') return 'vims';
  if (view === 'titan' || view === 'polar' || view === 'vims') return;
  return isRadar(view) ? 'polar' : 'titan';
}
export const mission =
  'Ahmakiq Undae is the broad dune field south of Selk Crater where NASA plans to land Dragonfly. The mission will investigate organic materials and deposits from the impact. ';
export function mapBrief(view: MapView) {
  if (view === 'huygens-descent' || view === 'huygens-low') return descentBrief(view);
  if (isSelk(view)) return selkBrief(view);
  if (view === 'canyons' || view === 'branches')
    return canyonBrief + (view === 'canyons'
      ? 'Trace the dark branches at upper left into the dark sea on the right. Offer “zoom in”. '
      : 'Enlarged channels. Follow the dark branches as they join. Offer “zoom out”. ') + canyons.credit + ' ' + canyons.source;
  if (view === 'huygens' || view === 'pebbles' || view === 'sizes')
    return huygensBrief + (view === 'sizes'
      ? sizeBrief + ' Both models use the same scale on screen. Offer “back to the photo”.'
      : 'Offer “compare the pebbles”. ' + (view === 'huygens'
        ? 'Offer “zoom in” for the pebbles.' : 'Enlarged foreground. Offer “zoom out”.')) + ' Source ' + huygens.source;
  if (view === 'survey')
    return 'Following an illustrative high-altitude route across Kraken Mare. Cassini radar colors guide the broad shoreline. The light, terrain, flight speed and route are invented. Offer “jump to the middle” to pause halfway or “show the radar” to see the route on Cassini’s mosaic.';
  if (view === 'aerial')
    return 'Artist’s aerial view of northern Titan. The broad shoreline is estimated from the colors of Cassini radar mosaic PIA17655. Haze, sunlight, topography and fine details are imagined. The visitor can pan, so do not identify the current bay. Offer “follow the coastline” to fly across Kraken Mare, “show the radar” for the same center or “fly over Kraken Mare” for a separate invented low flight.';
  if (view === 'coast')
    return 'Unlabeled Cassini radar mosaic of Titan’s north, NASA PIA17655. Dark blue or black marks liquid, brown marks land. False color. The visitor can pan and pinch, so do not assume which coast is centered. Say “jump to the middle” to mark the illustrated route. Drag the gold dot to choose a point and say “resume” to fly from there. Say “tilt the map” for an illustrated perspective or “show the labels” to return to Kraken Mare. The illustrated flyover has no measured location on this map.';
  if (view === 'vims' || view === 'glint')
    return (
      'Cassini near-infrared mosaic, August 21, 2014, NASA PIA18432. ' +
      (view === 'vims'
        ? 'The bright patch at eleven o’clock is sunlight reflected by Kraken Mare. Offer “zoom in”. '
        : 'Centered on the sunglint in southern Kraken Mare. This reflection saturated the instrument. The Sun was 40 degrees above the sea. ') +
      'Offer “show me Kraken Mare on the map” for radar or “fly over Kraken Mare” for an imagined view with a lower Sun. The flight does not recreate this observation.'
    );
  if (isRadar(view))
    return (
      'Cassini radar mosaic of Titan’s north, 2004–2013, NASA/JPL-Caltech/ASI/USGS. False color. Blue and black mark liquid, yellow and white show land. ' +
      (view === 'polar'
        ? 'North pole at center. Kraken Mare is the sprawling sea lower right. Offer “zoom in” or “take me there” for an imagined coast.'
        : 'Centered on ' +
          seas[view] +
          '. ' +
          (view === 'kraken'
            ? 'This is Titan’s largest sea. Offer “hide the labels” to explore its coast. Say “show me Cassini’s glint” to see a real reflection. Offer “fly over Kraken Mare” for an artist’s impression. The simulated passages have no measured location.'
            : view === 'ligeia' ? 'Vid Flumina feeds this sea. Offer “show me Vid Flumina” for the canyon radar image.'
            : 'Offer “zoom out” for the other seas.')) +
      ' Say “close the map” to return.'
    );
  return (
    'Dragonfly landing map. NASA / Jason Barnes. ' +
    mission +
    (view === 'titan'
      ? 'The yellow box locates the region on Titan. Offer “zoom in”. '
      : view === 'selk'
        ? 'The gold ring marks Selk Crater, above the dunes. Offer “show me Selk on radar”. '
        : 'The purple area shows the dune field, roughly 810 kilometers across. Offer “show me Selk”. ') +
    'No precise touchdown point is shown. Say “land there” for an illustrated descent. The 3D terrain is invented. Say “back” to step out.'
  );
}
export function mapCommand(
  message: string,
  view?: MapView,
): MapView | 'back' | 'close' | 'land' | 'flyover' | undefined {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/’/g, "'")
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  if (view === 'survey' && /^(?:pause|stop|hold|hover|freeze)(?: here| there| the flight)?$/.test(text)) return 'aerial';
  if ((view === 'coast' || view === 'aerial') && /^(?:(?:follow|fly along) (?:the )?(?:coast|coastline|route)|resume(?: the flight)?)$/.test(text)) return 'survey';
  if ((view === 'aerial' || view === 'survey') && /^(?:show (?:me )?(?:the )?(?:original )?radar|look straight down|flatten (?:the )?map)$/.test(text)) return 'coast';
  if ((view === 'coast' || view === 'kraken') && /^(?:tilt (?:the )?(?:map|view)|show (?:me )?(?:the )?aerial view)$/.test(text)) return 'aerial';
  if (view === 'kraken' && /^(?:hide|remove) (?:the )?(?:labels|names)$/.test(text)) return 'coast';
  if (view === 'coast' && /^(?:show|restore) (?:the )?(?:labels|names)$/.test(text)) return 'kraken';
  const subject = text.replace(/^(?:show (?:me|us)|see|locate|open|find|zoom (?:in )?on) (?:the )?/, '');
  if (/^(?:follow|fly along) (?:the )?(?:coastline of kraken mare|kraken mare['’]s coast(?:line)?)$/.test(text)) return 'survey';
  if (isSelk(view)) {
    if (/^(?:back to (?:the )?landing map|return to (?:the )?landing map)$/.test(text)) return 'selk';
    if (/^(?:show (?:me )?(?:the )?(?:full|whole) (?:image|map)|reset)$/.test(text)) return 'selkRadar';
    if (/^(?:zoom in|get closer)$/.test(text)) return view === 'selkRadar' ? 'crater' : view;
    if (subject !== text && /^(?:linear )?dunes$/.test(subject)) return 'dunes';
    if (subject !== text && /^(?:selk(?: crater)?|crater|(?:crater )?rim)$/.test(subject)) return 'crater';
    if (/^close (?:the )?(?:image|radar)$/.test(text)) return 'close';
  }
  if (view === 'selk' && /^(?:zoom in|get closer)$/.test(text)) return 'selkRadar';
  if (subject !== text && /^(?:huygens(?:'s|')? (?:descent|approach|descent images|descent mosaics)|(?:the )?descent of huygens)(?: (?:to|on) titan)?$/.test(subject))
    return 'huygens-descent';
  const approach = descentPhoto(view);
  if (approach) {
    if (/^(?:go lower|descend|get closer|zoom in|next (?:photo|image)|follow (?:the )?(?:probe|track))$/.test(text))
      return approach.next;
    if (/^(?:show (?:me |us )?|see |open )(?:the )?(?:touchdown|landing|surface) (?:photo|picture|image)$/.test(text))
      return 'huygens';
    if (/^(?:go back|back|zoom out|pull back|go higher)$/.test(text)) return 'back';
    if (/^(?:close (?:the )?(?:photo|image|map)|exit)$/.test(text)) return 'close';
  }
  if (subject !== text) {
    if (/^(?:selk(?: crater)? (?:on )?radar|(?:cassini(?:'s)? )?radar(?: image| map| mosaic)? of selk(?: crater)?)$/.test(subject)) return 'selkRadar';
    if (/^(?:vid flumina|(?:flooded )?canyons on titan|(?:titan's|cassini's) (?:flooded )?canyons)$/.test(subject)) return 'canyons';
    if (/^(?:huygens(?:'s|')? (?:landing |surface )?(?:photo|picture|image|view)(?: of titan)?|what huygens saw|titan(?:'s)? surface from huygens)$/.test(subject)) return 'huygens';
    if (/^(?:aerial view of kraken mare|kraken mare from above)$/.test(subject)) return 'aerial';
    if (/^(?:kraken mare['’]s (?:shoreline|coastline)|(?:coastline|shoreline) of kraken mare|unlabeled (?:cassini|titan) radar map)$/.test(subject)) return 'coast';
    if (
      /^(?:cassini(?:'s)? (?:(?:sun ?)?glint|reflection|vims(?: image)?)|(?:real |actual )?(?:(?:sun ?)?glint|reflection) (?:on (?:titan|kraken mare)|from cassini))$/.test(
        subject,
      )
    )
      return 'vims';
    if (view === 'kraken' && /^(?:real |actual )?(?:reflection|(?:sun ?)?glint)$/.test(subject)) return 'vims';
    if (view === 'vims' && /^(?:reflection|(?:sun ?)?glint)$/.test(subject)) return 'glint';
    if (
      /^(?:cassini(?:'s)? radar(?: map| mosaic)?(?: of (?:titan|kraken mare))?|titan(?:'s)? (?:northern seas|radar map)|kraken(?: mare)? (?:radar )?map)$/.test(
        subject,
      )
    )
      return 'polar';
    if (/^(?:where kraken mare is|kraken mare on (?:the )?map)$/.test(subject)) return 'kraken';
    if (isRadar(view) || view === 'survey' || view === 'aerial' || view === 'coast') {
      for (const sea of Object.keys(seas) as Sea[]) if (subject === sea || subject === sea + ' mare') return sea;
    }
    if (
      /^(?:dragonfly(?:'s)? (?:landing (?:site|area|region|map)|map)|where dragonfly (?:will land|is going to land))$/.test(
        subject,
      )
    )
      return 'titan';
    if (/^selk(?: crater)?(?: on titan)?$/.test(subject)) return 'selk';
    if (/^ahmakiq(?: undae)?$/.test(subject)) return 'region';
  }
  if (!view || approach) return;
  if (view === 'canyons' || view === 'branches') {
    if (/^(?:zoom in|get closer|show me the branches)$/.test(text)) return 'branches';
    if (/^(?:go back|back|zoom out|pull back)$/.test(text)) return 'back';
    if (/^(?:close (?:the )?(?:photo|image|map)|exit|return to (?:the )?flight)$/.test(text)) return 'close';
    return;
  }
  if (view === 'huygens' || view === 'pebbles' || view === 'sizes') {
    const comparison=pebbleCommand(text);
    if(comparison)return comparison;
    if (/^(?:zoom in|get closer|show me the pebbles)$/.test(text)) return 'pebbles';
    if (/^(?:go back|back|zoom out|pull back)$/.test(text)) return 'back';
    if (/^(?:close (?:the )?(?:photo|image)|exit|return to (?:the )?flight)$/.test(text)) return 'close';
    return;
  }
  if (isRadar(view) || view === 'survey' || view === 'aerial' || view === 'coast' || view === 'glint' || view === 'vims') {
    if (/^(?:zoom in|get closer)$/.test(text))
      return view === 'vims' ? 'glint' : view === 'polar' ? 'kraken' : view === 'kraken' ? 'coast' : view;
    if ((view === 'polar' || view === 'kraken') && /^(?:take (?:me|us) there|let's go there|go there|visit that sea)(?: please)?$/.test(text)) return 'flyover';
    if (/^(?:fly over (?:kraken mare|the sea)|start (?:the )?flyover)$/.test(text)) return 'flyover';
    if (/^(?:go back|back|zoom out|pull back)$/.test(text)) return 'back';
    if (/^(?:close (?:the )?(?:map|image|photo)|exit|return to (?:the )?flight)$/.test(text)) return 'close';
    return;
  }
  if (/^(?:zoom in|get closer|show me the dunes|show me the landing area)$/.test(text)) return 'region';
  if (/^(?:go back|back|zoom out|pull back)$/.test(text)) return 'back';
  if (/^(?:close (?:the )?map|exit)$/.test(text)) return 'close';
  if (/^(?:land(?: (?:there|here|on titan|in the dunes))?|take (?:me|us) (?:down|to the dunes))$/.test(text))
    return 'land';
}

// PIA18432. These answers apply only to the archive or VIMS image.
// The illustrated flight has a different solar elevation and wave field.
export function glintAnswer(message: string) {
  const q = message.trim().toLowerCase().replace(/^stella,? /, '').replace(/[.!?]+$/, '');
  if (/^(?:why (?:is|was) (?:it|that|this|the (?:glint|reflection|spot)) so bright|what (?:is|was) (?:that|the) (?:bright spot|glint|reflection)|what caused (?:that|the) (?:glint|reflection))$/.test(q))
    return 'Kraken Mare acted like a mirror. Cassini was at just the right angle to catch sunlight reflected from the liquid. The Sun was 40 degrees above the local horizon, and the light overwhelmed the infrared detector.';
  if (/^(?:can (?:we|you) see (?:the )?waves|did cassini see (?:the )?waves|does (?:this|that|the glint) (?:show|prove) (?:there (?:were|are) )?waves)(?: (?:in|on) (?:this|that|the) (?:image|photo))?$/.test(q))
    return 'The glint shows reflected sunlight. This mosaic cannot resolve the individual waves you see in the flight. Their shapes and heights are artistic choices.';
  if (/^(?:when was (?:this|that|the) (?:picture|photo|image|mosaic) taken|when did cassini (?:take (?:it|this|that)|see (?:this|that|it|the glint)))$/.test(q))
    return 'Cassini made the observation on August 21, 2014. NASA published the image on October 30, 2014.';
}

export function backToTitanMap(message: string) {
  return /^(?:(?:hey )?stella,? )?(?:(?:go |take me )?back|return) to (?:the )?(?:map|photo|image)[.!]?$/i.test(message.trim());
}
