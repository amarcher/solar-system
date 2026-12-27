import { CopyView } from '../../features/pilot/CopyView';
import { DEFAULT_OBSERVER } from '../../astronomy/types';
import { formatObserver } from '../../astronomy/earthSite';
import { pairLabel } from '../../astronomy/moonPair';
import { nextBelt } from '../../astronomy/twilight';
import type { SkyLift, LiftAction } from '../../sceneLayout/skyLift';
import { icons } from '../../features/pilot/icons';
import { SkyAlbum } from './SkyAlbum';
import type { Album } from '../../hooks/useSkyMoments';
import { useMemo, useState } from 'react';
import type { useSkyShadow } from '../../hooks/useSkyShadow';
import type { Planet } from '../../types/celestialBody';
import { useAstronomy } from '../../astronomy/useAstronomy';
import * as AstronomyService from '../../astronomy/AstronomyService';
import { satellites, isSatellite, skyDirection } from '../../astronomy/telescope';
import { compassPoint, skyBodyColor, sortForFinder, type SkyBody } from '../../astronomy/skyFinder';
import { calendar, meteorButton, meteorStamp, noMeteors, type MeteorNight } from '../../astronomy/meteors';
import './SkyFinder.css';

export interface SkyFinderProps {
  meteor?: MeteorNight;
  meteors: (request: 'either' | 'stop') => string | undefined;
  lift?:SkyLift;
  liftAction:(action:LiftAction)=>void;
  album: Album;
  shadow: ReturnType<typeof useSkyShadow>;
  planets: Planet[];
  selected: string | null;
  onDusk: (date: Date, opposite?: boolean) => void;
  onLaunch: (id: string) => void;
  onLab?: () => void;
  /** Turn the sky view toward this body. */
  onFind: (body: SkyBody) => void;
}

function describeHeight(altitude: number): string {
  if (altitude < 15) return 'low';
  if (altitude > 60) return 'high';
  return '';
}

/**
 * "What's up right now" — one chip per body above the horizon. Tapping a
 * chip turns the view to it, so finding a planet never depends on dragging
 * around a sky full of stars until a dot turns up.
 */
