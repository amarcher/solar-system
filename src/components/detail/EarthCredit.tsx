import { earthNightMap } from '../../data/textureManifest';

export function EarthCredit() {
  return (
    <>
      Earth at night ·{' '}
      <a href={earthNightMap.provenance.sourceUrl} target="_blank" rel="noreferrer">
        NASA Earth Observatory, Black Marble 2016
      </a>
      . The lights combine Suomi NPP satellite observations from different nights. Color, brightness and
      twilight are illustrated. The date controls the lighting in Orrery. Clouds and city lights use fixed
      maps. Local Sky uses Natural Earth shorelines and NOAA ETOPO relief. Regional colors adapt the{' '}
      <a href="https://www.solarsystemscope.com/textures/" target="_blank" rel="noreferrer">
        Solar System Scope day map
      </a>{' '}
      (
      <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
        CC BY 4.0
      </a>
      ). Black Marble guides the glow of populated areas when available. Distant ridges can use NOAA ETOPO 2022
      heights averaged over four arc minutes, shifted below the sky to keep rising objects visible.
      Trees and rock layers use regional colors as artistic cues. Individual lights, vegetation and foreground hills are illustrative. Moonlit water and terrain follow the Moon’s direction, phase and eclipse shadow.
      The illustrated glow of each planet uses its calculated visual magnitude, with the range compressed
      for legibility. Rise times assume a clear horizon. Reflections, waves and brightness are illustrated. The Moon’s apparent size and orientation use the observing site and time. Its
      surface map includes fixed shading. Earth’s shadow during lunar eclipses is modeled, with illustrative
      copper tones. From Tycho, city lights use enhanced Black Marble imagery when available. The telescope
      models planetary phases with fixed maps and illustrated Venus clouds. Sky’s telescope illustrates
      Jupiter and Saturn with fixed cloud maps, enhanced moon dots and enlarged Saturn rings. Modeled moon
      shadows and replay times are approximate. The simulation calculates the tilt of Saturn’s rings and the
      positions of Jupiter’s four largest moons. Flights from Sky use an artist’s view of the horizon from
      your site, with compressed distances and time. During the Moon flight, the disc grows from its Sky
      size to the enlarged Orrery size. The Orrery keeps the near side facing Earth without modeling libration.
    </>
  );
}
