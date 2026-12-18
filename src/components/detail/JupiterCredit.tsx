import { jupiterCloudMap } from '../../data/textureManifest';

export function JupiterCredit() {
  const { credit, sourceUrl, licenseUrl } = jupiterCloudMap.provenance;
  return (
    <>
      Jupiter’s clouds ·{' '}
      <a href={sourceUrl} target="_blank" rel="noreferrer">
        Hubble, June 2019
      </a>
      . {credit}.{' '}
      <a href={licenseUrl} target="_blank" rel="noreferrer">
        CC BY 4.0
      </a>
      . Color, contrast and rotation are adapted. Fine wisps at high magnification are an artist’s impression. The poles and fallback view use an illustration by{' '}
      <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
        Solar System Scope
      </a>{' '}
      (CC BY 4.0). Weather stays fixed as the date changes. The Orrery estimates alignments using Astronomy Engine’s
      moon positions projected onto Jupiter’s equator. Orbits and disc sizes are scaled for visibility.
      The colored lines indicate directions. Learn about{' '}
      <a href="https://science.nasa.gov/jupiter/jupiter-moons/europa/europa-facts/" target="_blank" rel="noreferrer">
        orbital resonance and tidal heating
      </a> at NASA.
    </>
  );
}
