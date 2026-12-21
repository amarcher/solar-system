import { useState } from 'react';
import { icons } from '../pilot/icons';
import { odyssey, odysseySpots, type OdysseyFocus, type OdysseySpot } from './odyssey';
import './Odyssey.css';

const order: OdysseySpot[] = ['crater', 'rim', 'mountain', 'dunes'];

export function Odyssey({ focus, change, report, failed, rover, back, talk, hangUp }: {
  focus: OdysseyFocus;
  change: (focus: OdysseyFocus) => void;
  report: (failed: boolean) => void;
  failed?: boolean;
  rover: () => void;
  back: () => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const [notes, setNotes] = useState(false);
  const spot = focus === 'full' ? undefined : odysseySpots[focus];
  const step = (delta: number) => {
    const i = spot ? order.indexOf(focus as OdysseySpot) : delta > 0 ? -1 : 0;
    change(order[(i + delta + order.length) % order.length]);
  };
  const button = (icon: keyof typeof icons, label: string, action: () => void) =>
    <button type="button" onClick={action} title={label} aria-label={label}>
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor"
        strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d={icons[icon]} />
      </svg>
    </button>;
  const offset = (v: number) => Math.max(-200, Math.min(0, 50 - 300*v));
  return <section className="odyssey" aria-label="Mars Odyssey orbital images" onKeyDown={e => {
    if (e.key === 'ArrowLeft') step(-1);
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'Home') change('full');
  }}>
    <div className="odyssey__plate">
      {!failed && <img src={odyssey.src} draggable={false} onLoad={() => report(false)} onError={() => report(true)}
        alt="Three separate strips of Mars. Gale Crater’s rim and Mount Sharp occupy the central strip."
        style={{transform: spot ? 'translate('+offset(spot.x)+'%,calc('+offset(spot.y)+'% * var(--crop-y, 1))) scale(3)' : 'none'}} />}
      {!failed && !spot && order.map(id => {
        const {x,y,name} = odysseySpots[id];
        return <button type="button" className="odyssey__spot" key={id} style={{left:x*100+'%',top:y*100+'%'}}
          aria-label={name} title={name} onClick={() => change(id)} />;
      })}
      {spot && !failed && <button type="button" className="odyssey__reset" aria-label="Full image" onClick={()=>change('full')}>
        <span style={{left:(300*spot.x+offset(spot.x))+'%', top:spot.y*100+'%'}} />
      </button>}
    </div>
    <div className="odyssey__top">
      {button('back','Back to story',back)}
      <span aria-live="polite">{failed ? 'Image unavailable' : spot?.name ?? odyssey.label}</span>
      {hangUp ? button('close','End conversation',hangUp) : talk && button('voice','Talk to Stella',talk)}
      {button('info','Photo credits',()=>setNotes(!notes))}
    </div>
    {(notes || failed) && <aside>
      These separate views were taken before Odyssey entered safe mode on November 6, 2026.
      The middle strip runs from Gale’s rim to Mount Sharp. Curiosity’s earlier panorama
      shows the crater from beyond the edge of this image.
      <a href={odyssey.source} target="_blank" rel="noreferrer">{odyssey.credit} ↗</a>
    </aside>}
    <div className="odyssey__dock">
      {spot && button('previousPhoto','Previous detail',()=>step(-1))}
      <button type="button" className="odyssey__rover" onClick={rover} title="Curiosity in Gale Crater" aria-label="Open Curiosity panorama">
        <img src="/scenes/curiosity.webp" alt="" />
        <svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2" fill="none" aria-hidden><path d={icons.land}/></svg>
      </button>
      {spot && button('nextPhoto','Next detail',()=>step(1))}
    </div>
  </section>;
}