export function SkyFinder({
  meteor, meteors, lift, liftAction,
  album,
  shadow,
  planets,
  onLab,
  onFind,
  selected,
  onLaunch,
  onDusk,
  open,
  close,
  showLaunch,
}: SkyFinderProps & { open: boolean; close: () => void; showLaunch: boolean }) {
  const [notice, setNotice] = useState('');
  const { displayTime, observer, engineReady, rate } = useAstronomy();

  const { up, down } = useMemo(() => {
    const bodies: SkyBody[] = [];
    if (engineReady && (open || selected)) {
      const jovian = selected && (selected === 'jupiter' || isSatellite(selected));
      const candidates = [
        ...(jovian ? satellites.map((id) => ({ id, name: id[0].toUpperCase() + id.slice(1) })) : []),
        { id: 'sun', name: 'Sun' },
        { id: 'moon', name: 'Moon' },
        ...planets
          .filter((planet) => planet.id !== 'earth')
          .map((planet) => ({ id: planet.id, name: planet.name })),
      ];
      for (const { id, name } of candidates) {
        if (!open && id !== selected) continue;
        try {
          const position = skyDirection(id, displayTime, observer);
          if (!position.hidden) bodies.push({ id, name, ...position });
        } catch {
          /* skip a body the engine cannot place */
        }
      }
    }
    const sorted = sortForFinder(bodies);
    return {
      up: sorted.filter((body) => body.altitude > 0),
      down: sorted.filter((body): body is SkyBody & { id: AstronomyService.RiseBody } =>
        body.altitude <= 0 && AstronomyService.isRiseBody(body.id)),
    };
  }, [displayTime, observer, engineReady, planets, open, selected]);

  // Search only while the finder is open. Reuse the same predictions
  // until the minute changes, even when the clock is running.
  const minute = Math.floor(+displayTime / 60000);
  const rises = useMemo(() => {
    const events = new Map<string, Date>();
    if (open && engineReady) {
      for (const id of AstronomyService.risingBodies) {
        const rise = AstronomyService.nextRise(id, new Date(minute * 60000), observer);
        if (rise) events.set(id, rise);
      }
    }
    return events;
  }, [open, engineReady, minute, observer]);
  const target = up.find((body) => body.id === selected);
  const belt = useMemo(
    () => engineReady && open && !shadow.kind ? nextBelt(new Date(minute * 60000), observer) : undefined,
    [engineReady, open, minute, observer, shadow.kind],
  );
  const dusk = useMemo(
    () => (engineReady && open ? AstronomyService.nextDarkSky(displayTime, observer) : null),
    [engineReady, open, displayTime, observer],
  );
  if (!engineReady) return null;
  const action=(id:LiftAction,label:string,path:string)=>(
    <button className={lift?'app__toolbar-btn':'sky-finder__chip'} type="button" title={label} aria-label={label} onClick={()=>{if(open)close();liftAction(id)}}>
      <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={path}/></svg>
    </button>
  );
  if(lift)return <>
    {action('down','Return to my sky',icons.land)}
    {action(lift.marker?'hide':'mark',lift.marker?'Hide launch site':'Mark launch site','M3 12h4m10 0h4M12 3v4m0 10v4M19 12a7 7 0 1 1-14 0 7 7 0 1 1 14 0M13 12a1 1 0 1 1-2 0 1 1 0 1 1 2 0')}
    {target&&action('continue','Continue to '+target.name,icons.fly)}
  </>;
  if (!open)
    return (
      <>
        {shadow.pair && (
          <span role="status" className="sky-finder__replay">
            Moon · {shadow.pair.name}
          </span>
        )}
        {meteor && !target && (
          <span key={meteor.id} role="status" className="sky-finder__replay">
            {meteor.name} · {meteorStamp(meteor)} · Simulated streaks
          </span>
        )}
        {target && showLaunch && (
          <div className="sky-finder__launch">
          {!shadow.kind&&action('up','Rise above Earth',icons.climb)}
          {shadow.kind === 'twins' && target.id === 'jupiter' && (
            <button type="button" className="sky-finder__chip" onClick={shadow.playTwins}
              aria-label={rate ? 'Pause shadow crossing' : 'Play shadow crossing'}>
              <svg viewBox="0 0 24 24" width="18" height="18" fill={rate ? 'none' : 'currentColor'}
                stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
                <path d={rate ? icons.pause : icons.play} />
              </svg>
            </button>
          )}
          <button
            type="button"
            className="sky-finder__chip"
            onClick={() => onLaunch(target.id)}
            aria-label={'Fly to ' + target.name + ' in the Orrery'}
          >
            <svg
              viewBox="0 0 24 24"
              width="18"
              height="18"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M7 14Q10 4 21 3q-1 11-11 14zM8 12H3l5-5 4 1m0 8v5l5-5-1-4M3 21l4-4" />
              <circle cx="15" cy="9" r="2" />
            </svg>
            {target.name}
          </button>
          </div>
        )}
      </>
    );

  return (
    <nav className="sky-finder" aria-label="In the sky now">
      <SkyAlbum album={album} close={close} />
      {up.length > 0 ? (
        <ul className="sky-finder__list">
          {up.map((body) => {
            const height = describeHeight(body.altitude);
            const direction = compassPoint(body.azimuth);
            return (
              <li key={body.id}>
                <button
                  type="button"
                  className="sky-finder__chip"
                  aria-pressed={body === target}
                  onClick={() => {
                    close();
                    onFind(body);
                  }}
                  aria-label={`Find ${body.name}, ${height ? `${height} in the ` : ''}${direction}`}
                >
                  <span
                    className="sky-finder__dot"
                    style={{ background: skyBodyColor(body.id) }}
                    aria-hidden
                  />
                  <span className="sky-finder__name">{body.name}</span>
                  <span className="sky-finder__where" aria-hidden>
                    {direction} · {Math.round(body.altitude)}°
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="sky-finder__empty">Nothing is above the horizon right now.</p>
      )}
      {down.length > 0 && (
        <section className="sky-finder__rises" aria-label="Below the horizon">
          <div className="sky-finder__heading">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M2 18h20M5 18a7 7 0 0 1 14 0M12 8V2m-3 3 3-3 3 3" />
            </svg>
            Next rise · UTC
          </div>
          <ul className="sky-finder__list">
            {down.map(({id, name}) => {
              const rise = rises.get(id);
              const date = rise && new Date(+rise + 30000).toISOString();
              const day = date && date.slice(0,10) !== displayTime.toISOString().slice(0,10);
              const title = date ? date.slice(0,16).replace('T', ' ') + ' UTC' : 'No rise in the next 32 days';
              return (
                <li key={id}>
                  <button type="button" className="sky-finder__chip" disabled={!rise}
                    title={title} aria-label={id === 'moon' ? 'Watch moonrise' : 'Watch ' + name + ' rise'}
                    aria-description={title}
                    onClick={() => {
                      const result = shadow.command('rise',id);
                      setNotice(result.ok ? '' : result.message);
                      if (result.ok) close();
                    }}>
                    <span className="sky-finder__dot" style={{ background: skyBodyColor(id) }} aria-hidden />
                    {name}
                    <span className="sky-finder__where">
                      {day && <small>{date.slice(5,10)}<br /></small>}
                      {date ? date.slice(11,16) : '—'}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {(shadow.active || selected === 'moon' || (selected && (selected === 'jupiter' || isSatellite(selected)))) && (
        <div className="sky-finder__actions">
          <button
            type="button"
            className="sky-finder__chip"
            onClick={() => {
              const result = shadow.command(shadow.kind ?? (selected === 'moon' ? 'lunar' : 'shadow'), shadow.riseBody);
              setNotice(result.ok ? '' : result.message);
              if (result.ok) close();
            }}
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              aria-hidden
            >
              <circle cx="11" cy="13" r="9" />
              <circle cx="14" cy="12" r="2" fill="currentColor" />
              <circle cx="21" cy="4" r="2" />
            </svg>
            {shadow.active ? 'Replay' : selected === 'moon' ? 'Lunar eclipse' : 'Io’s shadow'}
          </button>
          {((!shadow.active && selected !== 'moon') || shadow.kind === 'twins') && (
            <button
              type="button"
              className="sky-finder__chip"
              aria-label={shadow.active ? 'Pause on both shadows' : 'Two shadows on Jupiter'}
              title={shadow.active ? 'Pause on both shadows' : 'Io and Europa’s shadows'}
              onClick={() => {
                const result = shadow.command(shadow.active ? 'holdTwins' : 'twins');
                setNotice(result.ok ? '' : result.message);
                if (result.ok) close();
              }}
            >
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
                <circle cx="12" cy="12" r="10" />
                <circle cx="8" cy="10" r="1.7" fill="currentColor" />
                <circle cx="16" cy="14" r="1.7" fill="currentColor" />
              </svg>
              {!shadow.active && 'Two shadows'}
            </button>
          )}
          {shadow.share && (
            <CopyView className="sky-finder__chip" label="Copy two-shadow link" link={() => shadow.share?.href} />
          )}
          {shadow.kind === 'lunar' && (
            <button className="sky-finder__chip" type="button" aria-label="Watch from Tycho"
              onClick={() => { close(); shadow.visitTycho(); }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <circle cx="15" cy="15" r="2.5" />
                <path d="M3 12h5l2-4 3 1 2-5" />
              </svg>
              Tycho
            </button>
          )}
          {shadow.active && (
            <button
              type="button"
              className="sky-finder__chip"
              onClick={() => {
                shadow.command('restore');
                close();
              }}
            >
              Restore time
            </button>
          )}
        </div>
      )}
      {shadow.share && (
        <div className="sky-finder__below">
          Link · {shadow.share.site === DEFAULT_OBSERVER ? 'Greenwich' : formatObserver(shadow.share.site)} ·{' '}
          <time dateTime={shadow.share.center.toISOString()}>
            {shadow.share.center.toISOString().slice(0,16).replace('T',' ')} UTC
          </time>
        </div>
      )}
      {meteor && (
        <section className="sky-finder__shower" aria-label="Meteor viewing hour">
          <div>
            <strong>{meteor.name}</strong>
            <time dateTime={meteor.date.toISOString()}>{meteorStamp(meteor)}</time>
          </div>
          <div>
            <span>Radiant · {compassPoint(meteor.azimuth)} {Math.round(meteor.altitude)}°</span>
            <span>Moon · {meteor.moon > 0 ? Math.round(meteor.phase*100) + '% lit' : 'below horizon'}</span>
          </div>
          <div>
            <span>Simulated streaks · Faster rate</span>
            <a href={calendar[meteor.date.getUTCFullYear()]} target="_blank" rel="noreferrer">IMO calendar</a>
          </div>
        </section>
      )}
      {notice && (
        <p role="status" className="sky-finder__below">
          {notice}
        </p>
      )}
      <div className="sky-finder__actions">
        {!shadow.kind && action('up','Rise above Earth',icons.climb)}
        {!shadow.kind && <button type="button" className="sky-finder__chip"
          aria-label={meteor?'Stop meteors and restore sky':meteorButton}
          title={meteor?'Restore sky':meteorButton}
          onClick={()=>{
            const result=meteors(meteor?'stop':'either');
            if(result===noMeteors)setNotice(result);
            else {setNotice('');close();}
          }}>
          <svg viewBox="0 0 24 24" width="21" height="21" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
            <path d={meteor?icons.replay:icons.meteor}/>
          </svg>
        </button>}
        {!shadow.active && !meteor && (
          <button className="sky-finder__chip" type="button" title={pairLabel} aria-label={pairLabel}
            onClick={() => {
              const result = shadow.command('pair');
              setNotice(result.ok ? '' : result.message);
              if (result.ok) close();
            }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
              <path d={icons.moonPair}/>
            </svg>
          </button>
        )}
        {belt && (
          <button className="sky-finder__chip" type="button" title="Belt of Venus opposite sunset" aria-label="Show the Belt of Venus"
            onClick={() => { close(); onDusk(belt, true); }}>
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" strokeWidth="2" aria-hidden="true">
              <path stroke="#ffa1aa" d="M2 11Q12 3 22 11"/>
              <path stroke="#9dbbf9" d="M2 14Q12 8 22 14"/>
              <path stroke="currentColor" d="M2 17H22"/>
            </svg>
          </button>
        )}
        {dusk && (
          <button
            className="sky-finder__chip"
            type="button"
            onClick={() => {
              close();
              onDusk(dusk);
            }}
            aria-label="Jump to the next dark sky"
            title="Next evening with the Sun 12° below the horizon"
          >
            <svg
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              aria-hidden="true"
            >
              <path d="M19 16A9 9 0 0 1 8 4a9 9 0 1 0 11 12ZM17 2v8m-4-4h8" />
            </svg>
            Dusk
          </button>
        )}
        {shadow.riseBody !== 'moon' && !down.some(body => body.id === 'moon') && (
          <button
            className="sky-finder__chip"
            type="button"
            aria-label="Watch moonrise"
            onClick={() => {
              const result = shadow.command('rise');
              setNotice(result.ok ? '' : result.message);
              if (result.ok) close();
            }}
          >
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
              <path d="M2 18h20M5 18a7 7 0 0 1 14 0M12 8V2m-3 3 3-3 3 3" />
            </svg>
            Moonrise
          </button>
        )}
        {onLab && (
          <button
            className="sky-finder__chip"
            onClick={() => {
              close();
              onLab();
            }}
          >
            Moon phases · {Math.round(AstronomyService.getMoonIllumination(displayTime) * 100)}% lit →
          </button>
        )}
      </div>
    </nav>
  );
}
