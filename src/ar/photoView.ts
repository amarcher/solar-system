import { angel, angelBrief, angelGuide, angelRequest, angelSpots } from '../features/atlas/snowAngel';
import { ringPhoto, ringPhotoBrief, ringPhotoRequest } from '../features/pilot/ringPhoto';
import { selfie, selfieBrief, selfieBridge, selfieCommand, selfieSpots } from '../features/curiosity/selfie';
import { lmc, lmcSpots, lmcGuide, lmcRequest, lmcSpan } from '../features/atlas/lmc';
import { apollo, apolloBrief, apolloCommand } from '../features/pilot/apollo';
import { earthset, earthsetBrief, earthsetCommand, earthsetSpots } from '../data/earthset';
import { haumea, haumeaCommand, haumeaBrief, layers } from '../data/haumea';
import { odyssey, odysseyBrief, odysseyBridge, odysseyCommand, odysseySpots } from '../features/curiosity/odyssey';
import { spiral, spiralBrief, spiralRequest, spiralSpots } from '../features/atlas/spiral';
import { isSelk, selkRadar, selkDetails, selkBrief } from '../features/dragonfly/selk';
import { windRequest, type Winds } from '../features/pilot/jovianWind';
import { goldBrief, goldCommand, goldCredit, goldInfrared, goldReport, goldVisible } from '../voice/escapade';
import { orionOffer as replayOffer } from '../features/clipper/orion';
import type { Flyby } from '../features/clipper/model';
import { melasPlate, olympusPlate, reliefBrief, reliefView } from './melasModel';
import { RoverView, roverImage, singingImage } from './roverView';
import { clipperBrief, clipperCommand, clipperImage, clipperReport } from '../voice/clipper';
import { terraCommand, terraCredit, terraDates, terraHome, terraReport } from '../voice/terra';
import { auroraPhoto, auroraPhotoBrief } from '../features/pilot/auroraPhoto';
import { jiram, voyager, lokiInset, ioPhoto, ioPhotoBrief, plumePhoto, plumeInset, pillan } from '../features/pilot/ioPhotos';
import { fornax, fornaxBrief, fornaxRequest, fornaxSpots, fornaxProcessing, fornaxSpan } from '../features/atlas/fornax';
import { coronagraph, ObservationSequence } from './observationSequence';
import { gale, galeBrief, galeCenter, galeDetail, showGale } from '../features/curiosity/sunset';
import { hexagon, hexagonBrief, hexagonDetail, showHexagon, stormCenter } from '../features/rings/hexagon';
import { clipBrief, type ClipStatus } from '../voice/coronagraph';
import { jupiterCloudMap } from '../data/textureManifest';
import { blueMarble } from '../features/pilot/stormScale';
import { redSpot, jupiterPhotoRequest, photoBrief as opalBrief } from '../features/pilot/opal';
import { romanOrion, orionBrief } from '../features/atlas/romanOrion';
import { descentPhoto, descentBrief } from '../features/dragonfly/descent';
import { canyons, canyonBrief, huygens, huygensBrief, sizeBrief, pebbleCommand, mapCommand, mission, source } from '../features/dragonfly/mission';
import { abell, abellBrief, abellRequest, abellSpots } from '../features/atlas/abell';
import { Vector3, Vector2 } from 'three';
import { ROMAN_GALACTIC_CENTER } from "../data/romanGalacticCenter";
import { orionDivider, orionPair, orionOffer, orionComparison, Plate, globules, northern, supernova, mosaicFor } from '../features/atlas/mosaics';
import { archiveRequest as telescopeRequest, adjacentPhoto as adjacentTelescope } from '../features/atlas/targets';
import { surveyRequest } from '../features/dragonfly/survey';
import { cassini, coastView, pinpoint, seekCoast } from './cassini';
export { archive } from '../features/atlas/targets';
import { anchorInFront } from './arPlacement';

export const clipperPair = {
  instrument: 'e-themis',
  label: 'Europa Clipper · Earth',
  src: clipperImage,
  credit: 'NASA/JPL-Caltech/ASU · PIA26821 · Assigned colors · Approximate visual alignment',
  source: clipperReport.link,
} as const;

export const goldPair = {
  instrument: 'visions',
  label: 'Infrared · Gold · Visible',
  src: goldInfrared,
  later: goldVisible,
  credit: 'VISIONS · 9 Nov 2026 · Approximate visual alignment · ' + goldCredit,
  source: goldReport.link,
} as const;

export const terraPair = {
  instrument: 'modis',
  label: '2000   ·   Terra   ·   2026',
  src: '/scenes/terra/2000.jpg',
  later: '/scenes/terra/2026.jpg',
  credit: terraCredit,
  source: terraReport.link,
} as const;

export const opal = {
  instrument: 'opal',
  src: jupiterCloudMap.variants[0].path,
  label: 'Jupiter · Hubble 2019',
  credit: jupiterCloudMap.provenance.credit + ' · CC BY 4.0',
  source: jupiterCloudMap.provenance.sourceUrl,
} as const;

export const earthStorm = {
  ...opal,
  label: 'Earth for scale',
  credit: 'Wind paths when enabled · Wong et al. 2021, HST WFC3, June 2019 · Approximate scale · Apollo 17, 1972 / NASA · Hubble OPAL, June 2019 · ' + opal.credit,
} as const;

