import { chapters, BlueDot, length as homeLength } from '../dot/model';
import { Passage, duration } from '../neptune/passage';
import { latitudes } from '../seasons/ringCoast';
import { Seasons, worlds } from '../seasons/model';

type Study = Passage | Seasons | BlueDot;
const views = ['auto', 'neptune', 'triton', 'system'] as const;
const framing = ['follow', 'wide', 'upright-follow', 'upright-wide'] as const;

// Only encode scene coordinates. No referring URL parameters, observer
// location, XR room transforms or voice session state travel with the link.
export function studyLink(model: Study, origin: string) {
  if (!model.data) return;
  const year = model instanceof Seasons;
  const path =
    model instanceof BlueDot
      ? '/planets/earth?pale=1'
      : year
        ? '/planets/' + model.origin + '?seasons=1'
        : '/planets/neptune?encounter=1';
  const url = new URL(path, origin);
  const pose =
    model instanceof BlueDot
      ? ['portrait', model.ruler ? 'gap' : 'home', model.elapsed]
      : year
        ? [
            model.world,
            model.lunar
              ? 'tide' + model.lunar
              : (model.ringed ? 'ringed-' : '') +
                (model.upright ? 'upright-' : '') +
                (model.coast !== undefined ? 'coast' + model.coast : model.close ? 'follow' : 'wide'),
            model.fraction,
          ]
        : ['voyager', model.auto ? 'auto' : model.view, model.elapsed];
  const yaw = Math.atan2(Math.sin(model.target), Math.cos(model.target));
  url.searchParams.set(
    'moment',
    ['1', ...pose, yaw, model.pitch, model.zoom]
      .map((v) => (typeof v === 'number' ? v.toFixed(10) : v))
      .join(','),
  );
  return url.href;
}

function valid<T extends string>(items: readonly T[], value: string): value is T {
  return items.some((item) => item === value);
}
// Read once before the first render. Malformed moments leave the ordinary
// entry untouched, including the visitor's reduced motion preference.
export function restoreStudy(model: Study, query: string) {
  const params = new URLSearchParams(query);
  if (model instanceof BlueDot && !params.has('moment') && params.getAll('chapter').length === 1) {
    const i = chapters.findIndex((_, index) => String(index + 1) === params.get('chapter'));
    if (i < 0) return false;
    model.seek(chapters[i][0]);
    return true;
  }
  const moments = params.getAll('moment');
  if (moments.length !== 1 || moments[0].length > 150) return false;
  const parts = moments[0].split(',');
  if (parts.length !== 7 || parts[0] !== '1') return false;
  const [, body, view, ...numbers] = parts;
  if (!numbers.every((n) => /^-?\d{1,2}(?:\.\d{1,10})?$/.test(n))) return false;
  const [time, yaw, pitch, zoom] = numbers.map(Number);
  if (time < 0 || Math.abs(yaw) > 3.141593 || Math.abs(pitch) > 1.52) return false;
  if (model instanceof BlueDot) {
    if (
      body !== 'portrait' ||
      (view !== 'home' && !(view === 'gap' && time === 48)) ||
      time > homeLength ||
      zoom < 0.6 ||
      zoom > 2.4
    )
      return false;
  } else if (model instanceof Seasons) {
    const tide =
      body === 'earth' && /^tide(?:[5-9]\d|1[0-4]\d|150)$/.test(view) ? Number(view.slice(4)) : undefined;
    const ringed = body === 'earth' && view.startsWith('ringed-');
    const pose = ringed ? view.slice(7) : view;
    const mode = pose.replace(/^upright-/, '');
    const site = ringed ? latitudes.find((n) => mode === 'coast' + n) : undefined;
    if (
      !valid(worlds, body) ||
      (!tide && site === undefined && !valid(framing, pose)) ||
      time > 1 ||
      zoom < 0.55 ||
      zoom > 2.1
    )
      return false;
    model.world = body;
    model.close = site !== undefined || view.endsWith('follow');
    model.ringed = ringed;
    model.upright = pose.startsWith('upright-');
    if (site !== undefined) model.stand(site);
    if (tide) model.moveMoon(tide);
  } else {
    if (body !== 'voyager' || !valid(views, view) || time > duration || zoom < 0.6 || zoom > 2.4)
      return false;
    if (view === 'auto') model.ride();
    else model.look(view);
  }
  model.drag(yaw, pitch);
  model.magnify(zoom);
  model.seek(time);
  if (model instanceof BlueDot && view === 'gap') model.ruler = true;
  return true;
}
