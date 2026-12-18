import { useRef, useState } from 'react';
import { clipperImage, clipperReport } from './clipper';
import { goldReport, goldVisible, goldInfrared, goldCredit } from './escapade';
import './ClipperEarth.css';

export function ClipperEarth({
  failed,
  onFailure,
  gold,
  split,
  compare,
  back,
  hangUp,
}: {
  failed?: boolean;
  onFailure: () => void;
  gold: boolean;
  split: number;
  compare: (value: number) => void;
  back: () => void;
  hangUp?: () => void;
}) {
  const [preview, setPreview] = useState<number>();
  const dragging = useRef(false);
  const amount = preview ?? split;
  const report = gold ? goldReport : clipperReport;
  const left = gold ? 'Infrared' : 'Two bands';
  const right = gold ? 'Visible' : 'Longer wavelength';
  return (
    <div className="clipper" data-gold={gold || undefined}>
      <header>
        <button type="button" aria-label="Back to story" onClick={back}>
          ←
        </button>
        <strong>{gold ? 'ESCAPADE · Earth' : 'Europa Clipper · Earth'}</strong>
        <button type="button" aria-label={gold ? 'About the VISIONS images' : 'About the infrared scan'} popoverTarget="clipper-note">
          ⓘ
        </button>
        <aside id="clipper-note" popover="auto">
          {gold ? <>
            <strong>What’s hiding in the dark?</strong>
            <p>Slide right to see heat escaping from Earth, even at night. Cool cloud tops stand out against warmer land and ocean.</p>
            <p>Slide left to see reflected sunlight. Look for a bright glint on the ocean.</p>
            <small>{goldCredit} · Cropped and approximately aligned to compare the disks.</small>
          </> : <>
          <strong>Where did the land go?</strong>
          <p>
            Both views show heat from Earth during the same spacecraft scan. In the two-band view, look just
            left of center for South America.
          </p>
          <p>
            At the longer wavelength, the atmosphere blocks heat from the surface. The colors show
            temperature, with warmer regions in red and cooler ones in blue.
          </p>
          <small>NASA/JPL-Caltech/ASU · PIA26821 · Approximate visual alignment</small>
          </>}
        </aside>
        {hangUp && (
          <button
            type="button"
            className="news-reader__hangup"
            aria-label="End conversation"
            onClick={hangUp}
          >
            ■
          </button>
        )}
      </header>
      {failed ? (
        <p>
          Image unavailable.{' '}
          <a href={report.link} target="_blank" rel="noreferrer">
            Open NASA ↗
          </a>
        </p>
      ) : (
        <div className="clipper__disk" data-full={amount === 100 || amount === 0 ? '' : undefined}>
          <img src={gold ? goldVisible : clipperImage} alt="" onError={onFailure} />
          <div style={{ clipPath: 'inset(0 ' + (100 - amount) + '% 0 0)' }}>
            <img src={gold ? goldInfrared : clipperImage} alt="" onError={onFailure} />
          </div>
          <i aria-hidden="true" style={{ left: amount + '%' }} />
          <input
            type="range"
            min={0}
            max={100}
            value={amount}
            aria-label={gold ? 'Compare visible and infrared views of Earth' : 'Compare infrared views of Earth'}
            aria-valuetext={amount + '% ' + left.toLowerCase() + ', ' + (100 - amount) + '% ' + right.toLowerCase()}
            aria-description={gold ? 'Drag right to see the night side in thermal infrared, left for reflected sunlight.' : "Drag to compare a two-band infrared image with a longer wavelength view. Red marks warmer regions and blue marks cooler ones in the longer wavelength view."}
            onPointerDown={(e) => {
              dragging.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onChange={(e) => {
              const value = e.currentTarget.valueAsNumber;
              if (dragging.current) setPreview(value);
              else compare(value);
            }}
            onLostPointerCapture={(e) => {
              if (!dragging.current) return;
              dragging.current = false;
              compare(e.currentTarget.valueAsNumber);
              setPreview(undefined);
            }}
          />
        </div>
      )}
      {!failed && (
        <footer>
          <div>
            <button type="button" aria-pressed={amount === 100} onClick={() => compare(100)}>
              {left}
            </button>
            <button type="button" aria-label="Compare both views" onClick={() => compare(50)}>
              ↔
            </button>
            <button type="button" aria-pressed={amount === 0} onClick={() => compare(0)}>
              {right}
            </button>
          </div>
          <a href={report.link} target="_blank" rel="noreferrer">
            {gold ? 'VISIONS · 9 Nov 2026 · NASA ↗' : 'E-THEMIS · 3 Dec 2026 · NASA/JPL-Caltech/ASU ↗'}
          </a>
        </footer>
      )}
    </div>
  );
}
