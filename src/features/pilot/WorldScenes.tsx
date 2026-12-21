import {icons} from './icons';
import { formatObserver } from '../../astronomy/earthSite';
import { DEFAULT_OBSERVER, type ObserverLocation } from '../../astronomy/types';
import { rockyWorld } from './rockyWorld';
import { cloudWorld } from './cloudWorld';
import { SceneShortcuts } from '../../components/ui/SceneShortcuts';
import { NewsIcon } from './NewsIcon';
import { ScenePreview } from './ScenePreview';
import { useScenePreview, type GalleryChoice } from './useScenePreview';
import { useRef, useState, type RefObject } from 'react';
import type { Expedition } from './expedition';
import './WorldScenes.css';

import { flightTitles, nearby, titles, type Shortcut } from './worldShortcuts';
export function WorldScenes({
  world,
  dialog, choice,
  facts,
  news,
  open,
  observer, locate, site, tap, clearSite, localSky, tonight, sunsets,
  restoreLaunch,returnToObserver,
  terrain,
  clouds,
  earthView,
  phases,
  terra,
  curiosity, perseverance,
  dragonfly,
  ringVisit,breakup,hexagon,galeSunset,odyssey,apollo,
  survey,
  pale, encounter, seasons, descent, dawn, polar, dive, plumes, interior, jupiterMap,
  compare,
  companion,
}: {
  choice: RefObject<GalleryChoice | null>;
  dialog: RefObject<HTMLDialogElement | null>;
  facts: () => void;
  news: (topic: string) => void;
  world: { id: string; name: string };
  open: (id: Expedition | 'orbit') => void;
  observer: ObserverLocation;
  locate: (site: ObserverLocation) => void;
  site: ObserverLocation | null;
  tap: {x: number; y: number; locate?: boolean} | null;
  clearSite: () => void;
  localSky: () => void;
  sunsets: () => void;
  tonight: () => string | undefined;
  restoreLaunch?:()=>void;
  returnToObserver?: () => void;
  terrain: () => void;
  clouds: () => void;
  earthView: (side: 'day' | 'night') => void;
  phases: () => void;
  terra: () => void;
  curiosity: () => void;
  perseverance: () => void;
  dragonfly: () => void;
  ringVisit: () => void;
  breakup:()=>void;
  hexagon:()=>void;
  galeSunset:()=>void;
  apollo?:()=>void;
  odyssey:()=>void;
  survey: () => void;
  pale?:()=>void;
  encounter?:()=>void;
  seasons?:()=>void;
  descent?:()=>void;
  dawn?:()=>void;
  polar?:()=>void;
  dive?:()=>void;
  plumes?:()=>void;
  interior?: () => void;
  jupiterMap?: () => void;
  compare?: () => void;
  companion?: () => void;
}) {
  const [skyNotice, setSkyNotice] = useState('');
  const request = useRef(0);
  const [finding, setFinding] = useState(false);
  function findMe() {
    const panel = dialog.current;
    const id = ++request.current;
    const active = () => id === request.current && panel?.open && panel === dialog.current;
    const failed = () => {
      if (!active()) return;
      setFinding(false);
      setSkyNotice('Location unavailable. Tap a spot on Earth instead.');
    };
    if (!navigator.geolocation) return failed();
    setFinding(true);
    setSkyNotice('');
    navigator.geolocation.getCurrentPosition(({coords}) => {
      if (!active()) return;
      setFinding(false);
      // Keep only the same precision the visitor sees. This temporary
      // pin uses the globe trip, never the saved observer preference.
      locate({
        latitude: Number(coords.latitude.toFixed(1)),
        longitude: Number(coords.longitude.toFixed(1)),
        elevation: 0,
      });
    }, failed, {timeout: 10000, maximumAge: 60000});
  }
  const preview = useScenePreview(dialog, choice);
  const choices = nearby[world.id] ?? [];
  const flightInGallery = choices.some(id => id in flightTitles);
  const hasChoices = !!apollo || !!pale || !!encounter || !!seasons || !!descent || !!dawn || !!dive || !!plumes || choices.length > 0 || !!compare || !!returnToObserver;
  function choose(action: () => void) {
    dialog.current?.close();
    action();
  }
  function launch(id: Shortcut) {
    switch (id) {
      case 'mercury-flight':
      case 'venus-flight': return choose(terrain);
      case 'uranus-flight':
      case 'neptune-flight': return choose(clouds);
      case 'earth-night': return choose(() => earthView('night'));
      case 'earth-day': return choose(() => earthView('day'));
      case 'survey': return choose(survey);
      case 'terra': return choose(terra);
      case 'perseverance': return choose(perseverance);
      case 'curiosity': return choose(curiosity);
      case 'phases': return choose(phases);
      default: return choose(() => open(id));
    }
  }
  const skyButton = (
    <button type="button" autoFocus={tap?.locate} className="world-scenes__sky" aria-label={site ? 'Sky here' : 'Local sky'} onClick={() => choose(localSky)}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
        <path d="m12 2 2 6 6 2-6 2-2 6-2-6-6-2 6-2zM2 21q10-4 20 0" />
      </svg>
      <span>{site ? 'Sky here' : 'Local sky'}
        <small className="world-scenes__coords" aria-live="polite">
          {site ? formatObserver(site) : observer === DEFAULT_OBSERVER ? 'Greenwich' : formatObserver(observer)}
        </small>
      </span>
    </button>
  );
  const sunsetButton = site && (
    <button className="world-scenes__action" type="button" aria-label="A year of sunsets here"
      title="A year of sunsets here" onClick={() => choose(sunsets)}>
      <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
        <path d={icons.sunrise} />
      </svg>
    </button>
  );
  const tonightButton = (
    <button className="world-scenes__action" type="button" aria-label="Show tonight’s sky"
      title="Show tonight’s sky" onClick={() => setSkyNotice(tonight() ?? '')}>
      <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
        <path d="M20 15a9 9 0 0 1-11-12 9 9 0 1 0 11 12Z" />
        <path d="m16 2 1.3 3.7L21 7l-3.7 1.3L16 12l-1.3-3.7L11 7l3.7-1.3Z" />
      </svg>
      Tonight
    </button>
  );
  const closeButton = (
    <button aria-label="Close scenes" type="button" onClick={() => dialog.current?.close()}>
      ×
    </button>
  );
  return (
    <>
      <button
        type="button"
        className="app__toolbar-btn world-start"
        data-previews={choices.slice(0,3).join(' ') || undefined}
        title={choices.length ? undefined : (hasChoices ? 'Explore scenes at ' : 'Orbit ') + world.name}
        aria-label={(hasChoices ? 'Explore scenes at ' : 'Orbit ') + world.name}
        aria-haspopup={hasChoices ? 'dialog' : undefined}
        onClick={() => (hasChoices ? dialog.current?.showModal() : open('orbit'))}
      >
        <svg
          width="22"
          height="22"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth="1.6"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="9.5" />
          <path d="m16 7-2 7-6 3 2-7z" fill="#ffd28a" stroke="#ffd28a" />
        </svg>
      </button>
      <SceneShortcuts choices={choices.slice(0,3).map(id => ({id, title: titles[id]}))} launch={launch} />
      <dialog
        onClose={() => { request.current++; setFinding(false); preview.stop(); clearSite(); setSkyNotice(''); }}
        ref={dialog}
        className="world-scenes"
        data-earth={world.id === 'earth' ? '' : undefined}
        data-pin-south={tap && tap.y > window.innerHeight/2 ? '' : undefined}
        data-pin-east={tap && tap.x > window.innerWidth/2 ? '' : undefined}
        aria-label={world.name + ' scenes'}
        {...preview.navigation}
        onClick={(e) => {
          if (e.target === e.currentTarget) dialog.current?.close();
        }}
      >
        {tap?.locate ? (
          <div className="world-scenes__located">
            <header>{skyButton}{sunsetButton}{tonightButton}{closeButton}</header>
            {skyNotice && <small role="status">{skyNotice}</small>}
          </div>
        ) : (
        <div>
          <header>
            <button
              type="button"
              className="world-scenes__facts"
              aria-label={'About ' + world.name}
              onClick={() => choose(facts)}
            >
              {world.name}
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="9" />
                <path d="M12 11v6m0-11v2" />
              </svg>
            </button>
            {!flightInGallery && rockyWorld(world.id) && (
              <button type="button" className="world-scenes__sky" onClick={() => choose(terrain)}
                aria-label={world.id === 'mars' ? 'Fly through Valles Marineris on Mars' : 'Fly over ' + world.name}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M2 19 9 5l4 8 3-5 6 11zM6 11l3 2 3-2"/>
                </svg>
                {world.id === 'mars' ? 'Valles Marineris' : 'Terrain'}
              </button>
            )}
            {!flightInGallery && cloudWorld(world.id) && (
              <button type="button" className="world-scenes__sky" onClick={() => choose(clouds)}
                aria-label={'Fly through ' + world.name + '’s clouds'}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <path d="M9 17H6a4 4 0 0 1-.2-8 6 6 0 0 1 11.7-1A4.5 4.5 0 0 1 18 17h-3M8 13l4-4 4 4m-4-4v12"/>
                </svg>
                Clouds
              </button>
            )}
            {world.id === 'earth' && skyButton}
            {world.id === 'earth' && !site && (
              <button className="world-scenes__locate" type="button" onClick={findMe} disabled={finding}
                aria-label="Find my location on Earth" title="Find my location on Earth" aria-busy={finding}>
                <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                  <circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3" fill="currentColor"/>
                  <path d="M12 0v4m0 16v4M0 12h4m16 0h4"/>
                </svg>
              </button>
            )}
            <button
              type="button"
              aria-label={'NASA news about ' + world.name}
              title={'NASA news about ' + world.name}
              onClick={() => choose(() => news(world.name.replace(/^The /, '')))}
            >
              <NewsIcon />
            </button>
            {restoreLaunch&&<button type="button" className="world-scenes__return" aria-label="Restore my launch moment" title="Restore my launch moment" onClick={()=>choose(restoreLaunch)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffdc96" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2"/>
              </svg>
            </button>}
            {returnToObserver && (
              <button type="button" className="world-scenes__return" aria-label="Return to my sky" title="Return to my sky"
                onClick={() => choose(returnToObserver)}>
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#ffdc96"
                  strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M8 3 3 8l5 5M3 8h9q9 0 9 8M2 21q10-5 20 0"/>
                  <path d="m13 11 1 2 2 1-2 1-1 2-1-2-2-1 2-1z" fill="currentColor" stroke="none"/>
                </svg>
              </button>
            )}
            {closeButton}
          </header>
          {(apollo || choices.length>0 || pale || encounter || seasons || descent || dawn || dive || plumes) && (
            <div className="world-scenes__gallery">
              {apollo && <button type="button" className="world-scenes__shot" data-scene-id="apollo11" data-scene-title="Apollo 11" onClick={()=>choose(apollo)}>
                <img src="/scenes/apollo11-preview.webp" alt="" loading="lazy"/>
                <span>Apollo 11</span>
              </button>}
              {world.id==='mars' && <button type="button" className="world-scenes__shot" data-scene-id="odyssey" data-scene-title="Gale Crater from orbit" onClick={()=>choose(odyssey)}>
                <img src="/scenes/odyssey.jpg" alt="" loading="lazy"/>
                <span>Gale Crater from orbit</span>
              </button>}
              {world.id==='mars' && <button type="button" className="world-scenes__shot" data-scene-id="gale-sunset" data-scene-title="Sunset on Mars" onClick={()=>choose(galeSunset)}>
                <img src="/scenes/gale-sunset.jpg" alt=""/>
                <span>Sunset on Mars</span>
              </button>}
              {pale && <button type="button" className="world-scenes__shot" data-scene-id="pale" data-scene-title="A Pale Blue Dot" onClick={()=>choose(pale)}>
                <img src="/scenes/pale.jpg" alt=""/>
                <span>A Pale Blue Dot</span>
              </button>}
              {encounter && <button type="button" className="world-scenes__shot" data-scene-id="encounter" data-scene-title="Voyager 2 at Neptune" onClick={()=>choose(encounter)}>
                <img src="/scenes/neptune-pass.jpg" alt=""/>
                <span>Voyager 2 at Neptune</span>
              </button>}
              {seasons && <button type="button" className="world-scenes__shot" data-scene-id="seasons" data-scene-title={"A year on "+world.name} onClick={()=>choose(seasons)}>
                <img src={world.id==='earth'?'/scenes/apollo17-earth.jpg':world.id==='saturn'?'/scenes/ring-rain.jpg':'/scenes/uranus-year.jpg'} alt=""/>
                <span>A year on {world.name}</span>
              </button>}
              {descent && <button type="button" className="world-scenes__shot" data-scene-id="descent" data-scene-title="Descent to Venus" onClick={()=>choose(descent)}>
                <img src="/scenes/venus-descent.jpg" alt=""/>
                <span>Descent to Venus</span>
              </button>}
              {dawn && <button type="button" className="world-scenes__shot" data-scene-id="dawn" data-scene-title="Double sunrise" onClick={()=>choose(dawn)}>
                <img src="/scenes/mercury-dawn.jpg" alt=""/>
                <span>Double sunrise</span>
              </button>}
              {polar && <button type="button" className="world-scenes__shot" data-scene-id="prokofiev" data-scene-title="Ice on Mercury" onClick={()=>choose(polar)}>
                <img src="/scenes/prokofiev.jpg" alt=""/>
                <span>Ice on Mercury</span>
              </button>}
              {dive && <button type="button" className="world-scenes__shot" data-scene-id="ocean" data-scene-title="Under the ice" onClick={()=>choose(dive)}>
                <img src="/scenes/ocean-worlds.jpg" alt=""/>
                <span>Under the ice</span>
              </button>}
              {plumes && <button type="button" className="world-scenes__shot" data-scene-id="plumes" data-scene-title="Enceladus plumes" onClick={()=>choose(plumes)}>
                <img src="/scenes/enceladus.jpg" alt=""/>
                <span>Enceladus plumes</span>
              </button>}
              {choices.map((id) => (
                <button
                  type="button"
                  key={id}
                  data-scene-title={titles[id]}
                  data-scene-id={id}
                  {...(id === 'curiosity' || id === 'perseverance' || id === 'terra' ? {} : preview.events(id))}
                  className="world-scenes__shot"
                  onClick={() => launch(id)}
                >
                  {id==='terra'?<img src="/scenes/terra/preview.jpg" alt=""/>:<ScenePreview id={id} playing={preview.playing} />}
                  <span>{titles[id]}</span>
                </button>
              ))}
            </div>
          )}
          {skyNotice && <small role="status">{skyNotice}</small>}
          <div className="world-scenes__links">
            {sunsetButton}{world.id === 'earth' && tonightButton}
            <button
              className="world-scenes__action"
              type="button"
              aria-label="Explore orbit & sky"
              onClick={() => choose(() => open('orbit'))}
            >
              <svg
                width="25"
                height="25"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="5" />
                <ellipse cx="12" cy="12" rx="11" ry="3.5" transform="rotate(-34 12 12)" />
              </svg>
              <span>Orbit &amp; sky</span>
            </button>
            {world.id === 'saturn' && <button type="button" className="world-scenes__action"
              aria-label="Visit the ring ice" onClick={() => choose(ringVisit)}>
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true">
                <path d="M2 15Q12 5 22 6M2 19Q12 9 22 10M12 17l3-2 3 1 1 3-4 2-3-2z"/>
              </svg>Ring ice</button>}
            {world.id === 'saturn' && <button type="button" className="world-scenes__action"
              aria-label="Saturn’s hexagon" onClick={() => choose(hexagon)}>
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true">
                <path d="M2 12 7 3.5h10L22 12l-5 8.5H7zM17 11a5 5 0 1 0-5 6 3.5 3.5 0 1 0-3-5"/>
              </svg>Hexagon</button>}
            {world.id==='saturn' && <button className="world-scenes__action" type="button" aria-label="Watch a moon break apart" onClick={()=>choose(breakup)}>
              <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true">
                <path d="M12 3a9 9 0 0 0 0 18l-2-6 4-4-4-3zM16 5l4 3-3 3-2-2zM16 15l4-2 1 4-3 2z"/>
              </svg>Moon breakup</button>}
            {interior && <button className="world-scenes__action" type="button" aria-label="Inside Jupiter" onClick={()=>choose(interior)}>
              <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" fill="none" strokeWidth="1.5" aria-hidden="true"><path d={icons.interior}/></svg>
              Inside Jupiter</button>}
            {jupiterMap && (
              <button type="button" className="world-scenes__action" aria-label="Hubble map of Jupiter"
                onClick={() => choose(jupiterMap)}>
                <svg viewBox="0 0 24 24" width="22" height="22" stroke="currentColor" strokeWidth="1.6" fill="none" aria-hidden="true">
                  <path d="M2 5h20v14H2zM2 10q5-2 10 0t10 0M2 14h3m6 0h11" />
                  <ellipse cx="8" cy="14" rx="3" ry="2" />
                </svg>
                Hubble map
              </button>
            )}
            {(world.id === 'titan' || world.id === 'saturn') && (
              <button
                type="button"
                className="world-scenes__action"
                aria-label="Dragonfly landing map"
                onClick={() => choose(dragonfly)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  fill="none"
                  aria-hidden="true"
                >
                  <path d="m3 6 6-3 6 3 6-3v15l-6 3-6-3-6 3zM9 3v15m6-12v15" />
                </svg>
                Dragonfly map
              </button>
            )}
            {companion && (
              <button
                type="button"
                className="world-scenes__action"
                aria-label="Earth’s companion"
                onClick={() => choose(companion)}
              >
                <svg
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  fill="none"
                  aria-hidden="true"
                >
                  <circle cx="10" cy="13" r="7" />
                  <circle cx="19" cy="5" r="2.5" />
                </svg>
                Companion
              </button>
            )}
            {compare && (
              <button
                className="world-scenes__action"
                type="button"
                aria-label="Compare sunlight"
                onClick={() => choose(compare)}
              >
                <svg
                  width="25"
                  height="25"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.4"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="5" />
                  <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
                </svg>
                Sunlight
              </button>
            )}
          </div>
        </div>
        )}
      </dialog>
    </>
  );
}