function spotCrop() {
  // HTML image rows run downwards, texture coordinates upwards.
  return { detail: new Vector2(redSpot.x, 1 - redSpot.y), marker: 'The gold ring surrounds the Great Red Spot.' };
}


function radarDetail(feature: keyof typeof selkDetails) {
  const {x, y, label} = selkDetails[feature];
  return {feature, marker: label, detail: new Vector2(x, 1-y)};
}

const landingMap = {
  instrument: 'landing',
  src: '/scenes/ahmakiq.webp',
  label: 'Dragonfly · Landing region',
  credit: 'NASA / Jason Barnes · Ahmakiq Undae and Selk Crater',
  source,
} as const;

// Same inset as the desktop map. Coordinates identify the dune field
// and crater, never a proposed touchdown point.
function landingFeature(crater: boolean) {
  return crater
    ? { feature: 'selk' as const, marker: 'The gold ring marks Selk Crater above the dunes.', detail: new Vector2(.815, .926) }
    : { feature: 'region' as const, marker: 'The gold ring points into the purple dune field, Ahmakiq Undae.', detail: new Vector2(.75, .85) };
}

export function placePhoto(head: Vector3, heading: Vector3) {
  const anchor = anchorInFront(head, heading, { distance: 1.6, drop: 0.015 });
  const yaw = Math.atan2(head.x - anchor.x, head.z - anchor.z);
  return { anchor, yaw };
}

export function photoView(id: string, head: Vector3, heading: Vector3, fromReport = false) {
  const goldSplit = id === 'escapade-ir' ? 1 : id === 'escapade-visible' ? 0 : id === 'escapade' ? .5 : undefined;
  const landing = id === 'landingMap' || id === 'selk' || id === 'region';
  const coast = id === 'coast' || id === 'survey' || id === 'aerial' ? coastView(id) : undefined;
  const image = descentPhoto(id) ?? (id === apollo.code ? apollo : id === 'earthset' ? earthset : id === 'haumea' ? haumea : id === 'curiosity-selfie' ? selfie : id === 'odyssey' ? odyssey : isSelk(id) ? selkRadar : id === ringPhoto.code ? ringPhoto : id === auroraPhoto.code ? auroraPhoto : id === 'gale-sunset' ? gale : id === 'hexagon' ? hexagon : id === 'earth-storm' || id === 'earth-over' || id === 'storm-winds' ? earthStorm : id === 'olympus' ? olympusPlate : id === 'melas' ? melasPlate : id === 'perseverance' ? singingImage : id === 'curiosity' ? roverImage : id === 'clipper-earth' ? clipperPair : goldSplit !== undefined ? goldPair : id === 'terra' ? terraPair : ioPhoto(id) ?? (id === 'canyons' ? canyons : id === 'huygens' ? huygens : coast ? cassini.coast : id === 'beta-carinae' ? coronagraph : id === 'opal' || id === 'red-spot' ? opal : landing ? landingMap : id === 'polar' || id === 'kraken' ? cassini.polar : id === 'vims' ? cassini.vims : mosaicFor(id)));
  if (!image) return;
  const { anchor, yaw } = placePhoto(head, heading);
  const storm = id === 'red-spot' ? spotCrop() : undefined;
  const target = id === 'kraken' ? pinpoint(true,'zoom in') : undefined;
  const site = id === 'crater' || id === 'dunes' ? radarDetail(id) : landing && id !== 'landingMap' ? landingFeature(id === 'selk') : undefined;
  return { canyon:undefined as import('./melasFlight').MelasFlight | undefined, winds: (id === 'storm-winds' ? 'flow' : 'off') as Winds, earth: image === earthStorm ? { direct: false, value: id === 'earth-over' ? 0 : 1 } : undefined, flyby: undefined as Flyby | undefined, relief: image === olympusPlate ? reliefView('olympus') : image === melasPlate ? reliefView() : undefined, rover: image === singingImage ? new RoverView('perseverance') : image === roverImage ? new RoverView() : undefined, divider: image === orionPair || image === goldPair || image === terraPair || image === clipperPair ? {value: goldSplit ?? .5} : undefined, coast, player:image === coronagraph || image === gale || image === hexagon ? new ObservationSequence(image) : undefined,
    descentOrigin: undefined as import('../features/dragonfly/descent').DescentId | undefined,
    roverOrigin: undefined as { id: 'curiosity-selfie' | 'odyssey'; detail?: Vector2 } | undefined,
    pebbles:false, playback:'loading' as ClipStatus, galaxy: undefined as number | undefined, image, anchor, yaw, fromReport, credits: false, feature: site?.feature ?? target?.feature, marker: storm?.marker ?? site?.marker ?? target?.marker, status: 'loading' as 'loading' | 'ready' | 'failed', detail: storm?.detail ?? site?.detail ?? target?.detail };
}
export type PhotoView = NonNullable<ReturnType<typeof photoView>>;

