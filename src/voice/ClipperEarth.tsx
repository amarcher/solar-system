import { useRef, useState } from 'react';
import { clipperImage, clipperReport } from './clipper';
import './ClipperEarth.css';

export function ClipperEarth({
  split,
  compare,
  back,
  hangUp,
}: {
  split: number;
  compare: (value: number) => void;
  back: () => void;
  hangUp?: () => void;
}) {
  const [preview, setPreview] = useState<number>();
  const [failed, setFailed] = useState(false);
  const dragging = useRef(false);
  const amount = preview ?? split;
  return (
    <div className="clipper">
      <header>
        <button type="button" aria-label="Back to story" onClick={back}>
          ←
        </button>
        <strong>Europa Clipper · Earth</strong>
        <button type="button" aria-label="About the infrared scan" popoverTarget="clipper-note">
          ⓘ
        </button>
        <aside id="clipper-note" popover="auto">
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
          <a href={clipperReport.link} target="_blank" rel="noreferrer">
            Open NASA ↗
          </a>
        </p>
      ) : (
        <div className="clipper__disk" data-full={amount === 100 || amount === 0 ? '' : undefined}>
          <img src={clipperImage} alt="" onError={() => setFailed(true)} />
          <div style={{ clipPath: 'inset(0 ' + (100 - amount) + '% 0 0)' }}>
            <img src={clipperImage} alt="" />
          </div>
          <i aria-hidden="true" style={{ left: amount + '%' }} />
          <input
            type="range"
            min={0}
            max={100}
            value={amount}
            aria-label="Compare infrared views of Earth"
            aria-valuetext={amount + '% two wavelengths, ' + (100 - amount) + '% longer wavelength'}
            aria-description="Drag to compare a two-band infrared image with a longer wavelength view. Red marks warmer regions and blue marks cooler ones in the longer wavelength view."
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
              Two bands
            </button>
            <button type="button" aria-label="Compare both views" onClick={() => compare(50)}>
              ↔
            </button>
            <button type="button" aria-pressed={amount === 0} onClick={() => compare(0)}>
              Longer wavelength
            </button>
          </div>
          <a href={clipperReport.link} target="_blank" rel="noreferrer">
            E-THEMIS · 3 Dec 2026 · NASA/JPL-Caltech/ASU ↗
          </a>
        </footer>
      )}
    </div>
  );
}
