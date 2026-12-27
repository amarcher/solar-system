import { windSource, type Winds } from './jovianWind';
import { StormComparison } from './StormComparison';
import { blueMarble } from './stormScale';
import { apollo } from './apollo';
import type { PhotoPlate } from './useJupiterPhoto';
import { voyager, jiram, plumePhoto, pillan } from './ioPhotos';
import { useEffect, useRef, useState } from 'react';
import { jupiterCloudMap } from '../../data/textureManifest';
import { icons } from './icons';
import { redSpot as spot, type JupiterPhotoView } from './opal';
import './JupiterPhoto.css';

type Point = { x: number; y: number };
const home = { x: 0.5, y: 0.5, z: 1 };
function gesture(points: Map<number, Point>) {
  const [a, b] = points.values();
  return b ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) } : { ...a, d: 0 };
}
export function JupiterPhoto({
  view,
  choose,
  close,
  report,
  voice,
  talking,
  plate,
  loading,
  position,
  setPosition, winds, setWind, grid, reduced,
}: {
  view: JupiterPhotoView;
  choose: (view: JupiterPhotoView) => void;
  close: () => void;
  report: (status: 'ready' | 'failed') => void;
  voice?: () => void;
  talking: boolean;
  loading: boolean;
  plate?: PhotoPlate;
  position: number;
  winds: Winds;
  setWind: (state: Winds) => void;
  grid?: Uint8Array | null;
  reduced: boolean;
  setPosition: (x: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const points = useRef(new Map<number, Point>());
  const [size, resize] = useState({ w: innerWidth, h: innerHeight });
  const [detail, setDetail] = useState(home);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    (el.querySelector<HTMLElement>('[role="slider"]') ?? el).focus();
    const observer = new ResizeObserver(() => resize({ w: el.clientWidth, h: el.clientHeight }));
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.close();
    };
  }, []);
  const comparing = !plate && view === 'earth';
  const aspect = plate?.aspect ?? 2;
  // Reserve room for controls outside the scientific figure when fitted.
  const width = plate ? Math.min(size.w, Math.max(1, size.h - 144) * aspect) : Math.min(size.w, size.h * aspect);
  const loki = plate?.focus === jiram && (view === 'voyager' || view === 'spot');
  const focus = view === 'voyager' ? voyager : view === 'pillan' ? pillan : plate?.focus;
  // Fit one published inset between the header and credit, including in portrait.
  const inset = plate === plumePhoto && (view === 'pillan' || view === 'spot');
  const insetZoom = Math.min(size.w * .92 / .30, Math.max(1, size.h - 150) * aspect / .306) / width;
  const pose =
    view === 'full'
      ? home
      : loki || view === 'spot' || view === 'pillan'
        ? focus
          ? { ...focus, z: plate === apollo ? apollo.focus.zoom : loki ? 2.9 : inset ? insetZoom : Math.max(focus.zoom, Math.min(6, size.w / width * 2)) }
          : { ...spot, z: Math.min(10, (Math.min(size.w, size.h) * 8) / width) }
        : detail;
  const bound = (x: number, span: number) => {
    const edge = Math.min(0.5, span / 2);
    return Math.max(edge, Math.min(1 - edge, x));
  };
  const x = inset || loki ? pose.x : bound(pose.x, size.w / (width * pose.z)),
    y = inset || loki ? pose.y : bound(pose.y, (size.h * aspect) / (width * pose.z));
  function move(a: Point, b: Point, k: number) {
    const z = Math.max(1, Math.min(12, pose.z * k));
    if (z === 1) return choose('full');
    const dx = ((a.x - size.w / 2) / pose.z - (b.x - size.w / 2) / z) / width;
    const dy = (((a.y - size.h / 2) / pose.z - (b.y - size.h / 2) / z) * aspect) / width;
    setDetail({ x: bound(x + dx, size.w / (width * z)), y: bound(y + dy, (size.h * aspect) / (width * z)), z });
    choose('detail');
  }
  const visor = (p: {clientX:number; clientY:number}) =>
    plate === apollo && !loading && !failed &&
    Math.hypot(p.clientX - size.w/2 - (apollo.focus.x-.5)*width,
      p.clientY - size.h/2 - (apollo.focus.y-.5)*width/aspect) < Math.max(24, width*.08);
  const control = (name: string, icon: keyof typeof icons, press: () => void) => (
    <button type="button" aria-label={name} title={name} onClick={press}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  const center = { x: size.w / 2, y: size.h / 2 };
  return (
    <dialog
      className="jupiter-photo"
      aria-busy={!comparing && loading}
      ref={dialog}
      aria-label={plate?.label ?? 'Jupiter · Hubble'}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (comparing) return;
        if (e.key === '+' || e.key === '=') move(center, center, 1.5);
        if (e.key === '-') move(center, center, 1 / 1.5);
        if (e.key === 'Home') choose('full');
        if (e.key.startsWith('Arrow')) {
          e.preventDefault();
          move(
            center,
            {
              x: center.x + (Number(e.key === 'ArrowLeft') - Number(e.key === 'ArrowRight')) * 80,
              y: center.y + (Number(e.key === 'ArrowUp') - Number(e.key === 'ArrowDown')) * 80,
            },
            1,
          );
        }
      }}
    >
      {comparing ? <StormComparison grid={grid} moving={winds === 'flow'} position={position} setPosition={setPosition} width={size.w} height={size.h} report={report} /> :
      <div
        className="jupiter-photo__stage"
        onWheel={(e) => move(e.nativeEvent, e.nativeEvent, Math.exp(-0.002 * e.deltaY))}
        onClick={(e) => { if (view === 'full' && visor(e)) choose('spot'); }}
        onDoubleClick={(e) => {
          if (view === 'spot' && visor(e)) return;
          if (pose.z > 1) choose('full');
          else move(e.nativeEvent, e.nativeEvent, 3);
        }}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          points.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        }}
        onPointerMove={(e) => {
          const list = points.current;
          if (!list.has(e.pointerId)) return;
          const a = gesture(list);
          list.set(e.pointerId, { x: e.clientX, y: e.clientY });
          const b = gesture(list);
          move(a, b, a.d ? b.d / a.d : 1);
        }}
        onLostPointerCapture={(e) => points.current.delete(e.pointerId)}
      >
        {failed ? (
          <span role="alert">{plate === apollo ? 'Apollo 11 photo unavailable' : plate ? 'Spacecraft image unavailable' : 'Jupiter map unavailable'}</span>
        ) : (
          <img
            draggable={false}
            alt={plate?.description ?? 'Hubble’s global map of Jupiter, June 2019'}
            src={plate?.src ?? jupiterCloudMap.variants[0].path}
            onLoad={async (event) => {
              // Keep the underlying scene visible through decoding, including
              // on a cold visit. A late load must not update a reopened plate.
              const img = event.currentTarget;
              const src = img.src;
              try {
                await img.decode();
              } catch {
                if (!img.naturalWidth) return;
              }
              if (img.isConnected && img.src === src) report('ready');
            }}
            onError={() => {
              setFailed(true);
              report('failed');
            }}
            style={{
              clipPath: loki ? `inset(${(y-1/6)*100}% ${(5/6-x)*100}% ${(5/6-y)*100}% ${(x-1/6)*100}%)` : inset ? view === 'pillan'
                ? 'inset(17.3% 7.8% 52% 67.6%)'
                : 'inset(54% 4.8% 21% 64.7%)' : undefined,
              transition: (plate === apollo || plate?.instrument === 'iss') && !reduced && view !== 'detail'
                ? 'width .55s ease-in-out, left .55s ease-in-out, top .55s ease-in-out' : undefined,
              width: width * pose.z,
              left: center.x - x * width * pose.z,
              top: center.y - (y * width * pose.z) / aspect,
            }}
          />
        )}
      </div>}
      <header>
        {control('Return to scene', 'back', close)}
        <strong>{loki ? view === 'voyager' ? 'Voyager 1' : 'Juno · IR' : inset ? view === 'pillan' ? 'Pillan' : 'Prometheus' : comparing && winds !== 'off' ? (grid === null ? 'Wind unavailable' : 'Wind model') : comparing ? 'Earth for scale' : plate?.label ?? 'Hubble · 2019'}</strong>
        {comparing && control(winds === 'off' ? 'Show winds' : 'Hide winds', 'wind',
          () => setWind(winds === 'off' ? 'flow' : 'off'))}
        {comparing && grid && !reduced && control(winds === 'flow' ? 'Pause winds' : 'Resume winds',
          winds === 'flow' ? 'pause' : 'play', () => setWind(winds === 'flow' ? 'still' : 'flow'))}
        {!failed && loki &&
          control(view === 'voyager' ? 'Show Juno' : 'Show Voyager 1', 'nextStop',
            () => choose(view === 'voyager' ? 'spot' : 'voyager'))}
        {!failed && plate === plumePhoto && view !== 'full' &&
          control(view === 'pillan' ? 'Prometheus and its shadow' : 'Pillan plume', 'nextStop',
            () => choose(view === 'pillan' ? 'spot' : 'pillan'))}
        {!failed && !plate && control(comparing ? 'Hide Earth' : 'Compare with Earth', 'lineup',
          () => choose(comparing ? 'spot' : 'earth'))}
        {!failed &&
          (view === 'full'
            ? control(plate === apollo ? 'Find Neil Armstrong' : plate?.instrument === 'iss' ? 'Find Mimas' : plate ? 'Zoom in' : 'Great Red Spot', 'lens', () => choose('spot'))
            : control(plate ? 'Full image' : 'Whole map', 'up', () => choose('full')))}
        {voice && control(talking ? 'End conversation' : 'Talk to Stella', 'voice', voice)}
      </header>
      {comparing && grid && <a className="jupiter-photo__winds" href={windSource} target="_blank" rel="noreferrer">Winds · 2019 ↗</a>}
      {comparing && <a className="jupiter-photo__apollo" href={blueMarble.source} target="_blank" rel="noreferrer">Apollo 17 · 1972 ↗</a>}
      <a
        href={plate?.source ?? jupiterCloudMap.provenance.sourceUrl}
        target="_blank"
        rel="noreferrer"
        title={plate?.credit ?? jupiterCloudMap.provenance.credit}
      >
        {comparing ? 'Hubble · 2019' : plate?.credit ?? 'NASA / ESA · OPAL'} ↗
      </a>
    </dialog>
  );
}
