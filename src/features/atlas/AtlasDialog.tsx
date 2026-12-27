import { angel, angelBrief } from './snowAngel';
import { lmc, lmcBrief } from './lmc';
import { spiral, spiralBrief } from './spiral';
import { fornaxProcessing } from './fornax';
import { abellProcessing } from './abell';
import { useRef, useEffect, useState, useSyncExternalStore } from 'react';
import { MathUtils } from 'three';
import { CopyView } from '../pilot/CopyView';
import { romanOrion } from './romanOrion';
import { adjacentPhoto, type Atlas } from './targets';

import './atlas.css';

export function AtlasDialog({
  atlas,
  browse,
  back,
  hangUp,
}: {
  atlas: Atlas;
  browse: (id: string) => void;
  back: () => void;
  hangUp?: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const marker = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    atlas.attach(marker.current);
    return () => atlas.attach(null);
  }, [atlas]);
  const [info, setInfo] = useState(false);
  const points = useRef(new Map<number, { x: number; y: number }>()).current;
  const tap = useRef<{ x: number; y: number } | null>(null);
  const pinchExitDistance = useRef(0);
  const { field } = atlas;
  const state = useSyncExternalStore(atlas.subscribe, atlas.snapshot);
  const link = useRef<HTMLAnchorElement>(null);
  useEffect(() => {
    atlas.attachLink(link.current);
    return () => atlas.attachLink(null);
  }, [atlas, info, state]);
  const image = atlas.plate.image;
  const photo = state === 'photo';
  const swipe = useRef<{ x: number; y: number } | null>(null);
  function page(step: 1 | -1) {
    if (!photo || !image) return;
    // Paging unmounts the pressed chevron while the next texture loads.
    // Return focus to the modal so keyboard navigation keeps working.
    ref.current?.focus();
    setInfo(false);
    browse(adjacentPhoto({ image }, step));
  }
  const comparing = photo && field.id === 'orion-pair';
  const split = useSyncExternalStore(atlas.subscribe, atlas.split);
  const sn = field.id === 'sn2023ono';
  const cloud = image === lmc;
  const snow = image === angel;
  const webb = image === spiral;
  const north = field.id === 'northern-coalsack';
  const pair=field.id==='fornax-a';
  const cluster=field.id==='abell-3128';
  const roman = photo && field.id === 'galactic-center';
  useEffect(() => {
    const el = ref.current!;
    el.showModal();
    el.focus();
    let timer: number;
    function wake() {
      clearTimeout(timer);
      delete el.dataset.idle;
      timer = window.setTimeout(() => {
        el.dataset.idle = 'true';
      }, 3500);
    }
    const events = ['pointerdown', 'pointermove', 'wheel', 'keydown'];
    events.forEach((event) => el.addEventListener(event, wake));
    wake();
    return () => {
      clearTimeout(timer);
      events.forEach((event) => el.removeEventListener(event, wake));
      el.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="atlas"
      aria-label={field.name + ' sky map'}
      onCancel={(e) => {
        e.preventDefault();
        back();
      }}
      onKeyDown={(e) => {
        e.stopPropagation();
        const step = 4;
        switch (e.key) {
          case 'PageUp':
          case 'PageDown':
            page(e.key === 'PageUp' ? -1 : 1);
            break;
          case 'ArrowLeft':
            atlas.pan(step, 0);
            break;
          case 'ArrowRight':
            atlas.pan(-step, 0);
            break;
          case 'ArrowUp':
            atlas.pan(0, step);
            break;
          case 'ArrowDown':
            atlas.pan(0, -step);
            break;
          case '+':
          case '=':
            atlas.zoom(0.8);
            break;
          case '-':
            atlas.zoom(1.25);
            break;
          case 'Home':
            atlas.reset();
            break;
          default:
            return;
        }
        e.preventDefault();
      }}
    >
      <div
        className="atlas__sky"
        onWheel={(e) => {
          const { width, height, left, top } = e.currentTarget.getBoundingClientRect();
          atlas.zoom(Math.exp(MathUtils.clamp(e.deltaY, -300, 300) * 0.002),
            (e.clientX - left - width / 2) / height, (e.clientY - top) / height - .5);
        }}
        onPointerDown={(e) => {
          swipe.current = !points.size && photo && atlas.plate.scale === 1
            ? {x:e.clientX, y:e.clientY} : null;
          tap.current =
            points.size === 0 && e.target instanceof HTMLButtonElement
              ? { x: e.clientX, y: e.clientY }
              : null;
          e.currentTarget.setPointerCapture(e.pointerId);
          points.set(e.pointerId, { x: e.clientX, y: e.clientY });
          // A single touch move can deliver the two fingers in successive
          // events. Require a deliberate squeeze from the widest framing.
          if (points.size === 2) {
            const [a, b] = points.values();
            pinchExitDistance.current = photo && atlas.plate.scale === 1
              ? Math.hypot(a.x - b.x, a.y - b.y) * .82 : 0;
          }
        }}
        onPointerMove={(e) => {
          const p = points.get(e.pointerId);
          if (!p) return;
          if (tap.current) {
            if (Math.hypot(tap.current.x - e.clientX, tap.current.y - e.clientY) < 6) return;
            tap.current = null;
          }
          if (points.size === 1) {
            // Start a page turn only at the horizontal limit. Portrait
            // crops must still pan across the full photograph first.
            if (swipe.current) {
              const { clientWidth: w, clientHeight: h } = e.currentTarget;
              const dx = e.clientX - swipe.current.x, dy = e.clientY - swipe.current.y;
              const limit = ((roman ? .86 : 1) - atlas.plate.height(w / h) * w / h) / 2;
              if (Math.hypot(dx, dy) < 6) return;
              if (Math.abs(dx) > Math.abs(dy) * 1.5 &&
                  -Math.sign(dx) * atlas.plate.x >= limit - .001) return;
              swipe.current = null;
            }
            atlas.drag(e.clientX - p.x, e.clientY - p.y, e.currentTarget.clientHeight);
          } else if (points.size === 2) {
            const other = [...points.values()].find((v) => v !== p)!;
            const from = Math.hypot(other.x - p.x, other.y - p.y),
              to = Math.hypot(other.x - e.clientX, other.y - e.clientY);
            if (from > 0 && to > 0) {
              const { width, height, left, top } = e.currentTarget.getBoundingClientRect();
              const x = (other.x + p.x - 2 * left - width) / (2 * height);
              const y = (other.y + p.y - 2 * top - height) / (2 * height);
              atlas.zoom(from / to, x, y, x + (e.clientX - p.x) / (2 * height),
                y + (e.clientY - p.y) / (2 * height), to < pinchExitDistance.current);
            }
          }
          p.x = e.clientX;
          p.y = e.clientY;
        }}
        onPointerUp={(e) => {
          if (swipe.current) {
            const dx = e.clientX - swipe.current.x, dy = e.clientY - swipe.current.y;
            if (Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.5) page(dx < 0 ? 1 : -1);
            swipe.current = null;
          }
          if (tap.current && Math.hypot(tap.current.x - e.clientX, tap.current.y - e.clientY) < 6)
            atlas.setExposure('loading');
          tap.current = null;
        }}
        onLostPointerCapture={(e) => points.delete(e.pointerId)}
        onDoubleClick={() => {
          if (!tap.current && state !== 'loading') atlas.reset();
        }}
      >
        <span className="atlas__ring" ref={marker}>
          {(roman || (sn && photo)) && <span className="atlas__core">{sn ? field.name : 'Sgr A*'}</span>}
          {image && !photo && (
            <button
              type="button"
              aria-label={'Open ' + image.telescope + (sn || north || snow || webb ? ' image' : ' mosaic')}
              disabled={state === 'loading'}
              onClick={(e) => {
                if (e.detail === 0) atlas.setExposure('loading');
              }}
            >
              +
            </button>
          )}
        </span>
      </div>
      {comparing && (
        <div className="atlas__seam" style={{left: split * 100 + '%'}}>
          <div role="slider" tabIndex={0} aria-label="Hubble and Roman divider"
            aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(split*100)}
            aria-valuetext={Math.round(split*100)+'% Hubble on the left, '+Math.round((1-split)*100)+'% Roman on the right'}
            onPointerDown={e=>{
              if (!e.isPrimary || e.button !== 0) return;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e=>{
              if(e.currentTarget.hasPointerCapture(e.pointerId)) atlas.setSplit(e.clientX / innerWidth);
            }}
            onKeyDown={e=>{
              const values: Record<string,number> = { ArrowLeft:split-.05,ArrowRight:split+.05,Home:0,End:1 };
              if (!Object.hasOwn(values,e.key)) return;
              e.stopPropagation();
              e.preventDefault();
              atlas.setSplit(values[e.key]);
            }}>
            <span aria-hidden="true">‹ ›</span>
          </div>
        </div>
      )}
      {photo && !info && ([-1, 1] as const).map(step => (
        <button key={step} className="atlas__page" type="button"
          aria-label={step < 0 ? 'Previous photo' : 'Next photo'} onClick={() => page(step)}>
          <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
            <path d={step < 0 ? 'M15 5l-7 7 7 7' : 'M9 5l7 7-7 7'} fill="none" stroke="currentColor" strokeWidth="1.8"/>
          </svg>
        </button>
      ))}
      {photo && image && !comparing && (
        <footer>
          <a href={image.source} target="_blank" rel="noreferrer">
            {image.credit}
          </a>
          {(field.id === 'orion' || north) && (
            <>
              {' '}
              ·
              <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
                CC BY 4.0
              </a>
            </>
          )}
        </footer>
      )}
      {state === 'loading' && (
        <div role="status">
          Loading {image?.telescope} {sn || north || snow || webb ? 'image' : 'mosaic'}…
        </div>
      )}
      {state === 'error' && <div role="alert">Image unavailable. Tap + to retry.</div>}
      <header data-pinned={info || !!hangUp || undefined}>
        <button type="button" aria-label="Back" onClick={back}>
          ←
        </button>
        <span>{atlas.previous?.plate.image?.label ?? (comparing && split === 0 ? 'Orion · Roman' : comparing && split === 1 ? 'Orion · Hubble' : photo ? image?.label : field.name)}</span>
        {photo && (field.id==='orion' || field.id==='roman-orion') &&
          <button type="button" aria-label="Compare Hubble and Roman" onClick={()=>{
            ref.current?.focus();
            setInfo(false);
            browse('orion-pair');
          }}>◐</button>}
        {hangUp && (
          <button type="button" aria-label="End conversation" onClick={hangUp}>
            ■
          </button>
        )}
        <button
          type="button"
          aria-label={
            (cloud || cluster || pair) && photo ? 'Explore next galaxy detail' : snow && photo ? 'Explore next S106 detail' : webb && photo ? 'Explore next spiral detail' : north && photo
              ? 'Locate next globule'
              : roman
                ? 'Locate Sagittarius A*'
                : sn && photo
                  ? 'Locate supernova'
                  : 'Center target'
          }
          onClick={roman || ((cloud || pair || cluster || sn || north || snow || webb) && photo) ? atlas.locateTarget : atlas.reset}
        >
          ◎
        </button>
        <button type="button" aria-label="Map sources" aria-expanded={info} onClick={() => setInfo(!info)}>
          ⓘ
        </button>
      </header>
      {info && (
        <aside>
          <a
            href={
              snow ? angel.source : cloud ? lmc.source : webb ? spiral.source : pair ? 'https://science.nasa.gov/asset/roman/fornax-a/' : cluster ? 'https://science.nasa.gov/asset/roman/abell-3128/' : north
                ? image?.source
                : sn
                  ? 'https://www.wis-tns.org/object/2023ono'
                  : 'https://simbad.harvard.edu/simbad/sim-id?Ident=' + encodeURIComponent(field.sim)
            }
            target="_blank"
            rel="noreferrer"
          >
            {webb ? 'NASA · Webb' : cloud || cluster || pair ? 'NASA · Roman' : north || snow ? 'ESA/Hubble' : sn ? 'Transient Name Server' : 'SIMBAD'} ↗
          </a>{' '}
          · J2000
          <br />
          RA {field.ra.toFixed(3)}° · Dec {field.dec.toFixed(3)}°
          {comparing && image ? <p>
            Hubble and ground-based imagery on the left. Roman infrared on the right. Drag the divider across
            the dust. Filters, assigned colors and resolution differ. This is an approximate alignment.
            <br/><a href={image.source} target="_blank" rel="noreferrer">ESA/Hubble</a> ·{' '}
            <a href={romanOrion.source} target="_blank" rel="noreferrer">NASA Roman</a> ·{' '}
            <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0 (Hubble)</a>
            <br/>{image.credit}
          </p> : cloud ? <p>
            {lmcBrief} Tap ◎ for NGC 1916, the S-shaped nebula and the wider field.
            The edges are cropped. {lmc.credit}
          </p> : pair ? <p>
            Roman · 7 December 2026. Tap ◎ to visit Fornax A, the spiral NGC 1317 and the wider field.
            Colors represent filters. The view crops the irregular edges. {fornaxProcessing}
          </p> : field.id === 'roman-orion' ? <p>
            Roman · 7 December 2026. Infrared filters are shown in assigned colors.
            The full field spans about 1.69°. The view crops the irregular edges.
            Next photo opens Hubble’s narrower view of Orion. Processing by Joseph DePasquale,
            Robert Hurt, Alyssa Pagan, Dario Fadda and Maxime Rizzo.
          </p> : cluster ? <p>
            Roman · 7 December 2026. Abell 3128 lies about 800 million light-years away.
            Tap ◎ to visit a gravitational lens behind the cluster, a jellyfish galaxy and the wide field.
            Infrared colors are assigned. The cropped field and two NASA close-ups are approximately registered.
            {' '}{abellProcessing}
          </p> : roman ? (
            <p>
              Roman infrared mosaic · 28 fields · 7 December 2026. Colors represent different filters. Cropped
              in the published orientation. Galactic north points down. ◎ marks the direction of Sagittarius
              A*. The black hole itself is unresolved. Processing by Alyssa Pagan, Joseph DePasquale, Robert
              Hurt, Dario Fadda and Maxime Rizzo.
            </p>
          ) : snow ? (
            <p>{angelBrief} <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>
          ) : webb ? (
            <p>{spiralBrief} Tap ◎ to move between the bright center and a spiral arm. The map marks the approximate field center.</p>
          ) : north ? (
            <p>
              Hubble’s field in Cygnus · 15 December 2026. The Northern Coalsack and the southern Coalsack are
              separate clouds.
              {photo &&
                ' Ultraviolet light from nearby stars makes hydrogen glow along the red rims. Tap ◎ to visit each globule. North is 11° left of vertical. The full image spans 3.28′ and is cropped to fit.'}
            </p>
          ) : sn && photo ? (
            <p>
              Hubble · Released December 16, 2026. The faint blue point below the center of ESO 480-G11 is a
              Type Ia supernova discovered in 2023. The brighter point farther down is a different star. Tap ◎
              to mark the supernova. This 512 × 452 image spans about 66″. Its sky placement is approximate,
              fitted to two Gaia DR3 stars.
            </p>
          ) : photo ? (
            <p>
              Hubble and ground-based mosaic · 30.03′ across. Previous photo opens Roman’s wider view. North is up. The frame is cropped as you zoom.
            </p>
          ) : (
            <p>
              The ring marks a direction on the sky. The star map is enhanced for visibility and shows the
              whole sky regardless of your horizon.
            </p>
          )}
          <a href="https://svs.gsfc.nasa.gov/4851/" target="_blank" rel="noreferrer">
            NASA / Gaia ↗
          </a>{' '}
          · Yale Bright Star Catalog
          <br />
          <a
            ref={link}
            href={'/?atlas=' + field.id + (photo && image ? '&image=' + image.telescope.toLowerCase() : '')}
            target="_blank"
            rel="noreferrer"
          >
            {photo ? 'Image' : 'Map'} permalink ↗
          </a>
          {photo && <CopyView link={atlas.imageLink} />}
        </aside>
      )}
    </dialog>
  );
}
