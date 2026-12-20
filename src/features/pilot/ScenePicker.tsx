import { SceneShortcuts } from '../../components/ui/SceneShortcuts';
import { JournalButton } from '../journal/access';
import { NewsIcon } from './NewsIcon';
import { ScenePreview } from './ScenePreview';
import { useScenePreview, type GalleryChoice } from './useScenePreview';
import { chapterPath } from '../../journey/chapterLink';
import { routes, type RouteId } from '../../journey/routes';
import { useImperativeHandle, type Ref, type RefObject, useState } from 'react';
import { mosaicFor } from '../atlas/mosaics';
import type { Expedition } from './expedition';
import './ScenePicker.css';

const featured = [
  ['earth-night', 'Earth', 'City lights'],
  ['kraken', 'Titan', 'Fly over Kraken Mare'],
  ['io-plains', 'Io', 'Volcanic plains'],
  ['titan', 'Titan', 'Land beside Dragonfly'],
  ['tide-lineup', 'Jupiter', 'Compare tides'],
] as const;

const scenes = [
  ...featured,
  ['ring-ice', 'Saturn', 'Fly into the rings'],
  ['inside-io', 'Io', 'Look inside Io'],
  ['resonance', 'Jupiter', 'Moons in resonance'],
  ['io-heat', 'Juno', 'Io’s volcanoes'],
  ['phases', 'Earth', 'Moon phases'],
  ['eclipse', 'Moon · Tycho', 'Eclipse from the Moon'],
  ['io-transit', 'Europa', 'Io crosses Jupiter'],
  ['europa-eclipse', 'Europa', 'Io eclipses the Sun'],
  ['europa', 'Europa', 'Jupiter over the ice'],
  ['ganymede-grooves', 'Ganymede', 'Grooved ice'],
  ['callisto-basin', 'Callisto', 'Impact basin'],
  ['voyager','Voyager 1','One light-day'],
  ['bennu', 'OSIRIS-REx', 'Explore Bennu'],
  ['galactic-center', 'Roman', 'Galactic center'],
  ['orion', 'Hubble', 'Orion Nebula'],
] as const;

