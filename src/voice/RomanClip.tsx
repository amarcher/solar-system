import { useEffect, useImperativeHandle, useRef, useState, type RefObject } from 'react';
import { icons } from '../features/pilot/icons';
import { betaReport, type ClipStatus, type CoronagraphAction } from './coronagraph';

export type ClipControl = { run: (action: CoronagraphAction) => void };
const end = 239;
export function Coronagraph({control, back, report, talk, hangUp}: {
  control: RefObject<ClipControl | null>;
  back: () => void;
  report: (status: ClipStatus) => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const [frame, setFrame] = useState(0);
  const [status, update] = useState<ClipStatus>('loading');
  useEffect(() => { report(status); }, [report,status]);
  const mark = (v: HTMLVideoElement) => {
    const n = Math.min(end, Math.floor(v.currentTime*30+.0001));
    setFrame(n);
    if (v.paused && !v.error) update(n===0?'first':n===end?'last':'paused');
  };
  function seek(n: number) {
    const v=video.current!;
    v.pause();
    v.currentTime=(n+.5)/30;
    setFrame(n);
  }
  function run(action: CoronagraphAction) {
    const v=video.current!;
    if (action==='first' || action==='last') return seek(action==='first'?0:end);
    if (action==='pause') return v.pause();
    if (action==='replay' || v.currentTime >= end/30) v.currentTime=0;
    void v.play().catch(()=>{ if (!v.error && v.paused) mark(v); });
  }
  useImperativeHandle(control,()=>({run}));
  const playing=status==='playing';
  const button=(label:string,icon:keyof typeof icons,press:()=>void)=>(
    <button type="button" aria-label={label} title={label} onClick={press}>
      <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7" fill="none" aria-hidden="true"><path d={icons[icon]} /></svg>
    </button>
  );
  return <section className="roman-clip">
    <header>
      {button('Back to story','back',back)}
      <strong>Beta Carinae · Roman</strong>
      {(talk || hangUp) && button(hangUp?'End conversation':'Talk to Stella','voice',(hangUp ?? talk)!)}
    </header>
    <video ref={video} src="/scenes/beta-carinae.mp4" muted playsInline
      autoPlay={!matchMedia('(prefers-reduced-motion: reduce)').matches}
      aria-label="Roman’s coronagraph gradually suppresses the glare of Beta Carinae"
      onLoadedData={e=>mark(e.currentTarget)} onPlaying={()=>update('playing')}
      onTimeUpdate={e=>mark(e.currentTarget)} onSeeked={e=>mark(e.currentTarget)}
      onPause={e=>mark(e.currentTarget)} onEnded={()=>update('last')} onError={()=>update('failed')}
      onClick={()=>run(playing?'pause':'play')} />
    {status==='failed' ? <p role="alert">Sequence unavailable</p> :
      <div className="roman-clip__timeline">
        {button(playing?'Pause sequence':status==='last'?'Replay sequence':'Play sequence',playing?'pause':status==='last'?'replay':'play',()=>run(playing?'pause':'play'))}
        <input type="range" min={0} max={end} value={frame} aria-label="Sequence frame" aria-valuetext={`Frame ${frame+1} of 240`}
          onPointerDown={()=>run('pause')} onChange={e=>seek(e.currentTarget.valueAsNumber)} />
      </div>}
    <a href={betaReport.link} target="_blank" rel="noreferrer">
      NASA, JPL, Caltech/IPAC, STScI ↗<br/>
      Processing by Garreth Ruane, Joon Seo and Robert Hurt
    </a>
  </section>;
}
