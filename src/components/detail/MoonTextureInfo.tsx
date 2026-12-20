import { auroraNote, auroraSource } from '../../data/ganymedeAurora';
import { useSyncExternalStore } from 'react';
import { spectrumLabel, subscribeSpectrum } from '../../utils/titanSpectrum';
import type { Moon } from '../../types/celestialBody';
import { getBodyTextureAsset } from '../../data/textureManifest';
import './MoonTextureInfo.css';

function TitanCredit() {
  return useSyncExternalStore(subscribeSpectrum, spectrumLabel);
}

interface MoonTextureInfoProps {
  moon: Pick<Moon, 'id' | 'name'>;
  compact?: boolean;
}

export function MoonTextureInfo({ moon, compact = false }: MoonTextureInfoProps) {
  const asset = getBodyTextureAsset(moon.id);
  const verified = asset?.provenance.status === 'verified';

  return (
    <section
      className={`moon-texture-info${compact ? ' moon-texture-info--compact' : ''}`}
      aria-label={`Surface image for ${moon.name}`}
    >
      <details
        key={moon.id}
        className="moon-texture-info__disclosure"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && event.currentTarget.open) {
            event.preventDefault();
            event.stopPropagation();
            event.currentTarget.open = false;
            event.currentTarget.querySelector('summary')?.focus();
          }
        }}
      >
        <summary className="moon-texture-info__summary">{moon.id === 'titan' ? <TitanCredit /> : !asset || asset.illustration ? 'Imagined surface' : 'Image credit'}</summary>
        <div className="moon-texture-info__content">
          {moon.id === 'ganymede' && <p>{auroraNote} <a href={auroraSource} target="_blank" rel="noreferrer">NASA · Hubble</a></p>}
          {asset?.coverage && <p>{asset.coverage}</p>}
          {!asset ? (
            <p>Illustration: this app does not have a photographic surface map for {moon.name}.</p>
          ) : !verified ? (
            <p>We’re checking the source and credit for this older surface image.</p>
          ) : (
            <>
              <p>{asset.provenance.credit}</p>
              {asset.displayNote && <p>{asset.displayNote}</p>}
              <div className="moon-texture-info__links">
                 {moon.id === 'titan' && (
                  <a href="https://science.nasa.gov/resource/cassinis-views-of-titan/" target="_blank" rel="noopener noreferrer">Compare NASA views<span className="moon-texture-info__sr-only"> (opens in a new tab)</span></a>
                )}
                {asset.provenance.sourceUrl && (
                  <a href={asset.provenance.sourceUrl} target="_blank" rel="noopener noreferrer">Image source<span className="moon-texture-info__sr-only"> (opens in a new tab)</span></a>
                )}
                {asset.provenance.licenseUrl && (
                  <a href={asset.provenance.licenseUrl} target="_blank" rel="noopener noreferrer">Usage terms<span className="moon-texture-info__sr-only"> (opens in a new tab)</span></a>
                )}
              </div>
            </>
          )}
        </div>
      </details>
    </section>
  );
}