export function adjacentPhoto(view: PhotoView, step: 1 | -1) {
  const {image} = view;
  if (image === apollo) return apollo.code;
  if (image === earthset) return 'earthset';
  if (image === haumea) return 'haumea';
  if (image === selfie) return 'curiosity-selfie';
  if (image === odyssey) return 'odyssey';
  if (image === selkRadar) return 'selk';
  if (image === auroraPhoto || image === ringPhoto) return image.code;
  if (image === gale) return 'gale-sunset';
  if (image === hexagon) return 'hexagon';
  if (image === coronagraph) return 'beta-carinae';
  if (image === opal || image === earthStorm) return 'opal';
  if (image === olympusPlate) return 'olympus';
  if (image === melasPlate) return 'melas';
  if (image === singingImage) return 'perseverance';
  if (image === roverImage) return 'curiosity';
  if (image === clipperPair) return 'clipper-earth';
  if (image === goldPair) return 'escapade';
  if (image === terraPair) return 'terra';
  if ('instrument' in image && image.instrument === 'io') return image.code;
  if ('instrument' in image) return image.instrument === 'radar' ? 'vims' : 'polar';
  return adjacentTelescope({image},step);
}

export function archiveRequest(message:string, current?:PhotoView) {
  if (apolloCommand(message, false)) return apollo.code;
  if (earthsetCommand(message, false)) return 'earthset';
  if (haumeaCommand(message, false)) return 'haumea';
  if (selfieCommand(message, false)) return 'curiosity-selfie';
  if (odysseyCommand(message, false)) return 'odyssey';
  if (showGale(message)) return 'gale-sunset';
  if (showHexagon(message)) return 'hexagon';
  if (/^(?:hey )?(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you|i) )?(?:show|see|explore|open|fly|take|bring) (?:(?:me|us) )?(?:(?:to|through|over|into) )?(?:the )?(?:valles marineris|melas chasma|olympus mons)(?: on mars)?[.!?]?$/i.test(message.trim())) return /olympus/i.test(message) ? 'olympus' : 'melas';
  if (current?.relief && /^(?:next|previous) (?:photo|image|picture)[.!?]?$/i.test(message.trim())) return;
  if (current?.image === selkRadar) {
    const local = mapCommand(message, 'selkRadar');
    if (local === 'selk') return 'selk';
    if (isSelk(local)) return; // pointOut keeps the existing texture and pose.
  }
  const approach = current && 'instrument' in current.image && current.image.instrument === 'disr-descent' ? current.image : undefined;
  const command = mapCommand(message, approach?.id ?? current?.coast?.mode ?? (current?.feature === 'Kraken Mare' ? 'kraken' : undefined));
  if (current?.coast && (command === 'back' && /zoom out|pull back/i.test(message) || /^(?:show (?:me )?(?:the )?(?:whole|full) (?:image|photo|map)|locate kraken mare)[.!?]?$/i.test(message.trim()))) return 'kraken';
  if (command === 'coast' || command === 'aerial' || command === 'survey') return command;
  if (command === 'selkRadar') return command;
  if (command === 'canyons') return 'canyons';
  if (command === 'huygens' || command === 'huygens-descent' || command === 'huygens-low') return command;
  if (approach) return;
  if (command === 'titan') return 'landingMap';
  if (command === 'region' || command === 'selk') return command;
  if (command === 'polar' || command === 'vims' || command === 'kraken') return command;
  const image = current?.image;
  if (image === opal || image === earthStorm || image === coronagraph || image === gale || image === hexagon) return telescopeRequest(message);
  if (image && 'instrument' in image) {
    if (image === apollo || image === selkRadar || image === earthset || image === haumea || image === selfie || image === odyssey) return;
    if (image.instrument === 'mastcam' || image.instrument === 'iss' || image.instrument === 'stis' || image.instrument === 'io' || current?.divider) return;
    if (/^(?:next|previous) (?:photo|image|picture)[.!?]?$/i.test(message.trim())) return image.instrument === 'radar' ? 'vims' : 'polar';
    return telescopeRequest(message);
  }
  return telescopeRequest(message,image ? {image} : undefined);
}

