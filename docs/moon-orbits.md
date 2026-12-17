# Moon reference frames

The planet's equator and rings share one axis. Each moon has its own
non-spinning frame shared by its track, center and spin. A positive local
angle travels toward −Z. The directed orbital pole accounts for retrograde
orbits. Rotating the parent texture never carries the orbits along.

- Explore preserves each orbit's orientation relative to the planet at
  JD 2456884 TDB (2014-08-14 noon, the date of Cassini's
  [Circling Saturn](https://science.nasa.gov/resource/circling-saturn/)).
  The phase and speed are staged. The optional `?pilot=1&shot=ring-plane`
  view starts 4° above Saturn's or Uranus's equator.
- The Orrery uses J2000 ecliptic coordinates with scene axes (X, Z, −Y).
  Astronomy Engine supplies the IAU planet poles and the existing lunar
  ephemeris. Uranus's IAU north is opposite its spin, while Pluto's positive
  pole already accounts for retrograde rotation.
- Io, Europa, Ganymede and Callisto use one Astronomy Engine JupiterMoons
  evaluation per simulation instant. The Orrery rotates the position and
  velocity vectors from EQJ to the J2000 ecliptic. Each track is an
  instantaneous two-body fit using Jupiter's gravitational parameter,
  with the same display compression as the moon. These guides illustrate
  the current orbit and do not predict future positions. The four Horizons
  tables are retained for comparisons. The renderer no longer loads them.
  Sky evaluates the same model earlier by the light travel time between
  Jupiter and the observing site. The separate resonance lesson stages the
  4:2:1 rhythm and exaggerates eccentricity.
- Other moon orbits use interpolated geometric osculating elements from
  [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/manual.html) at 20-day
  intervals from 1999-11-01 to 2051-01-12 TDB. Phase unwrapping uses each
  satellite's period. The renderer approximates TDB by TT. Beyond the
  table it propagates the nearest endpoint at the catalog period. If a file
  cannot load, it propagates the reference orbit instead. Short-period
  perturbations are undersampled. Use Horizons directly for event predictions.
- The outer Plutonian moons use the system barycenter, drawn at Pluto's
  center in this simplified scene. The model omits Pluto's reflex motion.
- Saturn and Uranus share one spacing policy in all views. The first orbit
  uses the ratio of catalog distance to equatorial radius. Subsequent
  orbits add 0.75 displayed planet radii per doubling, with a minimum gap
  for enlarged bodies. The plotted ring edges, sizes and gaps are illustrative.
  Other planets retain the app's separate Explore and Orrery scales.

## Data and checks

Run `node scripts/moon-elements.mjs` with curl and network access to rebuild
the manifest and 32 satellite tables. The generator calls the
[Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) sequentially.
Each little-endian record stores inclination and ascending node as unsigned
16-bit angles, the two eccentricity vector components in the orbital plane
as signed 16-bit fractions, and mean argument of latitude as an unsigned
16-bit turn. Only the focused planet's satellite tables are requested.

The unit tests compare against independent Saturn-equator inclinations
and state vectors between samples. They check periapsis clearance at all
stored dates for both ringed systems. Run `node scripts/check-saturn.mjs`
with Chrome and the local preview on port 4318 to inspect the rendered
track planes, body centers and ring clearances. An alternate preview URL
can be passed as the first argument.
