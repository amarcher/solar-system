import { selfieBrief, selfieBridge, selfieCommand, selfieOffer, selfieReport, selfieSpots } from '../features/curiosity/selfie';
import { lmcSpots, lmcRequest } from '../features/atlas/lmc';
import { spiralOffer, spiralRequest, spiralSpots } from '../features/atlas/spiral';
import { useJournal } from '../features/journal/useJournal';
import { plumeStoryRequest, plumeStoryView, plumeEvidence, plumeOffer } from './enceladusStory';
import { Plumes } from '../features/plumes/model';
import type { Exposure } from '../features/plumes/photos';
import { gaiaReport } from '../data/gaia';
import { gaiaOffer, gaiaRequest, StarDance } from '../features/gaia/model';
import { solargraphReport, sunsetReport } from '../data/sunsets';
import {Sunsets,northernRequest,solargraphOffer,sunsetRequest,sunsetOffer} from '../features/sunsets/model';
import { moonRoute } from '../features/mercury/polar';
import {OrionFlyby, orionRequest, orionOffer} from '../features/clipper/orion';
import {Flyby,flybyRequest} from '../features/clipper/model';
import { asksPerseverance } from '../features/curiosity/singing';
import { romanChoices, romanChoice, romanFirst, requestsRomanViews, type RomanView } from './romanViews';
import { orionDivider } from '../features/atlas/mosaics';
import { fornaxRequest, fornaxSpots } from '../features/atlas/fornax';
import { betaReport, clipBrief, coronagraphRequest, type ClipStatus } from './coronagraph';
import type { ClipControl } from './ObservationClip';
import { abellRequest, abellSpots } from '../features/atlas/abell';
import { terraDates, terraDateQuestion, frameTerra, terraCommand, terraBrief, terraReport, terraHome, type TerraPose } from './terra';
import { earthsetCommand, earthsetOffer, earthsetReport, earthsetBrief, earthsetSpots } from '../data/earthset';
import { haumeaCommand, haumeaOffer, haumeaReport, haumeaBrief, layers } from '../data/haumea';
import type { ImageView, OdysseyView } from '../features/curiosity/odysseyFrame';
import { odysseyBrief, odysseyBridge, odysseyCommand, odysseyOffer, odysseyReport, odysseySpots } from '../features/curiosity/odyssey';
import { useJezero } from '../features/curiosity/jezero';
import { marsCommand, marsReport, Panorama } from '../features/curiosity/mars';
import { voyagerReport } from '../data/voyager';
import { Signal, voyagerRequest } from '../features/voyager/model';
import { selectReports, noReport, newsFilter, publicationBrief, type PublicationWindow } from './newsTopic';
import { detectorReport, detectorOffer, detectorRequest, detectorOpening } from '../data/dragns';
import { bennuReport } from '../data/bennu';
import { Bennu, bennuCommand, sampleRequest } from '../features/bennu/model';
import { goldReport, goldBrief, goldCommand, goldDates } from './escapade';
import { clipperBrief, clipperCommand, clipperReport } from './clipper';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  atlasBrief,
  atlasRequest,
  archiveRequest,
  mosaicRequest,
  reportField,
  storyPhoto,
  releasePhotoRequest,
  Atlas,
  fields,
} from '../features/atlas/targets';
import { auroraStoryRequest, auroraModelRequest, auroraOpening, auroraOffer } from '../data/ganymedeAurora';
import { junoStoryRequest, junoEvidence, junoCutaway, junoOffer, junoOpening } from './junoStory';
import { glintAnswer, cassiniStoryRequest, reflectionRequest, cassiniOpening, cassiniOffer, archiveHint, dragonflyStoryRequest, landingMapRequest, landingOffer, storyArchive, wantsStoryArchive } from './storyArchive';
import { headlineBrief, headlinePage, headlineTurn, refineHeadlines } from './headlines';
import { recentNews, newsBrief, type NewsItem } from './news';
import { publicationAnswer, newsWorlds, newsFollowUp, returnToReport } from './newsWorlds';
import { requestShackleton } from '../features/mercury/dawn';
import type { Destination } from '../features/visit/picking';
const noDetail = () => '';
const idle = () => 'map' as const;
const noopSubscribe = () => () => {};
type Reader = {
  headlines?: boolean;
  topic?: string;
  period?: PublicationWindow;
  missing?: boolean;
  // Only network-backed readers have a feed. A bookmarked observation
  // opened directly must never count as the entire set of recent stories.
  feed?: NewsItem[];
  items: NewsItem[] | null;
  index: number;
  question?: string;
  offered?: Destination[];
  split?: number;
  splitFailed?: boolean;
  clip?: ClipStatus;
  terra?: TerraPose;
  terraFailed?: boolean;
  panorama?: Panorama;
  earthset?: { fromMoon?:boolean; focus: ImageView<keyof typeof earthsetSpots>; status: 'loading' | 'ready' | 'failed' };
  haumea?: { focus: ImageView<keyof typeof layers>; status: 'loading' | 'ready' | 'failed' };
  selfie?: { focus: ImageView<keyof typeof selfieSpots>; status: 'loading' | 'ready' | 'failed' };
  odyssey?: { focus: OdysseyView; fromMars?: boolean; status: 'loading' | 'ready' | 'failed' };
  flyby?: Flyby;
  dance?: StarDance;
  plumes?: Plumes;
  sunsets?: Sunsets;
  voyager?: Signal;
  bennu?: Bennu;
};
const singingReport = { ...marsReport, title:'Perseverance looks toward Singing Canyon on Mars',excerpt:'Perseverance photographed these slopes outside Jezero Crater on December 7, 2025. Look for two curving wheel tracks below the pale bands of rock.' };
function reportFromUrl(): Reader | null {
  const query = new URLSearchParams(location.search);
  const story = query.get('story');
  if(query.get('observation')==='gaia' && !query.has('atlas'))
    return {items:[{...gaiaReport,archived:'gaia'}],index:0,dance:new StarDance(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  if(query.get('observation')==='solargraph' && !query.has('atlas'))
    return {items:[{...solargraphReport,archived:'solargraph'}],index:0,sunsets:Sunsets.northernSky(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  if(query.get('observation')==='sunsets' && !query.has('atlas'))
    return {items:[{...sunsetReport,archived:'sunsets'}],index:0,sunsets:new Sunsets(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  if (story && !query.has('atlas') && !query.has('observation')) {
    const items = storyArchive();
    const index = items.findIndex(item => item.archived === story);
    if (index >= 0) return { items, index };
  }
  if (query.get('observation') === 'orion-flyby' && !query.has('atlas'))
    return {items:[earthsetReport],index:0,earthset:{fromMoon:location.pathname===moonRoute,focus:'full',status:'loading'},flyby:new OrionFlyby(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  if (query.get('observation') === 'earthset' && !query.has('atlas'))
    return { items: [earthsetReport], index: 0, earthset: {fromMoon:location.pathname===moonRoute,focus:'full',status:'loading'} };
  if (query.get('observation') === 'haumea' && !query.has('atlas'))
    return { items: [haumeaReport], index: 0, haumea: {focus:'full',status:'loading'} };
  if (query.get('observation') === 'odyssey' && !query.has('atlas'))
    return { items: [odysseyReport], index: 0, odyssey: {focus:'full',status:'loading'} };
  if (query.get('observation') === 'escapade' && !query.has('atlas'))
    return { items: [goldReport], index: 0, split: 50 };
  if (query.get('observation') === 'terra' && !query.has('atlas'))
    return { items: [terraReport], index: 0, terra: terraHome };
  if (query.get('observation') === 'perseverance' && !query.has('atlas'))
    return { items: [singingReport], index: 0, panorama: new Panorama('perseverance') };
  if (query.get('observation') === 'curiosity' && !query.has('atlas'))
    return { items: [marsReport], index: 0, panorama: new Panorama() };
  if (query.get('observation') === 'clipper-flyby' && !query.has('atlas'))
    return {items: [{ ...clipperReport, archived: 'clipper-earth' }],index:0,flyby:new Flyby(matchMedia('(prefers-reduced-motion: reduce)').matches)};
  if (query.get('observation') === 'voyager' && !query.has('atlas'))
    return { items: [voyagerReport], index: 0, voyager: new Signal() };
  if (query.get('observation') === 'bennu' && !query.has('atlas'))
    return { items: [bennuReport], index: 0, bennu: new Bennu() };
  return query.get('observation') === 'clipper-earth' && !query.has('atlas')
    ? { items: [clipperReport], index: 0, split: 50 }
    : null;
}
function atlasFromUrl() {
  const query = new URLSearchParams(location.search);
  const id = query.get('atlas');
  const field = fields.find((item) => item.id === id);
  if (!field) return null;
  const view = new Atlas(field);
  if (view.plate.image && query.get('image') === view.plate.image.telescope.toLowerCase()) {
    view.restoreCrop(query.get('crop'));
    if (query.has('split')) view.setSplit(Number(query.get('split')));
    view.setExposure('loading');
  }
  return view;
}

export function useNewsReader(visit?: (target: Destination, restore: () => void) => string | undefined, showTitanImage?: (view: 'titan' | 'vims') => void, showIo?: () => void, showAurora?: () => void, showDetector?: () => void, showPole?: () => string) {
  const openJournal = useJournal();
  const [reader, setReader] = useState<Reader | null>(reportFromUrl);
  useEffect(() => {
    if (reader?.dance || reader?.earthset || reader?.haumea || reader?.odyssey || reader?.sunsets || reader?.flyby || reader?.terra || reader?.split !== undefined || reader?.bennu || reader?.voyager || reader?.panorama)
      return;
    const url = new URL(location.href);
    if (
      ['gaia','orion-flyby','earthset','haumea','odyssey','solargraph','sunsets','escapade','clipper-flyby','terra', 'clipper-earth', 'bennu', 'voyager', 'curiosity', 'perseverance'].includes(
        url.searchParams.get('observation') ?? '',
      )
    ) {
      url.searchParams.delete('observation');
      history.replaceState(history.state, '', url);
    }
  }, [reader?.dance,reader?.sunsets,reader?.flyby,reader?.terra, reader?.split, reader?.bennu, reader?.voyager, reader?.panorama, reader?.earthset, reader?.haumea, reader?.odyssey]);
  // A detour keeps one verified feed in memory, never in the URL or storage.
  const detail = useRef<{ origin: string; destination: string } | null>(null);
  // Only the immediate destination should redirect the detail close button.
  useEffect(() => {
    const trip = detail.current;
    if (trip && location.href !== trip.origin && location.pathname !== trip.destination)
      detail.current = null;
  });
  const backToReport = useCallback(() => {
    if (detail.current?.destination !== location.pathname) return false;
    history.back();
    return true;
  }, []);
  const bookmark = useRef<Reader | null>(null);
  const resume = useCallback((message?: string) => {
    if (message && !returnToReport(message)) return;
    const saved = bookmark.current;
    const item = saved?.items?.[saved.index];
    if (!saved || !item) return;
    detail.current = null;
    bookmark.current = null;
    setReader(saved);
    return newsBrief([item]);
  }, []);
  const [atlas, setAtlas] = useState<Atlas | null>(atlasFromUrl);
  function openImage(id: string) {
    const field = fields.find((item) => item.id === id);
    if (!field) return;
    const view = new Atlas(field);
    if (!view.plate.image) return;
    const url = new URL(location.href);
    url.searchParams.delete('crop');
    url.searchParams.set('atlas', id);
    url.searchParams.set('image', view.plate.image.telescope.toLowerCase());
    history.pushState({ ...history.state, fromGallery: true }, '', url);
    view.setExposure('loading');
    setAtlas(view);
  }
  const galaxyDetail = useSyncExternalStore(atlas?.subscribe ?? noopSubscribe, atlas?.detailBrief ?? noDetail);
  const exposure = useSyncExternalStore(atlas?.subscribe ?? noopSubscribe, atlas?.snapshot ?? idle);
  useEffect(() => {
    const url = new URL(location.href);
    if (!url.searchParams.has('atlas')) return;
    if (!atlas || url.searchParams.get('atlas') !== atlas.field.id || exposure === 'map')
      url.searchParams.delete('crop');
    if (atlas?.field.id !== 'orion-pair') url.searchParams.delete('split');
    if (atlas) url.searchParams.set('atlas', atlas.field.id);
    else url.searchParams.delete('atlas');
    if (atlas?.plate.image && (exposure === 'photo' || exposure === 'loading'))
      url.searchParams.set('image', atlas.plate.image.telescope.toLowerCase());
    else url.searchParams.delete('image');
    history.replaceState(history.state, '', url);
  }, [atlas, exposure]);
  const pending = useRef<Promise<string> | null>(null);
  const close = useCallback(() => {
    pending.current = null;
    setAtlas(null);
    setReader(null);
  }, []);
  useEffect(() => {
    const restore = () => {
      close();
      const trip = detail.current;
      detail.current = null;
      if (trip?.origin === location.href && resume()) return;
      setAtlas(atlasFromUrl());
      setReader(reportFromUrl());
    };
    window.addEventListener('popstate', restore);
    return () => window.removeEventListener('popstate', restore);
  }, [close, resume]);
  const pendingTopic = useRef<string | undefined>(undefined);
  const open = useCallback((topic?: string, period?: PublicationWindow, headlines = false) => {
    const filter = newsFilter(topic, period);
    const key = JSON.stringify([topic, period, headlines]);
    detail.current = null;
    bookmark.current = null;
    setAtlas(null);
    if (pending.current && pendingTopic.current === key) return pending.current;
    pendingTopic.current = key;
    setReader({ items: null, index: 0, topic, period });
    const request = recentNews().then((reports) => {
      if (pending.current !== request) return 'The visitor closed the news reader.';
      pending.current = null;
      const items = selectReports(reports, topic, period);
      const missing = !!reports.length && !items.length;
      const list = headlines && items.length > 1;
      setReader({ items, index: 0, topic, period, missing, feed: reports, headlines: list });
      if (list) return publicationBrief(period) + headlineBrief(items, 0);
      if (missing) return publicationBrief(period) + noReport(filter) + archiveHint(topic);
      return publicationBrief(period) + newsBrief(items.slice(0, 1)) + (items.length ? '' : archiveHint(topic));
    });
    pending.current = request;
    return request;
  }, []);
  function browseStories(request?: 'Enceladus' | 'Dragonfly' | 'Juno' | 'Cassini' | 'Ganymede') {
    const items = storyArchive(request ?? reader?.topic);
    if (request === 'Enceladus' && items[0]?.archived !== 'cassini-plumes') return 'No archived Enceladus story available for this date.';
    if (request === 'Ganymede' && items[0]?.archived !== 'ganymede-aurora') return 'No archived Ganymede story available for this date.';
    if (request === 'Cassini' && items[0]?.archived !== 'cassini-glint') return 'No archived Cassini story available for this date.';
    if (request === 'Juno' && items[0]?.archived !== 'juno-io') return 'No archived Juno report available for this date.';
    if (request === 'Dragonfly' && items[0]?.archived !== 'dragonfly') return 'No archived Dragonfly report available for this date.';
    if (!items.length) return 'No archived stories available for this date.';
    pending.current = null;
    bookmark.current = null;
    detail.current = null;
    setAtlas(null);
    setReader({ items, index: 0 });
    return newsBrief([items[0]]);
  }
  // The filtered list and the complete feed are one verified snapshot.
  // Keep the same story selected when broadening a successful search.
  function allStories() {
    if (!reader?.feed?.length) return;
    const current = reader.items?.[reader.index];
    const index = current ? Math.max(0, reader.feed.indexOf(current)) : 0;
    setReader({ items: reader.feed, feed: reader.feed, index });
    return newsBrief([reader.feed[index]]);
  }
  function showHeadlines(first: number) {
    if (!reader?.items?.length || !reader.feed) return;
    const { items, topic, period, feed } = reader;
    setReader({items, topic, period, feed, index:first, headlines:true});
    return publicationBrief(period) + headlineBrief(items, first);
  }
  function chooseHeadline(index: number) {
    if (!reader?.items?.[index]) return;
    setReader({...reader, index, headlines:false});
    return publicationBrief(reader.period) + newsBrief([reader.items[index]]);
  }
  function step(delta: number) {
    if (!reader?.items?.length) return 'No stories available.';
    const { items, index } = reader;
    if (reader.headlines) return showHeadlines(headlinePage(index, items.length, delta));
    const next = (index + delta + items.length) % items.length;
    setAtlas(null);
    setReader({ items, index: next, topic: reader.topic, period: reader.period, feed: reader.feed });
    return newsBrief([items[next]]);
  }
  const visible = reader?.headlines ? undefined : reader?.items?.[reader.index];
  // Only a curated story ID belongs in a share link. Never put a live
  // article URL, search terms or a transcript in the page address.
  const story = visible?.archived;
  useEffect(() => {
    const url = new URL(location.href);
    if (story && !url.searchParams.has('observation') && !url.searchParams.has('atlas')) {
      if (url.searchParams.get('story') === story) return;
      url.searchParams.set('story', story);
    } else if (url.searchParams.has('story')) {
      url.searchParams.delete('story');
    } else return;
    history.replaceState(history.state, '', url);
  }, [story]);
  const isAurora = story === 'ganymede-aurora' && !!showAurora;
  function openAurora() {
    if (!isAurora || !showAurora) return;
    close();
    showAurora();
    return auroraOpening;
  }
  const isJuno = story === 'juno-io' && !!showIo;
  function openIo() {
    if (!isJuno || !showIo) return;
    const url = new URL(location.href);
    url.searchParams.set('story','juno-io');
    history.replaceState(history.state,'',url);
    close();
    showIo();
    return junoOpening;
  }
  const isPole = !!showPole && !!visible && /\b(?:lunar south pole|moon['’]s south pole|south pole of the moon|shackleton crater)\b/i.test(visible.title+' '+visible.excerpt);
  function openPole() {
    if (!isPole || !reader || !showPole) return;
    const origin = location.href;
    bookmark.current = reader;
    close();
    detail.current = { origin, destination: showPole() };
    return 'Opening a related lunar lighting simulation at Shackleton. Do not present this as a chosen landing site.';
  }
  const isDetector = visible?.link === detectorReport.link && !!showDetector;
  function openDetector() {
    if (!isDetector || !showDetector || !reader) return;
    bookmark.current = reader;
    detail.current = { origin: location.href, destination: location.pathname };
    close();
    showDetector();
    return detectorOpening;
  }
  const isDragonfly = visible?.archived === 'dragonfly' && !!showTitanImage;
  const isCassini = visible?.archived === 'cassini-glint' && !!showTitanImage;
  function openTitanImage() {
    if (!showTitanImage || (!isDragonfly && !isCassini)) return;
    // Preserve the report as its own entry even if Stella opens the map
    // before the effect that synchronizes the archive URL has run.
    const url = new URL(location.href);
    url.searchParams.set('story',isCassini ? 'cassini-glint' : 'dragonfly');
    history.replaceState(history.state,'',url);
    url.searchParams.delete('story');
    url.searchParams.set('observation',isCassini ? 'sunglint' : 'dragonfly');
    history.pushState({...history.state, dragonflyStory: isDragonfly, cassiniStory: isCassini},'',url);
    close();
    showTitanImage(isCassini ? 'vims' : 'titan');
    if (isCassini) return cassiniOpening;
    return 'Opening the NASA landing map. Wait for confirmation. Offer “back to the story”.';
  }
  const field = visible && reportField(visible.title, visible.excerpt, visible.link);
  const release = visible && storyPhoto(visible.link);
  function browsePhoto(id: string) {
    const view = atlas?.browse(id);
    if (view) setAtlas(view);
    return view;
  }
  function showRelease() {
    if (!field || !release) return;
    setAtlas(Atlas.fromPhoto(field));
  }
  const debut = visible?.link === romanFirst.link;
  function selectRoman(id: RomanView) {
    if (!debut) return;
    if (id === 'beta-carinae') return openClip();
    const target = fields.find((f) => f.id === id)!;
    setAtlas(Atlas.fromPhoto(target));
    return atlasBrief(target, 'loading');
  }
  const beta = visible?.link === betaReport.link;
  const clipControl = useRef<ClipControl>(null);
  const clipStatus = useCallback((clip: ClipStatus) => {
    setReader(prev=>prev?.clip && prev.clip!==clip ? {...prev,clip} : prev);
  },[]);
  function openClip() {
    pending.current = null;
    setAtlas(null);
    setReader((beta || debut) && reader ? {...reader, clip:'loading'} : {
      items:[{...betaReport,archived:'beta-carinae'}], index:0, clip:'loading',
    });
    return clipBrief('loading');
  }
  const isTerra = visible?.link === terraReport.link;
  function terraUnavailable() {
    setReader((prev) => (prev?.terra ? { ...prev, terraFailed: true } : prev));
  }
  function compareTerra(terra: TerraPose = terraHome) {
    pending.current = null;
    setAtlas(null);
    setReader(isTerra && reader ? { ...reader, terra } : { items: [terraReport], index: 0, terra });
    return terraBrief(terra);
  }
  const isEarthset = visible?.link === earthsetReport.link;
  function openOrion(fromMoon = !reader && location.pathname === moonRoute) {
    pending.current = null;
    setAtlas(null);
    const flyby = new OrionFlyby(matchMedia('(prefers-reduced-motion: reduce)').matches);
    const source = isEarthset && reader ? reader : {items:[earthsetReport],index:0};
    setReader({...source, flyby, earthset:source.earthset ?? {fromMoon,focus:'full',status:'loading'}});
    return flyby.brief();
  }
  function openEarthset(focus: ImageView<keyof typeof earthsetSpots> = 'full') {
    pending.current = null;
    setAtlas(null);
    const source = isEarthset && reader ? reader : { items:[earthsetReport], index:0 };
    const status = isEarthset && reader?.earthset ? reader.earthset.status : 'loading';
    setReader({ ...source, earthset:{focus,status,fromMoon:reader?.earthset?.fromMoon ?? (!reader && location.pathname === moonRoute)} });
    return status === 'loading' ? 'Loading Earthset photograph. Wait for confirmation.'
      : status === 'failed' ? 'Earthset photograph unavailable.' : earthsetBrief;
  }
  function earthsetLoaded(failed: boolean) {
    setReader(r => r?.earthset ? {...r,earthset:{...r.earthset,status:failed?'failed':'ready'}} : r);
  }
  const isHaumea = visible?.link === haumeaReport.link;
  function openHaumea(focus: ImageView<keyof typeof layers> = 'full') {
    pending.current = null;
    setAtlas(null);
    const source = isHaumea && reader ? reader : { items:[haumeaReport], index:0 };
    const status = isHaumea && reader?.haumea ? reader.haumea.status : 'loading';
    setReader({ ...source, haumea:{focus,status} });
    return status === 'loading' ? 'Loading Haumea artwork. Wait for confirmation.'
      : status === 'failed' ? 'Haumea artwork unavailable.' : haumeaBrief;
  }
  function haumeaLoaded(failed: boolean) {
    setReader(r => r?.haumea ? {...r,haumea:{...r.haumea,status:failed?'failed':'ready'}} : r);
  }
  const isSelfie = visible?.link === selfieReport.link;
  function openSelfie(focus: ImageView<keyof typeof selfieSpots> = 'full') {
    pending.current = null;
    setAtlas(null);
    const source = isSelfie && reader ? reader : { items: [selfieReport], index: 0 };
    const status = isSelfie && reader?.selfie && !reader.panorama ? reader.selfie.status : 'loading';
    setReader({ ...source, panorama: undefined, selfie: { focus, status } });
    return status === 'loading' ? 'Loading Curiosity’s selfie. Wait for confirmation.'
      : status === 'failed' ? 'Curiosity selfie unavailable.' : selfieBrief;
  }
  function selfieLoaded(failed: boolean) {
    setReader(r => r?.selfie ? { ...r, selfie: { ...r.selfie, status: failed ? 'failed' : 'ready' } } : r);
  }
  const isOdyssey = visible?.link === odysseyReport.link;
  function openOdyssey(focus: OdysseyView = 'full', fromMars = reader?.odyssey?.fromMars) {
    pending.current = null;
    setAtlas(null);
    const source = isOdyssey && reader ? reader : { items:[odysseyReport], index:0 };
    const status = isOdyssey && reader?.odyssey && !reader.panorama ? reader.odyssey.status : 'loading';
    setReader({ ...source, panorama:undefined, odyssey:{focus,status,fromMars} });
    return status === 'loading' ? 'Loading Odyssey’s Mars images. Wait for confirmation.'
      : status === 'failed' ? 'Odyssey images unavailable.' : odysseyBrief;
  }
  function odysseyLoaded(failed: boolean) {
    setReader(r => r?.odyssey ? {...r,odyssey:{...r.odyssey,status:failed?'failed':'ready'}} : r);
  }
  const isCuriosity = visible?.link === marsReport.link;
  const openCuriosity = () => openRover('curiosity');
  const openPerseverance = () => openRover('perseverance');
  function openRover(id: Panorama['id']) {
    const panorama=new Panorama(id);
    pending.current = null;
    setAtlas(null);
    setReader(
      (isCuriosity || ((isOdyssey || isSelfie) && !panorama.singing)) && reader
        ? { ...reader, panorama }
        : { items: [panorama.singing ? singingReport : marsReport], index: 0, panorama },
    );
    return panorama.brief;
  }
  const isVoyager = visible?.link === voyagerReport.link;
  const voyager = reader?.voyager;
  useSyncExternalStore(voyager?.subscribe ?? noopSubscribe, voyager?.snapshot ?? idle);
  function openVoyager() {
    pending.current = null;
    setAtlas(null);
    const model = new Signal();
    setReader(
      isVoyager && reader
        ? { ...reader, voyager: model }
        : { items: [voyagerReport], index: 0, voyager: model },
    );
    return model.brief();
  }
  const isBennu = visible?.link === bennuReport.link;
  const bennu = reader?.bennu;
  useSyncExternalStore(bennu?.subscribe ?? noopSubscribe, bennu?.snapshot ?? idle);
  function openBennu(site = false) {
    pending.current = null;
    const model = new Bennu();
    if (site) model.aim(true);
    setReader(
      isBennu && reader ? { ...reader, bennu: model } : { items: [bennuReport], index: 0, bennu: model },
    );
    return model.brief();
  }
  const gold = visible?.link === goldReport.link;
  const clipper = visible?.link === clipperReport.link;
  const isPlumeStory = story === 'cassini-plumes';
  function openPlumeStudy(view: Exposure | 'model' = 'limb') {
    if (!reader || !isPlumeStory) return;
    const plumes = new Plumes(matchMedia('(prefers-reduced-motion: reduce)').matches);
    if (view !== 'model') plumes.photograph(view);
    setReader({ ...reader, plumes });
    return plumes.brief();
  }
  const isGaia = visible?.link === gaiaReport.link;
  function openDance() {
    pending.current=null;
    const dance=new StarDance(matchMedia('(prefers-reduced-motion: reduce)').matches);
    setAtlas(null);
    setReader(isGaia && reader ? {...reader,dance} : {items:[{...gaiaReport,archived:'gaia'}],index:0,dance});
    return dance.brief();
  }
  const northern = visible?.link === solargraphReport.link;
  const isSunset = northern || visible?.link === sunsetReport.link;
  function openSiteSunsets(site:import('../astronomy/types').ObserverLocation,year:number) {
    pending.current=null;
    const sunsets=new Sunsets(matchMedia('(prefers-reduced-motion: reduce)').matches,site,year);
    setAtlas(null);
    setReader({items:[],index:0,sunsets});
    return sunsets.brief();
  }
  function openSunsets(north = northern) {
    pending.current=null;
    const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sunsets=north ? Sunsets.northernSky(reduced) : new Sunsets(reduced);
    const story=north ? {...solargraphReport,archived:'solargraph'} : {...sunsetReport,archived:'sunsets'};
    setAtlas(null);
    setReader(visible?.link===story.link && reader ? {...reader,sunsets} : {items:[story],index:0,sunsets});
    return sunsets.brief();
  }
  function openFlyby() {
    pending.current=null;
    const flyby=new Flyby(matchMedia('(prefers-reduced-motion: reduce)').matches);
    setAtlas(null);
    setReader(clipper && reader ? {...reader, split:undefined,flyby} : {items: [{ ...clipperReport, archived: 'clipper-earth' }],index:0,flyby});
    return flyby.brief();
  }
  function comparisonUnavailable() {
    setReader(prev => prev?.split !== undefined ? { ...prev, splitFailed: true } : prev);
  }
  function compare(split: number, useGold = gold) {
    pending.current = null;
    setReader((useGold ? gold : clipper) && reader
      ? { ...reader, flyby: undefined, split }
      : { items: [useGold ? goldReport : clipperReport], index: 0, split });
  }
  useSyncExternalStore(reader?.plumes?.subscribe ?? noopSubscribe, reader?.plumes?.snapshot ?? idle);
  useSyncExternalStore(reader?.dance?.subscribe ?? noopSubscribe, reader?.dance?.snapshot ?? idle);
  useSyncExternalStore(reader?.sunsets?.subscribe ?? noopSubscribe, reader?.sunsets?.snapshot ?? idle);
  const jezero = useJezero(!atlas && reader?.panorama?.singing ? reader.panorama : undefined);
  const framing = useSyncExternalStore(
    reader?.panorama?.subscribe ?? noopSubscribe,
    reader?.panorama?.snapshot ?? idle,
  );
  const worlds = visible && visit ? newsWorlds(isTerra ? 'Earth' : visible.title, visible.excerpt) : [];
  const brief = !atlas && reader?.headlines && reader.items
    ? publicationBrief(reader.period) + headlineBrief(reader.items, reader.index)
    : !atlas && reader?.plumes ? reader.plumes.brief() + ' Offer “back to the story” for the archived report.'
    : !atlas && reader?.dance ? reader.dance.brief()
    : !atlas && reader?.sunsets ? reader.sunsets.brief()
    : !atlas && reader?.flyby ? reader.flyby.brief(false) : !atlas && reader?.clip ? clipBrief(reader.clip) :
    !atlas && reader?.terra
      ? reader.terraFailed
        ? 'Terra images failed to load. Offer the NASA source or back to the story. ' + terraReport.link
        : terraBrief(reader.terra)
      : !atlas && reader?.panorama
        ? reader.panorama.brief + ' ' + framing + (reader.panorama.singing ? ' ' + jezero.brief : '') + (isOdyssey ? ' ' + odysseyBridge : reader.selfie ? ' ' + selfieBridge : '')
        : !atlas && reader?.earthset
          ? reader.earthset.status === 'loading' ? 'Loading Earthset photograph. Wait for confirmation.'
            : reader.earthset.status === 'failed' ? 'Earthset photograph unavailable. Offer Back.'
            : earthsetBrief + ' ' + orionOffer + (typeof reader.earthset.focus === 'object' ? ' Free crop.' : reader.earthset.focus === 'full' ? ' Full Earthset photograph.' : ' Enlarged ' + earthsetSpots[reader.earthset.focus].name + '.')
        : !atlas && reader?.haumea
          ? reader.haumea.status === 'loading' ? 'Loading Haumea artwork. Wait for confirmation.'
            : reader.haumea.status === 'failed' ? 'Haumea artwork unavailable. Offer Back.'
            : haumeaBrief + (typeof reader.haumea.focus === 'object' ? ' Free crop.' : reader.haumea.focus === 'full' ? ' Full cutaway.' : ' Enlarged ' + layers[reader.haumea.focus].name + '.')
        : !atlas && reader?.selfie
          ? reader.selfie.status === 'loading' ? 'Loading Curiosity’s selfie. Wait for confirmation.'
            : reader.selfie.status === 'failed' ? 'Curiosity selfie unavailable. Offer Back.'
            : selfieBrief + (typeof reader.selfie.focus === 'object' ? ' Free crop.' : reader.selfie.focus === 'full'
              ? ' Full selfie.' : ' Enlarged ' + selfieSpots[reader.selfie.focus].name + '.')
        : !atlas && reader?.odyssey
          ? reader.odyssey.status === 'loading' ? 'Loading Odyssey’s Mars images. Wait for confirmation.'
            : reader.odyssey.status === 'failed' ? 'Odyssey images unavailable. Offer Back.'
            : odysseyBrief + (typeof reader.odyssey.focus === 'object' ? ' Manually framed detail. Do not infer the landmark.' : reader.odyssey.focus === 'full' ? ' Full triptych.' : ' Enlarged ' + odysseySpots[reader.odyssey.focus].name + '.')
        : !atlas && voyager
          ? voyager.brief()
          : !atlas && bennu
            ? bennu.brief()
            : !atlas && reader?.split !== undefined
              ? reader.splitFailed
                ? 'The comparison failed to load. Offer Back to story or the NASA source. ' + visible?.link
                : gold ? goldBrief(reader.split) : clipperBrief(reader.split)
              : atlas
                ? atlasBrief(atlas.field, exposure) + (exposure === 'photo' ? galaxyDetail : '')
                : !reader?.items
                  ? undefined
                  : reader.missing
                    ? publicationBrief(reader.period) + noReport(newsFilter(reader.topic, reader.period)) + archiveHint(reader.topic)
                    : publicationBrief(reader.period) + newsBrief(visible ? [visible] : []) +
                      (visible ? '' : archiveHint(reader.topic)) +
                      (worlds.length ? ' Related models available on request: ' + worlds.map(w=>w.name).join(', ') + '. Wait for a choice.' : '') +
                      (isPole ? ' Offer “Show me Shackleton crater” as a related model of polar sunlight. No landing site is implied.' : '') +
                      (isDetector ? ' ' + detectorOffer : '') +
                      (isDragonfly ? ' ' + landingOffer : '') +
                      (isPlumeStory ? ' ' + plumeOffer : '') +
                      (isCassini ? ' ' + cassiniOffer : '') +
                      (isGaia ? ' '+gaiaOffer : '') +
                      (northern ? ' '+solargraphOffer : isSunset ? ' '+sunsetOffer : '') +
                      (isAurora ? ' ' + auroraOffer : '') +
                      (isJuno ? ' ' + junoOffer : '') +
                      (debut ? ' '+romanChoices : '') +
                      (beta ? ' Offer “play the video” for the Roman coronagraph demonstration. ' + betaReport.excerpt : '') +
                      (isTerra ? ' ' + terraDates + ' Offer “compare the images” to explore the Gulf Coast with Terra.' : '') +
                      (isEarthset ? ' ' + earthsetOffer : '') +
                      (isHaumea ? ' ' + haumeaOffer : '') +
                      (isOdyssey ? ' ' + odysseyOffer : '') +
                      (isSelfie ? ' ' + selfieOffer : '') +
                      (isCuriosity
                        ? ' Offer “show me the panorama” to look across Valle Grande with Curiosity or “show me Singing Canyon” for Perseverance.'
                        : '') +
                      (isVoyager ? ' Offer “send a signal to Voyager” to illustrate the round trip.' : '') +
                      (isBennu ? ' Offer “show me Bennu” to open the asteroid’s 3D laser model.' : '') +
                      (gold ? ' ' + goldDates + ' Offer “compare both images” for visible light and thermal infrared.' : '') +
                      (clipper ? ' Offer “show me the flyby” to replay the JPL prediction or “show me the image” to compare two infrared views of Earth.' : '') +
                      (release
                        ? 'related' in release ? ' ' + spiralOffer : ' This report has a verified photo in the atlas. Offer “show me the image”.'
                        : '') +
                      (field ? ' A sky map is available for ' + field.name + '. Offer “show me that”.' : '');
  function back() {
    if (!atlas && reader?.plumes) {
      if (!reader.plumes.leavePhoto()) setReader({ ...reader, plumes: undefined });
    } else if (!atlas && reader?.dance) setReader({...reader,dance:undefined});
    else if (!atlas && reader?.sunsets?.site) close();
    else if (!atlas && reader?.sunsets) setReader({...reader,sunsets:undefined});
    else if (!atlas && reader?.flyby) setReader({...reader,flyby:undefined});
    else if (!atlas && reader?.clip) setReader({...reader, clip:undefined});
    else if (!atlas && reader?.terra) setReader({ ...reader, terra: undefined, terraFailed: undefined });
    else if (!atlas && reader?.panorama) setReader({ ...reader, panorama: undefined });
    else if (!atlas && reader?.earthset?.fromMoon) close();
    else if (!atlas && reader?.earthset) setReader({...reader,earthset:undefined});
    else if (!atlas && reader?.haumea) setReader({...reader,haumea:undefined});
    else if (!atlas && reader?.selfie) setReader({ ...reader, selfie: undefined });
    else if (!atlas && reader?.odyssey?.fromMars) close();
    else if (!atlas && reader?.odyssey) setReader({...reader,odyssey:undefined});
    else if (!atlas && voyager && reader) setReader({ ...reader, voyager: undefined });
    else if (!atlas && reader?.bennu) setReader({ ...reader, bennu: undefined });
    else if (!atlas && reader?.split !== undefined) setReader({ ...reader, split: undefined, splitFailed: undefined });
    else if (atlas && debut) setAtlas(null);
    else if (atlas && atlas.snapshot() !== 'map') atlas.setExposure('map');
    else if (atlas && history.state?.fromGallery && !reader) history.back();
    else if (atlas) setAtlas(null);
    else close();
  }
  function explore(target: Destination) {
    if (!reader || !visible || !visit) return;
    const saved = { items: reader.items, index: reader.index, topic: reader.topic, period: reader.period, feed: reader.feed };
    bookmark.current = saved;
    close();
    const origin = location.href;
    const path = location.pathname;
    const destination = visit(target, () => {
      if (bookmark.current === saved) resume();
    });
    detail.current = destination && destination !== path ? { origin, destination } : null;
  }
  function follow(message: string) {
    if (!atlas && isPlumeStory && reader && visible) {
      if (reader.plumes && returnToReport(message)) {
        setReader({ ...reader, plumes: undefined });
        return newsBrief([visible]) + ' ' + plumeOffer;
      }
      if (!reader.plumes) {
        const evidence = plumeEvidence(message);
        if (evidence) return evidence;
      }
      if (reader.plumes) {
        const reply = reader.plumes.command(message, back);
        if (reply) return reply;
      } else {
        const view = plumeStoryView(message);
        if (view) return openPlumeStudy(view);
      }
    }
    if (!atlas && plumeStoryRequest(message)) return browseStories('Enceladus');
    if (!atlas && reader?.dance) {
      if (visible && returnToReport(message)) { back(); return newsBrief([visible])+' '+gaiaOffer; }
      const reply=reader.dance.command(message,back);
      if(reply)return reply;
    }
    if (!atlas && gaiaRequest(message)) return openDance();
    if (!atlas) {
      if (reader?.earthset?.fromMoon && /^(?:(?:go )?back|return) to (?:the )?moon[.!?]?$/i.test(message.trim())) {
        close();
        return 'Returning to the Moon.';
      }
      if (reader?.flyby instanceof OrionFlyby) {
        if (returnToReport(message) && visible) {
          setReader({...reader,flyby:undefined,earthset:undefined});
          return newsBrief([visible]);
        }
        if (/^(?:go )?back(?: to (?:the )?(?:photo|image))?[.!?]?$/i.test(message.trim())) {
          back();
          return 'Returning to the NASA photograph.';
        }
        return reader.flyby.command(message);
      }
      if (orionRequest(message,!!reader?.earthset)) return openOrion();
      if (isEarthset && visible && reader?.earthset && (returnToReport(message) || /^(?:go )?back[.!?]?$/i.test(message.trim()))) {
        if (reader.earthset.fromMoon && !returnToReport(message)) {
          close();
          return 'Returning to the Moon.';
        }
        setReader({...reader,earthset:undefined});
        return newsBrief([visible]) + ' ' + earthsetOffer;
      }
      const earthsetFocus = earthsetCommand(message,!!reader?.earthset);
      if (earthsetFocus) return openEarthset(earthsetFocus);
      if (isEarthset && !reader?.earthset && releasePhotoRequest(message)) return openEarthset();
      if (isHaumea && visible && reader?.haumea && (returnToReport(message) || /^(?:go )?back[.!?]?$/i.test(message.trim()))) {
        back();
        return newsBrief([visible]) + ' ' + haumeaOffer;
      }
      const layer = haumeaCommand(message,isHaumea);
      if (layer) return openHaumea(layer);
      if (isHaumea && !reader?.haumea && releasePhotoRequest(message)) return openHaumea();
      if (isSelfie && visible && reader && (reader.selfie || reader.panorama)) {
        if (returnToReport(message)) {
          setReader({ ...reader, panorama: undefined, selfie: undefined });
          return newsBrief([visible]) + ' ' + selfieOffer;
        }
        if (/^(?:go )?back[.!?]?$/i.test(message.trim()) ||
          (reader.panorama && reader.selfie && /back to (?:the )?selfie/i.test(message))) {
          back();
          return reader.panorama && reader.selfie ? 'Returning to the selfie.' : newsBrief([visible]);
        }
      }
      const detail = selfieCommand(message, isSelfie && !reader?.panorama);
      if (detail === 'rover') return openCuriosity();
      if (detail) return openSelfie(detail);
      if (isSelfie && !reader?.selfie && !reader?.panorama && releasePhotoRequest(message)) return openSelfie();
      if (isOdyssey && visible && reader && (reader.odyssey || reader.panorama)) {
        if (returnToReport(message)) {
          setReader({...reader,panorama:undefined,odyssey:undefined});
          return newsBrief([visible]) + ' ' + odysseyOffer;
        }
        if (/^(?:go )?back[.!?]?$/i.test(message.trim())) {
          back();
          return reader.panorama && reader.odyssey ? 'Returning to Odyssey.' : reader.odyssey?.fromMars ? 'Returning to Mars.' : newsBrief([visible]);
        }
      }
      const request = odysseyCommand(message, isOdyssey && (!reader?.panorama || /odyssey/i.test(message)));
      if (request === 'rover') return openCuriosity();
      if (request === 'full' && reader?.panorama && reader.odyssey && /back to/i.test(message)) {
        back();
        return 'Returning to Odyssey.';
      }
      if (request) return openOdyssey(request);
      if (isOdyssey && !reader?.panorama && !reader?.odyssey && releasePhotoRequest(message)) return openOdyssey();
    }
    if (!atlas && reader?.sunsets) {
      if (visible && returnToReport(message)) { back(); return newsBrief([visible]); }
      const answer=reader.sunsets.command(message,back);
      if(answer)return answer;
    }
    if (!atlas && northernRequest(message)) return openSunsets(true);
    if (!atlas && sunsetRequest(message)) return openSunsets(northern && !/california|santa monica/i.test(message));
    if (!atlas && reader?.flyby && visible) {
      if (returnToReport(message) || /^(?:go )?back[.!?]?$/i.test(message.trim())) {
        back();
        return newsBrief([visible]);
      }
      const answer=reader.flyby.command(message);
      if(answer)return answer;
    }
    if (!atlas) {
      if (gold && /^(?:when (?:were (?:these|the) (?:photos|images|pictures) taken|was (?:this|that|the) (?:image|photo|picture) taken)|when did gold take (?:these|them))[?!.]?$/i.test(message.trim())) return goldDates;
      const split = goldCommand(message, gold);
      if (split !== undefined) {
        if (gold && reader?.splitFailed) return brief;
        compare(split, true);
        return goldBrief(split);
      }
    }
    if (!atlas && flybyRequest(message,!!clipper)) return openFlyby();
    if (requestsRomanViews(message)) {
      let report = visible;
      if (!debut) {
        const items = storyArchive();
        const index = items.findIndex((item) => item.link === romanFirst.link);
        if (index < 0) return;
        report = items[index];
        pending.current = null;
        setReader({ items, index });
      } else if (reader?.clip) setReader({ ...reader, clip: undefined });
      setAtlas(null);
      return report && newsBrief([report]) + ' ' + romanChoices;
    }
    if (debut && !reader?.clip && !atlas) {
      const choice = romanChoice(message);
      if (choice) return choice === 'list' ? romanChoices : selectRoman(choice);
    }
    if (!atlas && reader?.headlines && reader.items &&
        !auroraStoryRequest(message) && !junoStoryRequest(message) && !cassiniStoryRequest(message) && !dragonflyStoryRequest(message)) {
      const action = headlineTurn(message, reader.index, reader.items);
      if (action?.error) return action.error;
      if (action?.index !== undefined) return chooseHeadline(action.index);
      if (action?.page !== undefined) return showHeadlines(action.page);
    }
    if (!atlas && visible && reader?.feed && /^(?:back to|list) (?:the )?headlines[.!?]?$/i.test(message.trim()))
      return showHeadlines(headlinePage(reader.index,reader.items!.length));
    if (isTerra && !atlas && terraDateQuestion(message)) return 'Answer in place. ' + terraDates;
    if (!atlas && story && /^(?:stella,? )?(?:please )?(?:save|bookmark|keep) (?:this|the) (?:story|report|discovery)(?: (?:in|to) (?:my |the )?journal)?[.!?]?$/i.test(message.trim())) {
      openJournal({story});
      return 'Opening a journal preview. The visitor can save this archive story on this device.';
    }
    if (dragonflyStoryRequest(message)) return browseStories('Dragonfly');
    if (cassiniStoryRequest(message)) return browseStories('Cassini');
    if (auroraStoryRequest(message)) return browseStories('Ganymede');
    if (!atlas && isAurora && auroraModelRequest(message)) return openAurora();
    if (junoStoryRequest(message)) return browseStories('Juno');
    if (!atlas && story==='juno-io') {
      const evidence = junoEvidence(message);
      if (evidence) return evidence;
      if (junoCutaway(message)) return openIo() ?? 'The cutaway is unavailable in this view. Stay with the story.';
    }
    if (wantsStoryArchive(message)) return browseStories();
    if (!atlas && isPole && requestShackleton(message)) return openPole();
    if (!atlas && isDetector && detectorRequest(message)) return openDetector();
    if (!atlas && isCassini) {
      const evidence = glintAnswer(message);
      if (evidence) return 'Answer in place. ' + evidence;
    }
    if (!atlas && ((isDragonfly && landingMapRequest(message)) || (isCassini && reflectionRequest(message)))) return openTitanImage();
    const clip = !atlas && coronagraphRequest(message,beta || debut,!!reader?.clip);
    if (clip === 'open' && !reader?.clip) return openClip();
    if (clip && reader?.clip && visible) {
      if (clip === 'back') {
        back();
        return newsBrief([visible]);
      }
      if (reader.clip==='failed' || reader.clip==='loading') return clipBrief(reader.clip);
      clipControl.current?.run(clip==='open'?'replay':clip);
      return 'Requested ' + clip + ' for Beta Carinae. Wait for the updated playback state.';
    }
    if (!atlas && reader?.feed && !reader.earthset && !reader.haumea && !reader.selfie && !reader.odyssey && !reader.terra && !reader.panorama && !reader.clip && !reader.flyby &&
        !reader.dance && !reader.sunsets && reader.split === undefined && !voyager && !bennu) {
      const next = refineHeadlines(message, reader.feed, reader.items?.[reader.index], !!reader.headlines, reader.topic, reader.period);
      if (next) {
        const { topic, period, items, headlines, index } = next;
        setReader({ ...next, feed: reader.feed, missing: !items.length });
        return publicationBrief(period) + (headlines ? headlineBrief(items, index)
          : items.length ? newsBrief([items[index]]) : noReport(newsFilter(topic, period)) + archiveHint(topic));
      }
    }
    if (!atlas) {
      if (
        (reader?.panorama || reader?.terra) &&
        visible &&
        (returnToReport(message) || /^(?:go )?back[.!?]?$/i.test(message.trim()))
      ) {
        back();
        return newsBrief([visible]);
      }
      if (isTerra && !reader?.terra && releasePhotoRequest(message)) return compareTerra();
      const current = reader?.terra;
      const terra = terraCommand(
        message,
        isTerra,
        current ? { ...current, zoom: frameTerra(current, innerWidth, innerHeight).zoom } : undefined,
      );
      if (terra && reader?.terraFailed) return brief;
      if (terra) return compareTerra(terra);
      const listening = jezero.answer(message);
      if (listening) return listening;
      if (asksPerseverance(message)) return openPerseverance();
      if (reader?.panorama?.singing && marsCommand(message,false,false)) return openCuriosity();
      const rover = marsCommand(message, isCuriosity, !!reader?.panorama, reader?.panorama?.singing);
      if (rover) {
        if (!reader?.panorama) return openCuriosity();
        reader.panorama.move(rover);
        return 'Panorama request ' + rover + '. ' + reader.panorama.brief;
      }
      if (voyager && visible) {
        if (returnToReport(message) || /^(?:go )?back[.!]?$/i.test(message.trim())) {
          if (voyager.inspect && !returnToReport(message)) {
            voyager.toggleInspect();
            return voyager.brief();
          }
          back();
          return newsBrief([visible]);
        }
        const answer = voyager.command(message);
        if (answer) return answer;
      }
      if (voyagerRequest(message, isVoyager)) {
        if (voyager && /(?:send|transmit)/i.test(message)) return voyager.command('replay');
        return voyager?.brief() ?? openVoyager();
      }
      if (bennu && visible) {
        if (returnToReport(message) || /^(?:go )?back[.!]?$/i.test(message.trim())) {
          back();
          return newsBrief([visible]);
        }
        if (bennu.command(message)) return bennu.brief();
      }
      if (isBennu && sampleRequest(message)) return openBennu(true);
      if (bennuCommand(message, isBennu)) return bennu?.brief() ?? openBennu();
      const split = clipperCommand(message, clipper, clipper && reader?.split !== undefined);
      if (split !== undefined) {
        if (clipper && reader?.splitFailed) return brief;
        compare(split, false);
        return clipperBrief(split);
      }
      if (
        reader?.split !== undefined &&
        visible &&
        (returnToReport(message) || /^(?:go )?back[.!]?$/i.test(message.trim()))
      ) {
        back();
        return newsBrief([visible]);
      }
    }
    if (!reader && !atlas && returnToReport(message)) return resume();
    if (atlas?.field.id === 'lmc' && atlas.snapshot() === 'photo') {
      if (/^(?:zoom out|show (?:me )?the (?:whole|full) (?:field|image))[.!?]?$/i.test(message.trim())) {
        atlas.locateGalaxy(2);
        return 'Returning to the wide Large Magellanic Cloud field.';
      }
      const index = lmcRequest(message);
      if (index !== undefined) {
        atlas.locateGalaxy(index);
        return lmcSpots[index].brief;
      }
    }
    if ((atlas?.field.id === 'ngc1365' || atlas?.field.id === 'abell-3128' || atlas?.field.id === 'fornax-a') && atlas.snapshot() === 'photo') {
      const pair = atlas.field.id === 'fornax-a';
      const webb = atlas.field.id === 'ngc1365';
      const index = webb ? spiralRequest(message) : pair ? fornaxRequest(message) : abellRequest(message);
      if (index !== undefined) {
        atlas.locateGalaxy(index);
        return (webb ? spiralSpots : pair ? fornaxSpots : abellSpots)[index].brief;
      }
      if (
        /^(?:zoom out|show (?:me )?the (?:whole|full) (?:field|image|cluster))[.!?]?$/i.test(message.trim())
      ) {
        atlas.locateGalaxy(2);
        return 'Returning to the wide ' + atlas.field.name + ' field.';
      }
    }
    if (atlas?.field.id === 'northern-coalsack' && atlas.snapshot() === 'photo') {
      const request =
        /^(?:stella,? )?(?:(?:can|could) (?:we|you) )?(?:please )?(?:where is|show (?:me|us)|locate|find|mark|see|point out) (?:the )?(?:(first|larger|second|smaller|other|next) )?(globules?|clumps?|one)[.!?]?$/i.exec(
          message.trim(),
        );
      if (request && (request[1] || request[2].toLowerCase() !== 'one')) {
        const which = request[1]?.toLowerCase();
        const i = atlas.locateGlobule(
          which === 'first' || which === 'larger'
            ? 0
            : which === 'second' || which === 'smaller'
              ? 1
              : undefined,
        );
        return i === 0
          ? 'Marking the larger globule with the red rim. Offer “show me the other one”.'
          : 'Marking the smaller globule. Look for the thin red rim around its head.';
      }
    }
    if (
      atlas?.field.id === 'sn2023ono' &&
      atlas.snapshot() === 'photo' &&
      /^(?:please )?(?:where is|where’s|where's|show me|locate|find|mark|point out) (?:the |that )?(?:supernova|exploding star|sn ?2023 ?ono)[.!?]?$/i.test(
        message.trim(),
      )
    ) {
      atlas.locateTarget();
      return 'The gold ring marks SN 2023ono, the blue point between the galaxy center and the brighter star. The position is approximate.';
    }
    if (
      atlas?.field.id === 'galactic-center' &&
      atlas.snapshot() === 'photo' &&
      /^(?:please )?(?:where is|where’s|where's|show me|locate|find|mark|point out) (?:the )?(?:black hole|sagittarius a(?:\s*\*| star)?|sgr a\*?)[.!?]?$/i.test(
        message.trim(),
      )
    ) {
      atlas.locateTarget();
      return 'The temporary gold ring marks the direction of Sagittarius A*. Roman shows the surrounding stars and dust. The black hole itself is unresolved.';
    }
    if (
      !atlas &&
      release &&
      field &&
      releasePhotoRequest(message)
    ) {
      showRelease();
      return atlasBrief(field, 'loading');
    }
    if (atlas?.plate.image && atlas.snapshot() === 'map' &&
      /^(?:stella,? )?(?:please )?(?:(?:go |take me )?back to|return to|reopen) (?:the |that )?(?:photo|image|mosaic|picture)[.!?]?$/i.test(message.trim())) {
      atlas.setExposure('loading');
      return atlasBrief(atlas.field, 'loading');
    }
    const image = atlas?.snapshot() === 'photo' && atlas.plate.image;
    if (atlas?.field.id === 'orion-pair' && image) {
      const split = orionDivider(message);
      if (split !== undefined) {
        atlas.setSplit(split);
        return split === 0 ? 'Roman infrared only, same crop.' : split === 1
          ? 'Hubble only, same crop.' : 'Divider centered. Hubble left, Roman right.';
      }
    }
    const requested = archiveRequest(message, image ? { image } : undefined);
    if (requested) {
      const neighbor = browsePhoto(requested);
      if (neighbor) return atlasBrief(neighbor.field, 'loading');
      if (!atlas || atlas.field.id !== requested) {
        const target = fields.find(item => item.id === requested)!;
        setAtlas(Atlas.fromPhoto(target));
        return atlasBrief(target, 'loading');
      }
      if (atlas.snapshot() !== 'photo') atlas.setExposure('loading');
      return atlasBrief(atlas.field, atlas.snapshot());
    }
    const imageField = mosaicRequest(message, atlas?.field ?? field);
    if (imageField) {
      const view = atlas?.field === imageField ? atlas : new Atlas(imageField);
      if (view.snapshot() !== 'photo') view.setExposure('loading');
      if (view !== atlas) setAtlas(view);
      return atlasBrief(imageField, view.snapshot());
    }
    if (
      atlas &&
      atlas.snapshot() !== 'map' &&
      /^(?:go back|back|(?:go )?back to the (?:sky )?map)[.!]?$/i.test(message.trim())
    ) {
      back();
      return atlasBrief(atlas.field);
    }
    if (
      atlas &&
      /^(?:please )?(?:zoom in|get closer|zoom out|go wider|recenter|center it)[.!?]?$/i.test(message.trim())
    ) {
      if (/center/i.test(message)) atlas.reset();
      else atlas.zoom(/out|wider/i.test(message) ? 1.5 : 1 / 1.5);
      return atlasBrief(atlas.field, atlas.snapshot());
    }
    const target = atlasRequest(message, atlas?.field ?? field);
    if (target) {
      setAtlas(new Atlas(target));
      return atlasBrief(target);
    }
    if (atlas && /^(?:go back|back|back to the story|close (?:the )?map)[.!]?$/i.test(message.trim())) {
      setAtlas(null);
      return visible ? newsBrief([visible]) : 'Closed the sky map.';
    }
    if (!reader || !visible) return;
    const date = publicationAnswer(message, visible);
    if (date) return date;
    const action = newsFollowUp(message, worlds, reader.offered);
    if (!action) return;
    if (action.delta !== undefined) return step(action.delta);
    if (action.target) {
      explore(action.target);
      return (
        'Opening the explorer view of ' +
        action.target.name +
        '. This is a related model. Offer “back to the story” to reopen the NASA report.'
      );
    }
    setReader({ ...reader, question: action.question, offered: action.choices });
    return action.question;
  }
  // Keep one handler for the mounted flight, while resolving reports and
  // image requests against the currently displayed article.
  const latest = useRef(follow);
  useLayoutEffect(() => {
    latest.current = follow;
  });
  const respond = useCallback((message: string) => latest.current(message), []);
  return {
    reader,
    jezero,
    allStories,
    showHeadlines, chooseHeadline,
    browseStories, isPole, openPole, isDetector, openDetector, isAurora, openAurora, isDragonfly, isCassini, openTitanImage, isJuno, openIo,
    debut, selectRoman, beta, openClip, clipControl, clipStatus,
    terraUnavailable,
    comparisonUnavailable,
    isTerra,
    compareTerra,
    isEarthset, openOrion, openEarthset, earthsetLoaded, isHaumea, openHaumea, haumeaLoaded, isCuriosity, isOdyssey, openOdyssey, odysseyLoaded, isSelfie, openSelfie, selfieLoaded,
    openCuriosity, openPerseverance,
    isPlumeStory, openPlumeStudy, isGaia, openDance, isSunset, northern, openSunsets: () => openSunsets(), openSiteSunsets, openFlyby,
    openVoyager,
    isVoyager,
    isBennu,
    openBennu,
    clipper,
    gold,
    compare,
    backToReport,
    openImage,
    browsePhoto,
    release,
    showRelease,
    atlas,
    back,
    field,
    locate: () => field && setAtlas(new Atlas(field)),
    open,
    step,
    close,
    brief,
    worlds,
    explore,
    follow: respond,
  };
}