export function photoBrief(view: PhotoView, immersive=false) {
  if(view.canyon && immersive)return view.canyon.brief();
  const {image} = view;
  if (view.flyby) return view.flyby.brief(false);
  if ('instrument' in image) {
    if (image === earthset) {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Earthset photograph unavailable. Offer Back.' : 'Loading Earthset photograph.';
      const spot = Object.values(earthsetSpots).find(p=>view.detail?.x===p.x && view.detail.y===1-p.y);
      return earthsetBrief + ' ' + replayOffer + (spot ? ' Enlarged ' + spot.name + '.' : view.detail ? ' Free crop.' : ' Full Earthset photograph.');
    }
    if (image.instrument === 'cutaway') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Haumea artwork unavailable. Offer Back.' : 'Loading Haumea artwork.';
      const spot = Object.values(layers).find(p=>view.detail?.x===p.x && view.detail.y===1-p.y);
      return haumeaBrief + (spot ? ' Enlarged ' + spot.name + '.' : view.detail ? ' Free crop.' : ' Full cutaway.');
    }
    if (image === selfie) {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Curiosity selfie unavailable. Offer Back.' : 'Loading Curiosity’s selfie.';
      const spot = Object.values(selfieSpots).find(p => view.detail?.x === p.x && view.detail.y === 1-p.y);
      return selfieBrief + (spot ? ' Enlarged ' + spot.name + '.' : view.detail ? ' Free crop.' : ' Full selfie.');
    }
    if (image.instrument === 'themis') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Odyssey images unavailable. Offer Back.' : 'Loading Odyssey images.';
      return odysseyBrief + (view.detail ? ' Enlarged detail.' : ' Full triptych.');
    }
    if (image.instrument === 'mola') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Mars elevation data unavailable. Offer Back.' : 'Loading the Mars elevation model.';
      return reliefBrief(view.relief!,immersive?'vr':'xr');
    }
    if (image.instrument === 'mastcam') {
      if(view.rover?.singing && view.status!=='ready') return view.status==='failed' ? 'Perseverance panorama unavailable.' : 'Loading Perseverance’s panorama.';
      if (view.status !== 'ready') return view.status === 'failed' ? 'Curiosity panorama unavailable.' : 'Loading Curiosity’s panorama.';
      return view.rover!.brief + (view.roverOrigin ? ' ' + (view.roverOrigin.id === 'odyssey' ? odysseyBridge : selfieBridge) : '') + ' A curved photograph. Drag across the view to pan or tap a detail to magnify. ' + view.rover!.snapshot();
    }
    if (image.instrument === 'visions') {
      if (view.status !== 'ready') return view.status === 'failed'
        ? 'ESCAPADE image comparison unavailable. Offer Back.' : 'Loading both ESCAPADE images.';
      return goldBrief(view.divider!.value * 100) +
        (view.detail ? ' Drag to pan or zoom out to compare.' : ' Drag to compare. Select a detail to enlarge it.') +
        (view.fromReport ? ' Offer “back to the story”.' : '');
    }
    if (image.instrument === 'e-themis') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Europa Clipper scan unavailable.' : 'Loading Europa Clipper’s infrared scan of Earth.';
      return clipperBrief(view.divider!.value * 100) + ' Offer “show me the flyby” to see the predicted path. ' + image.credit +
        (view.detail ? ' Enlarged crop. Drag to pan or say “zoom out” before moving the divider.' : ' Drag across Earth to compare. Select a detail to enlarge it.') +
        (view.fromReport ? ' Offer “back to the story”.' : '');
    }
    if (image.instrument === 'modis') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Terra images unavailable.' : 'Loading both Terra images.';
      const split = view.divider!.value;
      return ['Terra MODIS Gulf Coast comparison.', terraDates,
        split === 0 ? 'Only 2026 is visible.' : split === 1 ? 'Only 2000 is visible.' : '2000 is on the left and 2026 on the right.',
        'Drag across the full image to compare years. Select a detail to enlarge it. Offer “show me 2000”, “show me 2026” or “compare both”.',
        'These two views alone cannot measure long-term coastline change.',
        view.fromReport ? 'Offer “back to the story”.' : '', image.credit, image.source].join(' ');
    }
    if (image === apollo) {
      const visor = view.detail?.x === apollo.focus.x && view.detail.y === 1 - apollo.focus.y;
      return apolloBrief(view.status, !view.detail ? 'full' : visor ? 'spot' : 'detail');
    }
    if (image.instrument === 'iss') return ringPhotoBrief(view.status, view.detail?.x === image.focus.x && view.detail.y === 1 - image.focus.y);
    if (image.instrument === 'stis') return auroraPhotoBrief(view.status, !!view.detail);
    if (image.instrument === 'io') {
      const detail = image === plumePhoto && view.detail;
      const inset = detail && detail.x === image.focus.x
        ? detail.y === 1 - pillan.y ? 'pillan' : detail.y === 1 - image.focus.y ? 'prometheus' : undefined
        : undefined;
      return ioPhotoBrief(image, view.status, !!view.detail, inset ?? lokiPanel(view));
    }
    if (image.instrument === 'gale-sunset') return galeBrief(view.playback, !!view.detail);
    if (image.instrument === 'hexagon') return hexagonBrief(view.playback, !!view.detail);
    if (image.instrument === 'coronagraph') return clipBrief(view.playback, view.fromReport) +
      (view.status==='ready' ? ' Tap to toggle playback or drag across the screen to select a frame. ' + image.credit : '');
    if (image.instrument === 'opal') {
      const brief = opalBrief(view.earth ? 'earth' : view.marker ? 'spot' : view.detail ? 'detail' : 'full', view.status, true);
      return view.status === 'ready' ? [brief, view.marker, image.credit, image.source, view.earth && blueMarble.source].filter(Boolean).join(' ') : brief;
    }
    if (image.instrument === 'channels') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Canyon radar unavailable.' : 'Loading canyon radar.';
      return canyonBrief + (view.detail ? 'Detail selected. ' : 'Trace the dark channels at upper left into the sea on the right. Offer “zoom in”. ') + image.credit + ' ' + image.source;
    }
    if (image.instrument === 'disr-descent') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Huygens mosaic unavailable. Offer “back”.' : 'Loading Huygens mosaic. Wait for confirmation.';
      return descentBrief(image.id);
    }
    if (image.instrument === 'disr') {
      if (view.status === 'loading') return 'Loading the Huygens photograph. Wait for confirmation.';
      if (view.status === 'failed') return 'Huygens photograph unavailable. Offer “back”.';
      return huygensBrief + (view.pebbles ? sizeBrief+' The models are life-size in the headset. Drag either shape to turn it. Offer “back to the photo”. ' : 'Offer “compare the pebbles”. ') + (view.detail ? 'Detail selected. ' : 'Select a pebble to enlarge it. ') + image.credit + ' ' + image.source;
    }
    if (image.instrument === 'selk-radar') {
      if (view.status !== 'ready') return view.status === 'failed' ? 'Selk radar unavailable.' : 'Loading Selk radar. Wait for confirmation.';
      const selected = view.marker && isSelk(view.feature) ? view.feature : undefined;
      return selkBrief(selected ?? 'selkRadar') +
        (view.detail && !selected ? ' The visitor enlarged a custom area. Do not infer what is centered.' : '');
    }
    if (image.instrument === 'landing') {
      if (view.status === 'loading') return 'Loading Dragonfly map. Wait for confirmation.';
      if (view.status === 'failed') return 'Dragonfly map unavailable. Offer “back”.';
      return [image.label, image.credit, mission, view.marker ?? (view.detail ? 'The visitor enlarged a detail.' : 'The yellow box locates the purple dune field shown in the inset.'),
        'No precise touchdown point is shown. Offer “find Selk Crater”, “find Ahmakiq Undae” or “show me Selk on radar”.', source].join(' ');
    }
    if (view.status === 'loading') return 'Loading Cassini image. Wait for confirmation.';
    if (view.status === 'failed') return 'Cassini image unavailable. Offer “back to the model”.';
    if (view.coast) return [
      view.coast.mode === 'coast' ? 'Cassini radar crop of Kraken Mare.' : 'Kraken Mare relief model. The coast is estimated from radar colors. All heights and lighting are imagined.',
      view.coast.mode === 'survey' ? 'A marker follows an illustrative route. Offer “pause here” or “show the radar”.' :
        'Tap the map to switch between radar and relief. Offer “follow the coast” or “back”.',
      view.coast.route ? 'Select or drag the gold route to pause at a point. Say “resume” to continue.' : 'Say “jump to the middle” to mark the route.',
      image.credit, image.source,
    ].join(' ');
    const radar = image.instrument === 'radar';
    return [
      '[Headset photo] ' + image.label + '. ' + image.credit + '.',
      radar ? 'Cassini radar of Titan’s north, 2004–2013. Dark blue and black mark liquid. Offer “find Kraken Mare”, “find Ligeia Mare”, “find Punga Mare” or “show me the coastline of Kraken Mare” for a closer radar crop.'
        : 'Cassini VIMS, August 21, 2014. The Sun was 40 degrees above Kraken Mare. Offer “find the glint”.',
      view.marker ?? (view.detail ? 'The visitor enlarged a detail.' : 'Full image.'),
      view.fromReport ? 'Offer “back to the story”.' : '',
      'Historical observation. The illustrated flight has invented shores and different light. Say “next photo” to switch instruments or “back” to return.', image.source,
    ].join(' ');
  }
  if (view.status === 'loading') return 'Loading the telescope image. Wait for confirmation.';
  if (view.status === 'failed') return 'The telescope image failed to load. Offer “next photo” or “back to the model”.';
  if (image === orionPair) return '[Headset photo] ' + orionComparison +
    (view.divider?.value === 0 ? ' Only Roman is visible.' : view.divider?.value === 1 ? ' Only Hubble is visible.' : '') +
    ' Hold a trigger or pinch and move sideways. Select to magnify a detail, then select again to return. ' +
    'Say “show me the Roman image” or “show me the Hubble image” for the separate originals. ' + image.credit;
  return [
    '[Headset photo] ' + view.image.label + '. Credit ' + view.image.credit + '.',
    'Enlarged flat telescope image, not the actual angular size or a 3D reconstruction.',
    image === angel ? angelBrief : image === lmc ? lmcGuide : image === spiral ? spiralBrief : image === fornax ? fornaxBrief + " " + fornaxProcessing : image === romanOrion ? orionBrief : image === abell ? abellBrief : image.telescope === 'Roman' ? 'Infrared mosaic with assigned colors. The black hole itself is unresolved.' : '',
    image === romanOrion || image === mosaicFor('orion') ? orionOffer : '',
    !view.fromReport ? 'Archive photograph. Do not describe it as a current news image.' : '',
    view.image === mosaicFor('orion') ? 'The Orion Nebula mosaic includes ground-based imagery. The Trapezium stars illuminate the nebula.' :
    view.marker ?? (image === angel ? angelGuide : image === spiral ? 'Offer “find the galaxy center” or “show me the spiral arm”.' : image === lmc || image === abell || image === fornax || image === romanOrion ? '' : view.image === supernova ? 'Offer “where is the supernova?”' :
      view.image === northern ? 'Offer “show me the first globule”.' : 'Offer “where is Sagittarius A star?”'),
    view.detail ? 'A detail is enlarged. Select again for the full frame.' : 'Point and select a detail to enlarge it.',
    view.fromReport ? 'Offer “back to the story” to hear the report.' : '',
    'Say “next photo” or “previous photo” to browse the archive and “back to the model” to leave.',
    view.image.source,
  ].filter(Boolean).join(' ');
}

