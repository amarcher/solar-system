import { MeetingPanel } from './MeetingPanel';
import { pairNames } from '../../astronomy/jovianMeetings';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { ModeToggle } from './ModeToggle';
import { ObserverPicker } from './ObserverPicker';
import { SkyFinder, type SkyFinderProps } from './SkyFinder';
import { TimeControls } from './TimeControls';
import { useDockHint, ShortcutHint } from './useDockHint';
import './OverviewDock.css';

type Panel = 'finder' | 'site' | 'clock' | 'mode' | 'more';
interface Props {
  meetings?: ReturnType<typeof import('../../hooks/useJovianMeeting').useJovianMeeting>;
  sky?: { idle: boolean; tracking: boolean; compass: ReactNode; finder: SkyFinderProps };
  world?: string;
  onFacts: () => void;
  onBack: () => void;
  scenes: ReactNode;
  stella: ReactNode;
  more: boolean;
  setMore: (open: boolean) => void;
  cinema: boolean;
  setCinema: (on: boolean) => void;
}

export function OverviewDock({
  sky,
  meetings,
  world,
  onFacts,
  onBack,
  scenes,
  stella,
  more,
  setMore,
  cinema,
  setCinema,
}: Props) {
  const { mode } = useAstronomy();
  const [panel, setPanel] = useState<Exclude<Panel, 'more'> | null>(null);
  const chart = meetings?.chart;
  const [graphRequest, setGraphRequest] = useState(0);
  useEffect(()=>{
    if (!chart || cinema) return;
    chart.current = show => {
      if (show) {
        setMore(false);
        setGraphRequest(n=>n+1);
        setPanel('clock');
      } else setPanel(current=>current==='clock'?null:current);
    };
    return ()=>{chart.current=null;};
  },[chart, cinema, setMore]);
  const [idle, setIdle] = useState(false);
  const dock = useRef<HTMLDivElement>(null);
  const {events, hint, selected, hide} = useDockHint();
  const active = more ? 'more' : panel;
  const skyMode = !!sky;
  const lift = sky?.finder.lift;
  function closeFinder() {
    const trigger = dock.current?.querySelector<HTMLButtonElement>('[aria-expanded="true"]');
    if (document.activeElement?.matches(':focus-visible')) trigger?.focus();
    setPanel(null);
  }
  const toggle = (id: Panel) => {
    setMore(id === 'more' && !more);
    setPanel(id === 'more' || active === id ? null : id);
  };

  useEffect(() => {
    const root = dock.current!;
    let timer: number;
    let tap: PointerEvent | null = null;
    // Leave keyboard focus visible, even when a visitor spends time reading.
    const rest = () => {
      if (
        root.querySelector('.overview__hint') ||
        document.querySelector('dialog[open], .moon-texture-info details[open], .app :focus-visible') ||
        (matchMedia('(hover:hover)').matches && root.matches(':hover'))
      ) {
        timer = window.setTimeout(rest, 1000);
        return;
      }
      setIdle(true);
    };
    const wake = () => {
      window.clearTimeout(timer);
      setIdle(false);
      if (!skyMode && !active) timer = window.setTimeout(rest, 3600);
    };
    const close = () => {
      if (active) root.querySelector<HTMLButtonElement>('[aria-expanded="true"]')?.focus();
      setPanel(null);
      setMore(false);
    };
    const down = (e: PointerEvent) => {
      tap =
        e.isPrimary &&
        e.button === 0 &&
        e.target instanceof Element &&
        e.target.closest('[data-solar-canvas]')
          ? e
          : null;
      if (!tap && !cinema) wake();
      if (active && e.target instanceof Element && !e.target.closest('.app__toolbar,dialog')) close();
    };
    const move = (e: PointerEvent) => {
      if (tap && Math.hypot(e.clientX - tap.clientX, e.clientY - tap.clientY) > 7) tap = null;
      if (!cinema && !e.buttons && e.pointerType === 'mouse') wake();
    };
    const up = (e: PointerEvent) => {
      if (tap?.pointerId === e.pointerId) {
        if (cinema) setCinema(false);
        wake();
      } else if (!cinema && e.target instanceof Element && e.target.closest('.overview__strip')) {
        // Give visitors the normal tap window after a long inspection.
        wake();
      }
      tap = null;
    };
    const key = (e: KeyboardEvent) => {
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (e.key === 'Escape' && document.querySelector('.moon-texture-info details[open]')) {
        document.querySelector('.moon-texture-info details[open]')?.removeAttribute('open');
        return;
      }
      if (e.key === 'Tab' || e.key === 'Escape') {
        if (cinema) setCinema(false);
        wake();
        if (e.key === 'Escape') {
          if (active || cinema) close();
          else if(lift)lift.move('down');
          else if (world) onBack();
        }
      }
    };
    const listeners = new AbortController();
    const options = { signal: listeners.signal, capture: true };
    window.addEventListener('pointerdown', down, options);
    window.addEventListener('pointermove', move, options);
    window.addEventListener('pointerup', up, options);
    window.addEventListener(
      'pointercancel',
      () => {
        tap = null;
      },
      options,
    );
    window.addEventListener('keydown', key, { signal: listeners.signal });
    if (!skyMode && !active && !cinema) timer = window.setTimeout(rest, 3600);
    return () => {
      listeners.abort();
      window.clearTimeout(timer);
    };
  }, [active, cinema, setCinema, setMore, world, onBack, skyMode, lift]);

  function button(id: Panel, label: string, icon: ReactNode) {
    return (
      <button
        type="button"
        className="app__toolbar-btn"
        title={label}
        aria-label={label}
        aria-expanded={active === id}
        onClick={() => toggle(id)}
      >
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          aria-hidden="true"
        >
          {icon}
        </svg>
      </button>
    );
  }

  return (
    <div ref={dock} className="overview" data-sky={skyMode || undefined} data-idle={cinema || ((sky?.idle ?? idle) && !active) || undefined}>
      {world && (
        <div className="overview__world">
          <button type="button" aria-label="Go back" title="Go back" onClick={onBack}>
            <svg
              viewBox="0 0 24 24"
              width="20"
              height="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              aria-hidden="true"
            >
              <path d="m15 5-7 7 7 7" />
            </svg>
          </button>
          <button
            type="button"
            aria-label={'About ' + world}
            aria-haspopup="dialog"
            onClick={() => {
              setPanel(null);
              onFacts();
            }}
          >
            {world}
            <svg
              viewBox="0 0 24 24"
              width="17"
              height="17"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.7"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="9" />
              <path d="M12 11v6m0-11v2" />
            </svg>
          </button>
        </div>
      )}
      <div
        className="overview__strip"
        {...events}
        onClick={(e) => {
          if (e.target instanceof Element && e.target.closest('[data-shortcut]')) hide();
          if (
            e.target instanceof Element &&
            e.target.closest('[aria-haspopup="dialog"],[data-stella-entry]')
          ) {
            setPanel(null);
            setMore(false);
          }
        }}
      >
        {hint && !hint.dataset.previews && !active && !cinema && (
          <span className="overview__hint" aria-hidden="true">{hint.getAttribute('aria-label')}</span>
        )}
        <ShortcutHint.Provider value={hint?.dataset.previews && !active && !cinema
          ? {label: hint.getAttribute('aria-label') ?? '', selected} : null}>
          {scenes}
        </ShortcutHint.Provider>
        {sky && <>
          {!sky.finder.lift && button('finder', 'Find in sky', <>
            <circle cx="10" cy="10" r="7.5" />
            <path d="M15.5 15.5 22 22M10 5.5 11.2 9 14.5 10 11.2 11 10 14.5 8.8 11 5.5 10 8.8 9Z" />
          </>)}
          {!cinema && <SkyFinder {...sky.finder} open={active === 'finder'} close={closeFinder} showLaunch={!active && !sky.idle} />}
          {!sky.finder.lift && <ObserverPicker expanded={active === 'site'} toggle={() => toggle('site')} tracking={sky.tracking}>
            {sky.compass}
          </ObserverPicker>}
        </>}
        {(mode === 'orrery' || skyMode) &&
          button(
            'clock',
            'Time controls',
            <>
              <circle cx="12" cy="12" r="9" />
              <path d="M12 6v6l4 2" />
            </>,
          )}
        {panel === 'clock' && <MeetingPanel key={graphRequest} meetings={meetings} close={closeFinder}>
        <TimeControls precise={skyMode || !!meetings} skySpeed={skyMode}>
          {meetings && <>
            <div className="meeting-choices" role="group" aria-label="Next moon alignment">
              {(['inner','outer'] as const).map(pair => (
                <button type="button" key={pair} disabled={!meetings.ready}
                  aria-current={meetings.pair === pair ? 'true' : undefined}
                  title={'Next alignment of '+pairNames[pair]}
                  aria-label={'Next alignment of '+pairNames[pair]}
                  onClick={()=>meetings.watch(pair, closeFinder)}>
                  <svg width="27" height="16" viewBox="0 0 27 16" aria-hidden>
                    <path d="M3 8h21" stroke="currentColor"/>
                    <circle cx="4" cy="8" r="4" fill="#ffc672"/>
                    <circle cx="21" cy="8" r="5" fill="#94ecff"/>
                  </svg>
                  {pairNames[pair].replace(' and ', ' · ')}
                </button>
              ))}
              <button type="button" disabled={!meetings.ready} aria-label="Play Jupiter’s double eclipse"
                title="Play Jupiter’s double eclipse" onClick={meetings.showDouble} style={{flex:'0 0 44px'}}>
                <svg width="34" height="28" viewBox="0 0 34 28" fill="none" aria-hidden>
                  <path d="M0 6h34v16H0z" fill="#88afff" opacity=".18"/>
                  <circle cx="10" cy="14" r="5" stroke="#ffc672" strokeWidth="2"/>
                  <circle cx="24" cy="14" r="6" stroke="#94ecff" strokeWidth="2"/>
                </svg>
              </button>
            </div>
            {meetings.notice && <span role="status">{meetings.notice}</span>}
            {meetings.pair && <button className="time-controls__now-btn" type="button" onClick={()=>{meetings.restore();closeFinder();}}>Restore time</button>}
          </>}
        </TimeControls></MeetingPanel>}
        {!sky?.finder.lift && button(
          'mode',
          'Change view',
          <>
            <circle cx="12" cy="12" r="6.8" />
            <ellipse cx="12" cy="12" rx="11.5" ry="3.4" transform="rotate(-32 12 12)" />
          </>,
        )}
        {panel === 'mode' && <ModeToggle onSelect={() => setPanel(null)} />}
        {stella}
        {!sky?.finder.lift && button(
          'more',
          'More controls',
          [5, 12, 19].map((x) => <circle key={x} cx={x} cy="12" r="1.6" fill="currentColor" stroke="none" />),
        )}
      </div>
    </div>
  );
}
