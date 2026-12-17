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
      Sky’s telescope illustrates Jupiter and Saturn with fixed cloud maps, enhanced moon dots and enlarged Saturn rings. Modeled moon shadows and replay times are approximate.
      The simulation calculates the tilt of Saturn’s rings and the positions of Jupiter’s four largest moons.
      Flights from Sky use an artist’s view of the horizon from your site, with compressed distances and time.
    </>
  );
}
