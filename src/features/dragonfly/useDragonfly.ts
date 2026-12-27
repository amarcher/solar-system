import { surveyCrop } from './surveyLink';
import { surveyDuration, surveyRequest } from './survey';
import { descentPhoto, type DescentId } from './descent';
import { isSelk, selkAnswer, selkRadar } from './selk';
import { returnToReport } from '../../voice/newsWorlds';
import type { CoastMemory } from './Coast';
import { useEffect, useReducer, useRef, useState } from 'react';
import { huygens, glintAnswer, mapPlate, parentMap, mapBrief, mapCommand, type MapView } from './mission';

function initial(): MapView | undefined {
  const url = new URL(location.href);
  if (url.searchParams.get('observation') === 'vid-flumina' && !url.searchParams.has('atlas')) return 'canyons';
  if (url.searchParams.get('observation') === 'huygens-descent' && !url.searchParams.has('atlas')) return 'huygens-descent';
  if (url.searchParams.get('observation') === 'huygens' && !url.searchParams.has('atlas')) return 'huygens';
  if (url.searchParams.get('observation') === 'sunglint' && !url.searchParams.has('atlas')) return history.state?.cassiniStory && history.state?.glintCrop ? 'glint' : 'vims';
  if (url.searchParams.get('observation') === 'survey' && !url.searchParams.has('atlas'))
    return matchMedia('(prefers-reduced-motion: reduce)').matches ? 'aerial' : 'survey';
  if (url.searchParams.get('observation') === 'aerial' && !url.searchParams.has('atlas')) return 'aerial';
  if (url.searchParams.get('observation') === 'coast' && !url.searchParams.has('atlas')) return 'coast';
  if (url.searchParams.get('observation') === 'cassini' && !url.searchParams.has('atlas'))
    return history.state?.radarCrop === 'kraken' ? 'kraken' : 'polar';
  if (url.searchParams.get('observation') === 'dragonfly' && !url.searchParams.has('atlas')) {
    const saved = history.state?.dragonflyCrop;
    return isSelk(saved) || saved === 'selk' || saved === 'region' ? saved : 'titan';
  }
}
export function useDragonfly(descend: (view: MapView) => void, visitSea: (view: MapView) => void) {
  const handle = useRef<CoastMemory>(null);
  const plateImage = useRef<HTMLImageElement>(null);
  const [crop, remember] = useState<CoastMemory['pose'] | undefined>(() => surveyCrop(location.pathname + location.search));
  const [revision, reload] = useReducer((n: number) => n + 1, 0);
  const [{view, origin}, choose] = useReducer(
    (previous: {view?: MapView; origin?: DescentId}, next: MapView | undefined) => ({
      view: next,
      origin: next && mapPlate(next) === 'huygens'
        ? descentPhoto(previous.view)?.id ?? previous.origin : undefined,
    }), undefined, (): {view?: MapView; origin?: DescentId} => ({view: initial()}),
  );
  const parent = view === 'huygens' ? origin : view && parentMap(view);
  // Never describe the previous instrument's image during a plate change.
  const [loaded, report] = useState<{ plate: ReturnType<typeof mapPlate>; status: 'ready' | 'failed' }>();
  function describe(next: MapView) {
    const plate = mapPlate(next);
    const name = { 'huygens-descent':'Huygens upper mosaic', 'huygens-low':'Huygens lower mosaic', selkRadar: 'Cassini radar of Selk', canyons: 'Cassini canyon radar', huygens: 'Huygens photograph', coast: 'Cassini coastline', radar: 'Cassini radar', vims: 'Cassini near-infrared image', landing: 'Dragonfly landing map' }[
      plate
    ];
    if (loaded?.plate !== plate) return 'Loading ' + name + '. Wait for confirmation.';
    if (loaded.status === 'failed') return name + ' unavailable. Offer to close the map.';
    return mapBrief(next);
  }
  useEffect(() => {
    const restore = () => {
      const next = initial();
      if (next === 'coast' || next === 'aerial' || next === 'survey') {
        remember(surveyCrop(location.pathname + location.search));
        reload();
      }
      if (!next) report(undefined);
      choose(next);
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, []);
  function close() {
    remember(undefined);
    const url = new URL(location.href);
    if (['vid-flumina', 'huygens-descent', 'huygens', 'dragonfly', 'cassini', 'sunglint', 'coast', 'aerial', 'survey'].includes(url.searchParams.get('observation') ?? '')) {
      if (['coast', 'aerial'].includes(url.searchParams.get('observation')!)) url.searchParams.delete('routeMs');
      url.searchParams.delete('observation');
      history.replaceState(history.state, '', url);
    }
    report(undefined);
    choose(undefined);
  }
  function leaveStoryMap() {
    const image = new URL(location.href).searchParams.get('observation');
    if ((history.state?.dragonflyStory && image === 'dragonfly') || (history.state?.cassiniStory && image === 'sunglint')) {
      history.back();
      return true;
    }
    return false;
  }
  function back() {
    if (view === 'coast') remember(undefined);
    if (parent) choose(parent);
    else if (!leaveStoryMap()) close();
  }
  function flyover() {
    const pose = handle.current?.pose;
    if (history.state?.cassiniStory && new URL(location.href).searchParams.get('observation') === 'sunglint') {
      history.replaceState({...history.state, glintCrop:view === 'glint'}, '');
      choose(undefined);
      report(undefined);
    } else close();
    if (view === 'coast' || view === 'aerial' || view === 'survey') remember(pose);
    if (view) visitSea(view === 'survey' ? 'aerial' : view);
  }
  function land() {
    if (history.state?.dragonflyStory && new URL(location.href).searchParams.get('observation') === 'dragonfly') {
      history.replaceState({...history.state, dragonflyCrop:view}, '');
      choose(undefined);
      report(undefined);
    } else close();
    if (view) descend(view);
  }
  function follow(message: string) {
    if (view && mapPlate(view) === 'coast' && /^(?:how (?:do|can) i (?:share|send)|(?:can (?:i|you) )?(?:share|copy)) (?:this|the) (?:route|flight|view|link|spot)[?.!]?$/i.test(message.trim())) {
      const seconds = handle.current?.pose.routeSeconds;
      return seconds !== undefined && seconds >= 0
        ? 'Stay here. The visitor can tap the chain icon to copy this point on the Kraken Mare route. The link opens paused. Only the visitor can copy it.'
        : 'Stay here. Say “follow the coastline” to start the illustrated route. Then tap the chain icon to copy a paused point.';
    }
    if (view && returnToReport(message) && leaveStoryMap()) return history.state?.cassiniStory ? 'Returning to the archived Cassini report.' : 'Returning to the archived Dragonfly report.';
    if (view === 'glint' || view === 'vims') {
      const evidence = glintAnswer(message);
      if (evidence) return 'Answer in place. ' + evidence;
    }
    if (view && (mapPlate(view) === 'landing' || isSelk(view))) {
      const answer = selkAnswer(message, isSelk(view) && loaded?.plate === 'selkRadar' && loaded.status === 'ready');
      if (answer) return 'Answer in place. ' + answer;
    }
    if (view === 'coast' || view === 'aerial' || view === 'survey') {
      const seconds = surveyRequest(message);
      if (seconds !== undefined) {
        if (loaded?.plate !== 'coast' || loaded.status !== 'ready' || !handle.current) return describe(view);
        handle.current.seek(seconds);
        return 'Paused at ' + seconds + ' seconds on the illustrated Kraken Mare route. ' +
          (seconds === surveyDuration ? 'Play restarts the route.' : 'Say “resume” to continue.');
      }
    }
    const next = mapCommand(message, view);
    if (!next) return;
    if ((view === 'coast' || view === 'aerial' || view === 'survey') && ((next === view && /(?:zoom in|get closer)[.!?]?$/i.test(message.trim())) || (next === 'back' && /zoom out[.!?]?$/i.test(message.trim())))) {
      if (loaded?.plate !== 'coast' || loaded.status !== 'ready') return describe(view);
      handle.current?.zoom(next === 'back' ? 1/1.5 : 1.5);
      return 'Adjusted the view within its zoom limits. ' + describe(view === 'survey' ? 'aerial' : view);
    }
    if (next === 'flyover') {
      if (view && (loaded?.plate !== mapPlate(view) || loaded.status !== 'ready')) return describe(view);
      flyover();
      return 'Opening the illustrated Kraken Mare scene. Wait for the view to update.';
    }
    if (next === 'land') {
      land();
      return 'Opening the illustrated Titan dune landing. Wait for the scene update.';
    }
    if (next === 'close' || next === 'back') {
      if (next === 'back' && parent) {
        back();
        return describe(parent);
      }
      if (leaveStoryMap()) return history.state?.cassiniStory ? 'Returning to the archived Cassini report.' : 'Returning to the archived Dragonfly report.';
      close();
      return 'Closed the map.';
    }

    remember(undefined);
    choose(next);
    return describe(next);
  }
  // Keep the old image on screen while the replacement downloads and
  // decodes. Navigation and guide status still follow the requested view.
  const [displayed, display] = useState(view);
  const approach = !!(view && displayed && mapPlate(view) !== mapPlate(displayed) &&
    (descentPhoto(view) || mapPlate(view) === 'huygens') &&
    (descentPhoto(displayed) || mapPlate(displayed) === 'huygens'));
  const descending = approach && descentPhoto(displayed)?.next === view;
  const swapping = approach || view && displayed && isSelk(view) !== isSelk(displayed) &&
    (isSelk(view) || mapPlate(view) === 'landing') &&
    (isSelk(displayed) || mapPlate(displayed) === 'landing');
  if (!swapping && displayed !== view) display(view);
  useEffect(() => {
    if (!swapping || !view) return;
    let current = true;
    const image = new Image();
    image.src = approach ? descentPhoto(view)?.src ?? huygens.src : isSelk(view) ? selkRadar.src : '/scenes/ahmakiq.webp';
    // Let the normal image error state handle a failed request.
    const finish = () => { if (current) display(view); };
    const animate = descending && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer: number | undefined;
    const glide = animate ? new Promise<void>(done => { timer = window.setTimeout(done, 560); }) : undefined;
    Promise.allSettled([image.decode(), glide]).then(finish);
    return () => { current = false; clearTimeout(timer); };
  }, [view, swapping, approach, descending]);
  const brief = view && describe(view);
  return {
    ready: !!view && loaded?.plate === mapPlate(view) && loaded.status === "ready",
    displayed, descending, origin,
    plateImage,
    coastMemory: {handle, initial: crop, revision},
    view,
    choose,
    close,
    back,
    land,
    flyover,
    follow,
    brief,
    report: (status: 'ready' | 'failed') => {
      if (displayed) report({ plate: mapPlate(displayed), status });
    },
  };
}
