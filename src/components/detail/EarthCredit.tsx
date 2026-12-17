import { earthNightMap } from '../../data/textureManifest';

export function EarthCredit() {
  return (
    <>
      Earth at night ·{' '}
      <a href={earthNightMap.provenance.sourceUrl} target="_blank" rel="noreferrer">
        NASA Earth Observatory, Black Marble 2016
      </a>
      . The lights combine Suomi NPP satellite observations from different nights. Color, brightness and
      twilight are illustrated. The date controls the lighting in Orrery. Clouds and city lights use fixed maps.
      Flights from Sky use an artist’s view of the horizon from your site, with compressed distances and time.
    </>
  );
}
