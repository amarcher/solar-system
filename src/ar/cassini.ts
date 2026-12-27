import { Vector2 } from 'three';
import { pickSurvey, surveyDuration, surveyPose } from '../features/dragonfly/survey';
import { coastSource, radarSource, vimsSource, seas } from '../features/dragonfly/mission';

// These are instrument plates, not tangent-plane sky exposures.
export type CoastMode = 'coast' | 'aerial' | 'survey';
export type CoastView = { mode: CoastMode; route: boolean; clock: {value:number} };
export function coastView(mode: CoastMode, previous?: CoastView): CoastView {
  const replay = mode === 'survey' && previous?.clock.value === surveyDuration;
  return { mode, route: mode === 'survey' || !!previous?.route,
    clock: previous && !replay ? previous.clock : {value:0} };
}
// The relief plane covers a 768-pixel crop, with UV origin at lower left.
export const reliefCrop = { x: 1476, y: 1351, size: 768 };
export function onReliefMarker(uv: Vector2, seconds: number) {
  const { x, y, size } = reliefCrop;
  const pose = surveyPose(seconds);
  return Math.hypot(x + uv.x * size - pose.x * 2746, y + (1 - uv.y) * size - pose.y * 2687) <= 22;
}
export function reliefTime(uv: Vector2, dragging = false) {
  const { x, y, size } = reliefCrop;
  return pickSurvey(x + uv.x * size, y + (1 - uv.y) * size, dragging ? Infinity : 28);
}
export function seekCoast(coast: CoastView, seconds: number): CoastView {
  return { mode: coast.mode === 'coast' ? 'coast' : 'aerial', route: true, clock: {value: seconds} };
}

export const cassini = {
  coast: {
    instrument: 'coast', label: 'Kraken Mare · Radar',
    src: '/scenes/PIA17655-clear.jpg', source: coastSource,
    credit: 'NASA/JPL-Caltech/ASI/USGS · PIA17655 · Relief and route imagined',
  },
  polar: {
    instrument: 'radar',
    label: 'Titan · Cassini radar',
    src: '/scenes/PIA17655.jpg',
    source: radarSource,
    credit: 'NASA/JPL-Caltech/ASI/USGS · PIA17655 · Radar in false color',
  },
  vims: {
    instrument: 'vims',
    label: 'Titan · Near infrared',
    src: '/scenes/PIA18432.jpg',
    source: vimsSource,
    credit: 'NASA/JPL-Caltech/Univ. Arizona/Univ. Idaho · PIA18432 · Near infrared',
  },
} as const;

// Same centers as the screen views. Convert from top-down fractions to UV.
export const features = {
  'Kraken Mare': [0.69, 0.66],
  'Ligeia Mare': [0.62, 0.45],
  'Punga Mare': [0.517, 0.55],
  Sunglint: [0.318, 0.189],
} as const;
export type Feature = keyof typeof features;

export function pinpoint(radar: boolean, text: string) {
  const subject = text.replace(
    /^(?:please )?(?:where is|where['’]s|show me|locate|find|mark|point out|zoom in on) (?:the |that )?/,
    '',
  );
  let name: Feature | undefined;
  if (text === 'zoom in') name = radar ? 'Kraken Mare' : 'Sunglint';
  else if (subject !== text) {
    if (radar)
      name = Object.values(seas).find(
        (sea) => sea.toLowerCase() === subject || sea.split(' ')[0].toLowerCase() === subject,
      );
    else if (/^(?:(?:sun ?)?glint|reflection)$/.test(subject)) name = 'Sunglint';
  }
  if (!name) return;
  const [x, y] = features[name];
  const marker =
    name === 'Sunglint'
      ? 'The gold ring marks the sunglint on southern Kraken Mare. It saturated Cassini’s detector.'
      : 'The gold ring marks ' + name + (name === 'Kraken Mare' ? ', Titan’s largest sea.' : '.');
  return { feature: name, marker, detail: new Vector2(x, 1 - y) };
}