export function ScenePicker({
  dialog: ref, choice, show,
  start, rings, cutaway, earthNight,
  voyager,
  bennu,
  image,
  phases,
  phaseLink,
  news,
  tour, journey, resuming, pale,
}: {
  dialog: RefObject<HTMLDialogElement | null>;
  choice: Ref<GalleryChoice>;
  show: Ref<() => string>;
  voyager:()=>void;
  bennu: () => void;
  image: (id: 'galactic-center' | 'orion') => void;
  news: () => void;
  tour?: () => void;
  pale:()=>void;
  journey?:(id:RouteId)=>void;
  resuming?:RouteId;
  rings: () => void;
  cutaway: () => void;
  start: (id: Expedition) => void;
  earthNight: () => void;
  phases: () => void;
  phaseLink: () => string;
}) {
  const [moonUrl, setMoonUrl] = useState<string>();
  const preview = useScenePreview(ref, choice);
  function launch(id: Expedition | 'earth-night') {
    if (id === 'earth-night') earthNight();
    else start(id);
  }
  function open() {
    setMoonUrl(phaseLink());
    ref.current?.showModal();
    return 'Opened Explore scenes. In reading order: ' + scenes.map(([, world, title]) => world + ' · ' + title).join(', ') +
      '. Offer just two choices. They can say “preview the second one” or “open scene two”. Wait for a choice.';
  }
  useImperativeHandle(show, () => open);
  return (
    <>
      <button
        className="app__toolbar-btn"
        type="button"
        aria-haspopup="dialog"
        aria-label="Explore scenes"
        data-previews={featured.map(([id]) => id).join(' ')}
        onClick={open}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <path d="M17 6.5 14 14 7 17.5 10 10Z" stroke="#ffd18a" fill="#ffd18a" />
          <circle cx="12" cy="12" r="1.35" fill="#151922" stroke="none" />
        </svg>
      </button>
      <SceneShortcuts choices={featured.map(([id,,title]) => ({id, title}))} launch={launch} />
      <dialog
        onClose={preview.stop}
        ref={ref}
        aria-label="Explore scenes"
        className="scene-picker"
        {...preview.navigation}
        onClick={(event) => {
          if (event.target === event.currentTarget) ref.current?.close();
        }}
      >
        <div className="scene-picker__body">
          <header>
            <span>Explore scenes</span>
            <button
              className="scene-picker__news"
              type="button"
              aria-label="NASA news"
              title="NASA news"
              onClick={() => {
                ref.current?.close();
                news();
              }}
            >
              <NewsIcon />
            </button>
            <JournalButton />
            {tour && (
              <button
                type="button"
                aria-label="Tour with Stella"
                title="Tour with Stella"
                onClick={() => {
                  ref.current?.close();
                  tour();
                }}
              >
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  aria-hidden="true"
                >
                  <circle cx="12" cy="12" r="10" />
                  <path d="M10 8v8l6-4Z" fill="currentColor" strokeLinejoin="round" />
                </svg>
              </button>
            )}
            <button type="button" aria-label="Close scenes" onClick={() => ref.current?.close()}>
              <svg
                aria-hidden="true"
                width="20"
                height="20"
                viewBox="0 0 20 20"
                stroke="currentColor"
                strokeWidth="1.6"
              >
                <path d="m4 4 12 12M16 4 4 16" />
              </svg>
            </button>
          </header>
          {moonUrl && journey && (Object.keys(routes) as RouteId[]).map(id=>{
            const {title,chapters}=routes[id];
            return <a key={id} className="scene-picker__journey" data-route={id} data-resume={resuming===id||undefined}
              href={id==='impossible-worlds'||id==='human-footprint'||id==='long-way-home'?chapterPath({id,index:0}):id==='standing-in-shadow'?'/?scene=eclipse&journey=standing-in-shadow':id==='ocean-worlds'?'/planets/saturn/moons/enceladus?plumes=1&journey=ocean-worlds':id==='life-of-rings'?'/planets/saturn?journey=life-of-rings':'/?scene='+chapters[0].scene+'&journey='+id}
              aria-label={title+' journey'}
              onClick={event=>{
                if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
                event.preventDefault();
                ref.current?.close();
                journey(id);
              }}>
              <span><small>{resuming===id?'Resume journey':chapters.length+' stops'}</small>{title}</span>
            </a>;
          })}
          {moonUrl && journey && (
            <a className="scene-picker__journey" data-route="pale"
              href="/planets/earth?pale=1" aria-label="A Pale Blue Dot journey"
              onClick={event=>{
                if(event.metaKey||event.ctrlKey||event.shiftKey||event.altKey||event.button!==0)return;
                event.preventDefault();
                ref.current?.close();
                pale();
              }}>
              <span><small>9 stops</small>A Pale Blue Dot</span>
            </a>
          )}
          {moonUrl &&
            scenes.map(([id, world, title]) => (
              <a
                href={
                  id==='earth-night'?'/planets/earth?shot=night':
                  id==='ring-ice'?'/planets/saturn?rings=1':
                  id==='inside-io'?'/?scene=io-flex&section=io':
                  id==='voyager'?'/?observation=voyager':id === 'bennu'
                    ? '/?observation=bennu'
                    : id === 'phases'
                      ? moonUrl
                      : id === 'galactic-center'
                        ? '/?atlas=galactic-center&image=roman'
                        : id === 'orion'
                          ? '/?atlas=orion&image=hubble'
                          : '/?scene=' + id
                }
                title={mosaicFor(id)?.credit}
                className="scene-picker__shot"
                data-scene-title={title}
                data-scene-id={id}
                key={id}
                {...preview.events(id)}
                onClick={(event) => {
                  // Keep native copy-link, open-in-tab and touch callout gestures.
                  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
                    return;
                  event.preventDefault();
                  ref.current?.close();
                  if (id==='ring-ice') rings();
                  else if (id==='inside-io') cutaway();
                  else if (id === 'phases') phases();
                  else if (id === 'galactic-center' || id === 'orion') image(id);
                  else if(id==='voyager')voyager();
                  else if (id === 'bennu') bennu();
                  else launch(id);
                }}
              >
                <ScenePreview id={id} playing={preview.playing} />
                <span>
                  <small>{world}</small>
                  {title}
                </span>
              </a>
            ))}
        </div>
      </dialog>
    </>
  );
}
