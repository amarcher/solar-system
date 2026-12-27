import { useEffectEvent, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CopyView } from '../pilot/CopyView';
import { surveyPath } from './surveyLink';
import { isSelk, selkDetails, selkRadar } from './selk';
import { descentPhoto } from './descent';
import { icons } from '../pilot/icons';
import {PebblePanel} from './Pebbles';
import { Coast, type CoastControl } from './Coast';
import { canyons, huygens, coastSource, isRadar, radarSource, vimsSource, seas, type Sea, source, type MapView } from './mission';
import './map.css';
export function DragonflyMap({
  guide,
  headsetRoom,
  descending,
  origin,
  pending,
  view,
  plateImage,
  coastMemory,
  choose,
  back,
  land,
  flyover,
  voice,
  talking,
  notice,
  report,
}: {
  guide?: React.ReactNode;
  headsetRoom: boolean;
  descending: boolean;
  origin?: string;
  pending?: boolean;
  view: MapView;
  plateImage: React.RefObject<HTMLImageElement | null>;
  coastMemory: CoastControl;
  choose: (view: MapView) => void;
  back: () => void;
  land: () => void;
  flyover: () => void;
  voice?: () => void;
  talking: boolean;
  notice?: string;
  report: (status: 'ready' | 'failed') => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current!;
    el.showModal();
    (el.querySelector<HTMLElement>('.dragonfly-map__coast') ?? el).focus();
    return () => el.close();
  }, []);
  const control = (icon: keyof typeof icons, name: string, press: () => void) => (
    <button className="dragonfly-map__icon" aria-label={name} title={name} onClick={press}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const [routeReady, setRouteReady] = useState(false);
  const guiding = view === 'survey';
  const aerial = view === 'aerial' || guiding;
  const currentPath = () => {
    const seconds = coastMemory.handle.current?.pose.routeSeconds;
    if (seconds !== undefined) return surveyPath({mode: aerial ? 'aerial' : 'coast', seconds});
  };
  const toggleRoute = () => choose(guiding ? 'aerial' : 'survey');
  const coast = view === 'coast' || aerial;
  // Reveal on intentional input without changing the camera crop. Keep
  // focused controls reachable by Tab even after the pointer fades.
  useEffect(() => {
    const dialog = ref.current!;
    if (!aerial || !ready || failed || notice) return;
    let timer = 0;
    const wake = () => {
      clearTimeout(timer);
      delete dialog.dataset.resting;
      timer = window.setTimeout(() => { dialog.dataset.resting = 'true'; }, 2400);
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && !e.buttons) wake();
    };
    wake();
    dialog.addEventListener('pointermove', move);
    dialog.addEventListener('pointerdown', wake);
    dialog.addEventListener('keydown', wake, true);
    dialog.addEventListener('focusin', wake);
    return () => {
      clearTimeout(timer);
      delete dialog.dataset.resting;
      dialog.removeEventListener('pointermove', move);
      dialog.removeEventListener('pointerdown', wake);
      dialog.removeEventListener('keydown', wake, true);
      dialog.removeEventListener('focusin', wake);
    };
  }, [aerial, guiding, ready, failed, notice]);
  const approach = descentPhoto(view);
  const [crop, setCrop] = useState<string>();
  const retreat = () => crop ? setCrop(undefined) : back();
  const selk = isSelk(view);
  const detail = selk && view !== 'selkRadar' ? selkDetails[view] : undefined;
  const channels = view === 'canyons' || view === 'branches';
  const sizes = view==='sizes';
  const surface = view === 'huygens' || view === 'pebbles' || sizes;
  const frame = huygens.frame;
  const plate = (src: string, alt: string) => (
    <MapImage src={src} alt={alt} memory={plateImage} onStatus={status => {
      setReady(status === 'ready');
      setFailed(status === 'failed');
      report(status);
    }} />
  );
  const radar = isRadar(view);
  const vims = view === 'vims' || view === 'glint';
  const global = view === 'vims' || view === 'titan' || view === 'polar';
  const zoom = () => {
    if (approach) choose(approach.next);
    if (view === 'selk') choose('selkRadar');
    if (view === 'selkRadar') choose('crater');
    if (channels) choose('branches');
    if (surface) choose('pebbles');
    if (view === 'kraken') choose('coast');
    if (global) choose(vims ? 'glint' : radar ? 'kraken' : 'region');
  };
  return (
    <dialog
      ref={ref}
      aria-label={
        approach ? approach.label : selk ? selkRadar.label : channels ? canyons.label : surface ? 'Huygens surface photograph' : vims
          ? 'Cassini near-infrared view of Titan'
          : aerial ? 'Illustrated aerial view of Titan' : radar || coast
            ? 'Cassini radar of Titan'
            : 'Dragonfly landing region'
      }
      className="dragonfly-map"
      aria-busy={pending || undefined}
      data-view={view}
      data-descending={descending || undefined}
      data-coast={coast || undefined}
      data-talking={talking || undefined}
      onCancel={(e) => {
        e.preventDefault();
        retreat();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        // Repeated native cancel events can close the dialog even while
        // its parent map is still selected. Step back inside the modal.
        if (e.key === 'Escape') {
          e.preventDefault();
          if (!e.repeat) retreat();
          return;
        }
        if (pending) return;
        if (coast && ready && e.key === ' ' && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          if (!e.repeat) toggleRoute();
        }
        if (e.key === '+' || e.key === '=') zoom();
        if (e.key === '-') retreat();
      }}
    >
      {guide}
      <header>
        {control(
          'back',
          crop ? 'Show full mosaic' : approach ? (view === 'huygens-low' ? 'Back to upper mosaic' : 'Close image') : selk ? (detail ? 'Show full radar' : 'Back to landing map') : channels ? (view === 'branches' ? 'Show full image' : 'Close image') : surface ? (sizes ? 'Back to photo' : view === 'pebbles' ? 'Show full photo' : origin ? 'Back to descent mosaic' : 'Close photo') : vims
            ? global
              ? 'Close photo'
              : 'Show full photo'
            : global
              ? 'Close map'
              : aerial ? 'Return to radar' : coast ? 'Show labels' : radar
                ? 'Show northern seas'
                : 'Show Titan',
          retreat,
        )}
        <strong>
          {approach ? approach.label : selk ? (detail?.label ?? selkRadar.label) : channels ? canyons.label : surface ? huygens.label : vims
            ? global
              ? 'Titan · Near infrared'
              : 'Kraken Mare · Glint'
            : aerial ? 'Titan · Illustration' : coast ? 'Titan · Cassini radar' : radar
              ? view === 'polar'
                ? 'Titan · Cassini radar'
                : seas[view]
              : global
                ? 'Dragonfly · Titan'
                : view === 'selk'
                  ? 'Selk Crater'
                  : 'Ahmakiq Undae'}
        </strong>
        {coast && ready && routeReady && (
          <>
            <CopyView className="dragonfly-map__icon" label="Copy coastal route link" link={() => {
              const path = currentPath();
              return path && new URL(path, location.origin).href;
            }} />
            {headsetRoom && control('headset', 'Open this route in headset', () => {
              const path = currentPath();
              if (path) location.assign('/ar' + path.slice(1));
            })}
          </>
        )}
        {voice && control('voice', talking ? 'End conversation' : 'Talk to Stella', voice)}
      </header>
      <div className="dragonfly-map__stage" inert={pending}>
        {approach ? (
          <div className="dragonfly-map__descent" style={{transformOrigin:approach.x*100+'% '+approach.y*100+'%'}}>
            <button className="dragonfly-map__terrain" aria-label={crop ? 'Zoom out' : 'Inspect terrain'}
              onClick={event => {
                if (crop) return setCrop(undefined);
                const rect = event.currentTarget.getBoundingClientRect();
                const x = (event.clientX - rect.left) / rect.width;
                const y = (event.clientY - rect.top) / rect.height;
                setCrop(event.detail ? x*100+'% '+y*100+'%' : '40% 40%');
              }}>
              <img src={approach.src} draggable={false} alt={approach.alt}
                style={{transformOrigin:crop,transform:crop?'scale(2.3)':'none'}}
                onLoad={()=>{setReady(true);report('ready')}}
                onError={()=>{setFailed(true);report('failed')}}/>
            </button>
            {ready && !failed && !crop && <button className="dragonfly-map__track"
              aria-label={view === 'huygens-low' ? 'Select touchdown X' : 'Select descent circle'} title={approach.action} onClick={zoom}
              style={{left:approach.x*100+'%',top:approach.y*100+'%',width:approach.radius*200+'%'}}/>}
          </div>
        ) : selk ? (
          <div className="dragonfly-map__selk">
            <img src={selkRadar.src} draggable={false}
              alt="Cassini radar mosaic with Selk Crater near the center and parallel dunes at lower right."
              style={{transform: detail ? `scale(${view === 'crater' ? 3.35 : 4.4}) translate(${50 - detail.x * 100}%, ${50 - detail.y * 100}%)` : 'scale(1) translate(0%, 0%)'}}
              onLoad={() => { setReady(true); report('ready'); }}
              onError={() => { setFailed(true); report('failed'); }} />
            {ready && !detail && (['crater', 'dunes'] as const).map(id => {
              const {x, y, label} = selkDetails[id];
              return <button key={id} aria-label={label} title={label} onClick={() => choose(id)}
                style={{left: x * 100 + '%', top: y * 100 + '%'}} />;
            })}
            {detail && <button aria-label="Zoom out" onClick={back} />}
          </div>
        ) : channels ? (
          <button className="dragonfly-map__channels" aria-label={view === 'branches' ? 'Zoom out' : 'Inspect channels'}
            onClick={view === 'branches' ? back : zoom}>
            <img src={canyons.src} draggable={false}
              alt="Dark channels branch across the upper left of Cassini’s radar image and join Ligeia Mare on the right."
              onLoad={()=>{setReady(true);report('ready')}}
              onError={()=>{setFailed(true);report('failed')}} />
          </button>
        ) : surface ? (
          <button className="dragonfly-map__huygens" aria-label={view === 'pebbles' ? 'Zoom out' : 'Inspect pebbles'}
            onClick={view === 'pebbles' ? back : zoom}>
            <img src={huygens.src} draggable={false}
              alt="Processed color photograph of rounded objects on Titan’s surface beneath a hazy orange horizon."
              style={{width: frame.fullWidth/frame.width*100+'%', left: -frame.x/frame.width*100+'%', top: -frame.y/frame.height*100+'%'}}
              onLoad={()=>{setReady(true);report('ready')}}
              onError={()=>{setFailed(true);report('failed')}} />
          </button>
        ) : coast ? (
          <Coast key={coastMemory.revision} routeReady={setRouteReady} resume={() => choose('survey')} aerial={aerial} guiding={guiding} hold={() => choose('aerial')} fallback={() => choose('coast')} memory={coastMemory} report={status => {
            setReady(status === 'ready');
            setFailed(status === 'failed');
            report(status);
          }} />
        ) : vims ? (
          <div className="dragonfly-map__vims">
            {plate('/scenes/PIA18432.jpg', 'Cassini’s near-infrared mosaic of Titan. Sunlight reflects off Kraken Mare at upper left.')}
            {ready &&
              (global ? (
                <button className="dragonfly-map__spark" aria-label="Zoom to the sunglint" onClick={zoom} />
              ) : (
                <button className="dragonfly-map__wide" aria-label="Zoom out" onClick={back} />
              ))}
          </div>
        ) : radar ? (
          <div className="dragonfly-map__radar">
            {plate('/scenes/PIA17655.jpg', 'Cassini radar in false color. Dark seas surround Titan’s north pole. Kraken Mare stretches toward the lower right.')}
            {ready &&
              global &&
              (Object.keys(seas) as Sea[]).map((sea) => (
                <button key={sea} data-sea={sea} aria-label={'Zoom to ' + seas[sea]} onClick={() => choose(sea)} />
              ))}
            {ready && !global && <button className="dragonfly-map__wide" aria-label="Zoom out" onClick={back} />}
          </div>
        ) : (
          <div className="dragonfly-map__plate">
            {plate('/scenes/ahmakiq.webp', 'Titan with a yellow box locating Dragonfly’s destination. In the enlargement the purple dunes lie below Selk Crater.')}
            {ready &&
              (global ? (
                <button
                  className="dragonfly-map__overview"
                  aria-label="Zoom to Ahmakiq Undae"
                  onClick={() => choose('region')}
                />
              ) : (
                <>
                  <button
                    className="dragonfly-map__dunes"
                    aria-label="Land in the illustrated dunes"
                    onClick={land}
                  />
                  <button
                    className="dragonfly-map__crater"
                    aria-label={view === 'selk' ? 'Inspect Selk on radar' : 'Locate Selk Crater'}
                    onClick={() => choose(view === 'selk' ? 'selkRadar' : 'selk')}
                  />
                </>
              ))}
          </div>
        )}
        {sizes && ready && !failed && <PebblePanel/>}
        {failed && <p role="alert">{vims || surface ? 'Image unavailable' : 'Map unavailable'}</p>}
        {!failed && !ready && <p role="status">Loading Titan…</p>}
      </div>
      <footer inert={pending}>
        <a href={approach ? approach.source : selk ? '/scenes/selk-credit.txt' : channels ? canyons.source : surface ? huygens.source : coast ? coastSource : vims ? vimsSource : radar ? radarSource : source} target="_blank" rel="noreferrer">
          {approach ? approach.credit : selk ? 'Lorenz et al. · PSJ 2:24 · CC BY 4.0' : channels ? canyons.credit : surface ? huygens.credit : vims
            ? 'NASA/JPL-Caltech/Univ. Arizona/Univ. Idaho'
            : radar || coast
              ? 'NASA/JPL-Caltech/ASI/USGS'
              : 'NASA / Jason Barnes'}{' '}
          ↗
        </a>
        {notice && <span role="alert">{notice}</span>}
        {(view === 'selk' || view === 'region') && control('radar', 'Open Selk radar', () => choose('selkRadar'))}
        {view === 'dunes' && ready && control('land', 'Visit illustrated dunes', land)}
        {selk && ready && control('lens', view === 'crater' ? 'Find linear dunes' : 'Find Selk Crater', () => choose(view === 'crater' ? 'dunes' : 'crater'))}
        {approach && ready && !failed && control('land',approach.action,zoom)}
        {view==='huygens' && ready && !failed && control('up','Show Huygens descent',()=>choose('huygens-descent'))}
        {surface && ready && !failed && control(sizes?'photo':'lineup',sizes?'Hide models':'Compare pebbles', () => choose(sizes?'huygens':'sizes'))}
        {aerial && ready && control(guiding ? 'pause' : 'play', guiding ? 'Pause coastal flight' : 'Follow Kraken Mare coastline', toggleRoute)}
        {view === 'coast' && ready && control('sunrise', 'Tilt into illustrated aerial view', () => choose('aerial'))}
        {view === 'ligeia' && control('photo', 'Vid Flumina canyons', () => choose('canyons'))}
        {channels && control('radar', 'Locate Ligeia Mare', () => choose('ligeia'))}
        {view === 'kraken' && ready && control('lens', 'Explore coastline without labels', zoom)}
        {view === 'kraken' && control('photo', 'Cassini sunglint', () => choose('vims'))}
        {vims && control('radar', 'Kraken Mare on radar', () => choose('kraken'))}
        {vims && global && ready && control('lens', 'Enlarge reflection', zoom)}
        {(view === 'kraken' || coast || view === 'glint') && <small>Illustrated flight</small>}
        {radar && !failed && global && control('lens', 'Zoom into Kraken Mare', zoom)}
        {(view === 'kraken' || coast || view === 'glint') && control('fly', 'Fly over Kraken Mare', flyover)}
        {!approach && !selk && !channels && !surface && !vims && !radar && !coast && !global && <small>Illustrated dune landing</small>}
        {!approach && !selk && !channels && !surface && !vims &&
          !radar && !coast &&
          !failed &&
          (global
            ? control('lens', 'Zoom into landing region', () => choose('region'))
            : control('land', 'Start illustrated landing', land))}
      </footer>
    </dialog>
  );
}

// Returning from a flight must paint the same plate on the first frame.
// Remounting a fresh img can briefly show only the black dialog, even on
// a warm cache. Reattach one loaded element before paint, without a copy.
function MapImage({ src, alt, memory, onStatus }: {
  src: string;
  alt: string;
  memory: React.RefObject<HTMLImageElement | null>;
  onStatus: (status: 'ready' | 'failed') => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const notify = useEffectEvent(onStatus);
  useLayoutEffect(() => {
    const cached = memory.current;
    if (cached && cached.getAttribute('src') === src) {
      host.current!.appendChild(cached);
      notify('ready');
      return () => cached.remove();
    }

    const image = new Image();
    image.alt = alt;
    image.onload = () => {
      // Retain at most one successful plate. Failed requests can retry.
      memory.current = image;
      notify('ready');
    };
    image.onerror = () => notify('failed');
    image.src = src;
    host.current!.appendChild(image);
    return () => {
      image.onload = image.onerror = null;
      image.remove();
    };
  }, [memory, src, alt]);
  return <div ref={host} />;
}
