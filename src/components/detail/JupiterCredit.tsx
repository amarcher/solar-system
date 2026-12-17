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
      (CC BY 4.0). Weather stays fixed as the date changes.
    </>
  );
}
