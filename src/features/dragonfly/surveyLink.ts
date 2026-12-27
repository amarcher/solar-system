import { surveyDuration, surveyPose } from './survey';

export type SurveyStop = { mode: 'coast' | 'aerial'; seconds: number };

// Only the route clock is portable. Coordinates, observer location,
// session options and attribution parameters never enter the shared URL.
export function surveyPath({mode, seconds}: SurveyStop) {
  if (!Number.isFinite(seconds) || seconds < 0 || seconds > surveyDuration) return;
  return '/?observation=' + mode + '&routeMs=' + Math.round(seconds * 1000);
}

export function surveyStop(address: string) {
  const [path, query] = address.split('#', 1)[0].split('?');
  if (!['/', '/ar', '/ar/'].includes(path)) return;
  const params = new URLSearchParams(query);
  const modes = params.getAll('observation');
  const times = params.getAll('routeMs');
  if (modes.length !== 1 || times.length !== 1 || params.has('scene') || params.has('atlas') || params.has('journey')) return;
  const mode = modes[0];
  if (mode !== 'aerial' && mode !== 'coast') return;
  if (!/^(?:0|[1-9]\d{0,4})$/.test(times[0])) return;
  const seconds = Number(times[0]) / 1000;
  if (seconds <= surveyDuration) return { mode, seconds } satisfies SurveyStop;
}

export function surveyCrop(address: string) {
  const stop = surveyStop(address);
  if (stop) return {...surveyPose(stop.seconds), routeSeconds: stop.seconds};
}