// The atlas stores offsets in image widths, positive down. The texture
// origin is at the lower left. Each of these landmarks fits a 3× crop.
export function pointOut(view: PhotoView, message: string): PhotoView | undefined {
  if (view.status !== 'ready') return;
  if (view.coast) {
    const seconds = surveyRequest(message);
    if (seconds !== undefined) return { ...view, coast: seekCoast(view.coast, seconds), credits: false };
  }
  const text = message.trim().toLowerCase().replace(/^stella,? /, '').replace(/[.?!]+$/, '');
  if (view.image === apollo) {
    const action = apolloCommand(message, true);
    if (action === 'spot' || action === 'full') return {
      ...view, credits:false, detail: action === 'spot' ? new Vector2(apollo.focus.x, 1-apollo.focus.y) : undefined,
    };
    return;
  }
  if (view.image === earthset) {
    const action = earthsetCommand(message,true);
    if (!action) return;
    const spot = action === 'full' ? undefined : earthsetSpots[action];
    return {...view, credits:false, detail:spot && new Vector2(spot.x, 1-spot.y)};
  }
  if (view.image === haumea) {
    const action = haumeaCommand(message,true);
    if (!action) return;
    const spot = action === 'full' ? undefined : layers[action];
    return {...view, credits:false, detail:spot && new Vector2(spot.x, 1-spot.y)};
  }
  if (view.image === selfie) {
    const action = selfieCommand(message, true);
    if (!action || action === 'rover') return;
    const spot = action === 'full' ? undefined : selfieSpots[action];
    return {...view, credits: false, detail: spot && new Vector2(spot.x, 1-spot.y)};
  }
  if (view.image === odyssey) {
    const action = odysseyCommand(message, true);
    if (!action || action === 'rover') return;
    const spot = action === 'full' ? undefined : odysseySpots[action];
    return {...view, credits:false, detail:spot && new Vector2(spot.x, 1-spot.y)};
  }
  if (view.image === hexagon || view.image === gale) {
    const center = view.image === gale ? galeCenter : stormCenter;
    const crop = view.image === gale ? galeDetail(text) : hexagonDetail(text);
    if (crop !== undefined) return {...view, credits:false, detail:crop ? new Vector2(center.x, 1-center.y) : undefined};
  }
  if(view.image===huygens){
    const command=pebbleCommand(text);
    if(command)return {...view,pebbles:command==='sizes',credits:false};
  }
  if (/^(?:show|hide) (?:the )?(?:image |photo )?credits$/.test(text))
    return { ...view, credits: text.startsWith('show') };
  if (view.image === orionPair) {
    const split = orionDivider(message);
    if (split !== undefined) return {...view, divider:{value:split}, credits:false};
  }
  // The comparison loads a different image pair. Leave switching to
  // showPhoto so that load status and texture lifetime follow both sources.
  if (view.earth) {
    const winds = windRequest(message,true);
    if (winds) return { ...view, credits:false, winds };
    const request = jupiterPhotoRequest(message, true);
    if (request === 'earth' || request === 'overlap')
      return { ...view, credits:false, earth:{ direct: false, value: request === 'earth' ? 1 : 0 } };
    return;
  }
  if (view.relief) {
    if (/^(?:show )?(?:me )?(?:the )?(?:true scale|actual height|real height)$/.test(text))
      return {...view, relief:{...view.relief, raised:false}};
    if (/^(?:raise the terrain|exaggerate (?:the )?height)$/.test(text))
      return {...view, relief:{...view.relief, raised:true}};
    if (/^clear (?:the )?(?:points|markers)$/.test(text)) return {...view,relief:{...view.relief,marks:[]}};
    return;
  }
  if (/^(?:show (?:me )?(?:the )?(?:whole|full) (?:image|photo)|zoom out)$/.test(text))
    return { ...view, credits: false, detail: undefined, marker: undefined, galaxy: undefined };
  if (view.player || view.coast || view.rover) return;
  if ('instrument' in view.image) {
    if (view.image.instrument === 'visions' || view.image.instrument === 'e-themis') {
      if (/^(?:zoom in|get closer)$/.test(text))
        return {...view, credits:false, detail:view.detail ?? new Vector2(.43,.5)};
      const split = view.image.instrument === 'visions' ? goldCommand(message, true) : clipperCommand(message, true, true);
      if (split === undefined) return;
      return {...view, credits:false, divider:{value:split / 100}};
    }
    if (view.divider) {
      const pose = { ...terraHome, split: view.divider.value * 100 };
      const next = terraCommand(message, true, pose);
      if (!next) return;
      const detail = next.zoom === pose.zoom ? view.detail :
        next.zoom > pose.zoom ? view.detail ?? new Vector2(.5, .36) : undefined;
      return {...view, credits:false, detail, divider:{value:next.split / 100}};
    }
    if (view.image.instrument === 'iss' || view.image.instrument === 'stis' || view.image.instrument === 'io') {
      if (view.image === ringPhoto) {
        const request = ringPhotoRequest(message, true);
        if (request === 'full') return {...view, credits:false, detail:undefined};
        if (request === 'spot') return {...view, credits:false, detail:new Vector2(ringPhoto.focus.x, 1-ringPhoto.focus.y)};
        return;
      }
      const inset = view.image === plumePhoto ? plumeInset(message) : view.image.focus === jiram && lokiInset(message);
      if (inset || /^(?:zoom in|get closer)$/.test(text)) {
        const focus = inset === 'voyager' ? voyager : inset === 'pillan' ? pillan : view.image.focus;
        return {...view,credits:false,detail:new Vector2(focus.x,1-focus.y)};
      }
      return;
    }
    if (view.image.instrument === 'channels') {
      if (/^(?:zoom in|get closer|show me the branches)$/.test(text))
        return {...view,credits:false,detail:new Vector2(.30,.72)};
      return;
    }
    if (view.image.instrument === 'disr-descent') return;
    if (view.image.instrument === 'disr') {
      if (/^(?:zoom in|get closer|show me the pebbles)$/.test(text))
        return {...view,credits:false,detail:new Vector2(.45,.35)};
      return;
    }
    if (view.image.instrument === 'opal') {
      const request = jupiterPhotoRequest(message, true);
      if (request === 'spot') return {...view, credits:false, ...spotCrop()};
      if (request === 'full') return {...view, credits:false, detail:undefined, marker:undefined};
      return;
    }
    if (view.image.instrument === 'selk-radar') {
      const command = mapCommand(text, 'selkRadar');
      if (command === 'crater' || command === 'dunes') return {...view, credits:false, ...radarDetail(command)};
      if (command === 'selkRadar') return {...view, credits:false, marker:undefined, detail:undefined};
      return;
    }
    if (view.image.instrument === 'landing') {
      const command = mapCommand(text);
      if (command !== 'selk' && command !== 'region' && text !== 'zoom in') return;
      return { ...view, credits: false, ...landingFeature(command === 'selk') };
    }
    const target = pinpoint(view.image.instrument === 'radar', text);
    return target && {...view, credits:false, ...target};
  }
  if (view.image === spiral || view.image === angel) {
    const snow = view.image === angel;
    const index = snow ? angelRequest(message) : spiralRequest(message);
    if (index === undefined) return;
    const spot = (snow ? angelSpots : spiralSpots)[index];
    return {...view, marker:'The gold ring marks the '+spot.name.toLowerCase()+'. '+spot.brief, credits:false, detail:new Vector2(.5+spot.x,.5-spot.y/(snow ? angel : spiral).ratio)};
  }
  if (view.image === lmc) {
    const galaxy = lmcRequest(message);
    if (galaxy === undefined) return;
    const spot = lmcSpots[galaxy];
    return {...view, galaxy, marker:'The gold ring marks '+spot.name+'. '+spot.brief, credits:false,
      detail:new Vector2(.5+spot.x/lmcSpan,.5-spot.y/(lmc.ratio*lmcSpan))};
  }
  if (view.image === fornax) {
    const galaxy=fornaxRequest(message);
    if (galaxy === undefined) return;
    const spot=fornaxSpots[galaxy];
    return {...view, galaxy, marker:'The gold ring marks the center. '+spot.brief, credits:false, detail:new Vector2(.5+spot.x/fornaxSpan,.5-spot.y/(fornax.ratio*fornaxSpan))};
  }
  if (view.image === abell) {
    const galaxy = abellRequest(message);
    if (galaxy === undefined) return;
    const spot = abellSpots[galaxy];
    const marker = 'The gold ring marks the ' + spot.name.toLowerCase() + '. ' + spot.brief;
    return {...view, galaxy, marker, credits:false, detail:new Vector2(.5 + spot.x, .5 - spot.y / abell.ratio)};
  }
  const target = text.match(/^(?:please )?(?:where is|where['’]s|show me|locate|find|mark|point out) (?:the |that )?(.+)$/)?.[1];
  if (!target) return;
  const plate = new Plate(view.image);
  let marker: string;
  if (view.image === supernova && /^(?:supernova|exploding star|sn ?2023 ?ono)$/.test(target)) {
    plate.locateSupernova();
    marker = 'The gold ring marks the approximate position of SN 2023ono, the faint blue point.';
  } else if (view.image === mosaicFor('galactic-center') && /^(?:black hole|sagittarius a(?:\s*\*| star)?|sgr a\*?)$/.test(target)) {
    plate.locateCore();
    marker = 'The gold ring marks the direction of Sagittarius A*. The black hole itself is unresolved.';
  } else if (view.image === northern && /^(first|larger|second|smaller|other) (globule|one)$/.test(target)) {
    const second = target.startsWith('other') ? view.detail?.x !== undefined && view.detail.x < .5 :
      /^(second|smaller)/.test(target);
    Object.assign(plate, globules[Number(second)]);
    marker = 'The gold ring marks the head of the ' + (second ? 'smaller' : 'larger') + ' globule.';
  } else return;
  const ratio = 'ratio' in view.image ? view.image.ratio : ROMAN_GALACTIC_CENTER.height / ROMAN_GALACTIC_CENTER.width;
  return { ...view, credits: false, marker, detail: new Vector2(.5 + plate.x, .5 - plate.y / ratio) };
}

// Two slots beside Back even when the microphone is available. Follow
// the illustrated layers outward, always leaving room for the full view.
export function nextHaumeaLayer(view: PhotoView) {
  const spot = (p: typeof layers.core) => view.detail?.x === p.x && view.detail.y === 1-p.y;
  return spot(layers.core) ? 'mantle' : spot(layers.mantle) ? 'surface' : 'core';
}

export function landmark(view: PhotoView) {
  if (view.status !== 'ready') return;
  if (view.image === earthset || view.image === haumea || view.image === selfie) return;
  if (view.image === odyssey) return view.detail ? undefined : 'Mount Sharp';
  if (view.earth || view.relief || view.rover || view.player || view.coast || view.divider) return;
  if ('instrument' in view.image) {
    if (view.image === apollo || view.image.instrument === 'iss' || view.image.instrument === 'stis' || view.image.instrument === 'io' || view.image.instrument === 'disr' || view.image.instrument === 'disr-descent' || view.image.instrument === 'channels') return;
    if (view.image.instrument === 'opal') return view.marker ? undefined : 'Great Red Spot';
    if (view.image.instrument === 'selk-radar')
      return view.marker && view.feature === 'crater' ? 'Linear dunes' : 'Selk Crater';
    if (view.image.instrument === 'landing')
      return view.marker && view.feature === 'region' ? 'Selk Crater' : 'Ahmakiq Undae';
    if (view.image.instrument === 'vims') return view.marker ? undefined : 'Sunglint';
    if (view.marker && view.feature === 'Kraken Mare') return 'Ligeia Mare';
    if (view.marker && view.feature === 'Ligeia Mare') return 'Punga Mare';
    return 'Kraken Mare';
  }
  if (view.image === angel) return angelSpots[view.marker && view.detail && view.detail.x < .5 ? 1 : 0].name;
  if (view.image === spiral) return spiralSpots[view.marker && view.detail && view.detail.x > .5 ? 1 : 0].name;
  if (view.image === lmc) return lmcSpots[view.galaxy === 0 ? 1 : 0].name;
  if (view.image === fornax) return fornaxSpots[view.galaxy === 0 ? 1 : 0].name;
  if (view.image === abell) return abellSpots[view.galaxy === 0 ? 1 : 0].name;
  if (view.image === northern) return view.marker ? 'Other globule' : 'First globule';
  if (view.marker) return;
  if (view.image === supernova) return 'Supernova';
  if (view.image === mosaicFor('galactic-center')) return 'Sagittarius A*';
}

// Keep the selected area under the pointing ray as it moves across the
// print. Bound both ends so the UV sampler never extends the photograph.
export function lokiPanel(view: PhotoView) {
  if (view.image !== ioPhoto('JRM207') || view.detail?.y !== 1 - jiram.y) return;
  return view.detail.x === voyager.x ? 'voyager' : view.detail.x === jiram.x ? 'juno' : undefined;
}

export function detailSpan(view: PhotoView) {
  return !view.detail ? 1 : view.image === apollo ? 1 / apollo.focus.zoom : view.image === opal ? 1 / 4 : view.image === lmc ? (view.galaxy === 0 ? .1 : .24) : view.image === fornax ? (view.galaxy === undefined ? .25 : 1/10) : view.galaxy !== undefined ? 1 / 52 : 1 / 3;
}
export function panDetail(center: Vector2, start: Vector2, current: Vector2, span = 1 / 3) {
  return center.clone().addScaledVector(start, span).addScaledVector(current, -span)
    .clampScalar(span / 2, 1 - span / 2);
}

// A crop clamped at a plate edge no longer centers the selected feature.
// Offset the marker in the image plane to keep it over the original UV.
export function landmarkOffset(uv: number, span: number) {
  const center = Math.max(span / 2, Math.min(1 - span / 2, uv));
  return (uv - center) / span;
}

// A destination names an illustrated scene. A pointing ray on an image
// never supplies a landing coordinate, even when the image is enlarged.
export function titanPhotoSite(view: PhotoView) {
  if (!('instrument' in view.image) || view.status !== 'ready') return;
  if (view.marker && (view.feature === 'Punga Mare' || view.feature === 'Ligeia Mare')) return;
  if (view.image === apollo || view.image === earthset || view.image === haumea || view.image === selfie || view.image === odyssey || view.relief || view.rover || view.divider || view.player || view.image.instrument === 'iss' || view.image.instrument === 'stis' || view.image.instrument === 'io' || view.image.instrument === 'opal' || view.image.instrument === 'disr' || view.image.instrument === 'disr-descent' || view.image.instrument === 'channels') return;
  return view.image.instrument === 'landing' || view.image.instrument === 'selk-radar' ? 'titan' : 'kraken';
}

export function photoVisitRequest(view: PhotoView, message: string) {
  const site = titanPhotoSite(view);
  if (!site) return;
  const radar = 'instrument' in view.image && view.image.instrument === 'radar';
  const command = mapCommand(message, site === 'titan' ? 'region' : radar ? 'kraken' : 'vims');
  if (command === 'land' || command === 'flyover') return site;
}
