# The Neptune encounter

Run `python3 scripts/build-neptune.py` at the repository root to rebuild the 33,528-byte encounter file. No Python packages or API keys are required. Keep the existing version until the trajectory checks pass. Regeneration can change if the JPL solutions change.

The [JPL Horizons API](https://ssd-api.jpl.nasa.gov/doc/horizons.html) returned geometric vectors in the ecliptic J2000 frame relative to the center of Neptune, expressed in kilometres and km/s, in UTC. All four tracks span 22–29 August 1989. Each row stores six little-endian float32 values, ordered X, Z, −Y for both position and velocity. These axes match the Orrery. The whole system uses a shared clock. Cubic Hermite interpolation uses the velocity at each end of a step.

| Target | Horizons ID | Source solution | First row | Spacing |
| --- | --- | --- | --- | --- |
| Sun | 10 | DE441 | 0 | Hourly |
| Triton | 801 | nep098_merged | 169 | Hourly |
| Proteus | 808 | nep098_merged | 338 | Hourly |
| Voyager 2 | −32 | Voyager_2_ST+refit2022_m | 507 | Hourly |
| Voyager 2 on 25 August from 00 to 12 UTC | −32 | Voyager_2_ST+refit2022_m | 676 | One minute |

Initial SHA-256 `4fbca83369554529e1fa5abd6ca03d33f73174daaeb30d20c99a7938d2481ab4`.

Separate one-second Horizons checks for Voyager 2 used centers 500@899 and 500@801 respectively on 25 August. The closest samples occurred at 03:55:40 UTC, 29,236.032 km from Neptune's center, and 09:10:07 UTC, 39,734.365 km from Triton's center. The tests check these distances to 0.05 km and both timestamps to the second. These are checks against the same underlying solutions. They do not imply corresponding physical certainty in the reconstructed spacecraft trajectory. [NASA’s mission account](https://science.nasa.gov/mission/voyager/voyager-2/) rounds Neptune closest approach to 03:56 UTC and quotes altitude above the clouds. Keep center distance and cloud altitude distinct.

## What to show

- [JPL satellite elements](https://ssd.jpl.nasa.gov/sats/elem/) put Triton on a retrograde orbit. The trajectory already contains that reversal. Never negate the time for Triton.
- Use [NASA’s Voyager mosaic](https://science.nasa.gov/photojournal/map-of-triton/) with the credit and coverage in the texture manifest. The gray north is missing imagery. Treat spin registration, color and the spacecraft view as a reconstruction.
- [Voyager’s dark plume](https://science.nasa.gov/photojournal/tritons-dark-plume/) gives scale. Nitrogen pressure is a proposed mechanism. [NASA’s Triton profile](https://science.nasa.gov/neptune/moons/triton/) reports about −235°C. [LRO measured colder terrain](https://science.nasa.gov/wp-content/uploads/2024/01/lrolitho7temperaturevariation27may2014.pdf) on our Moon.
- [NASA’s Neptune profile](https://science.nasa.gov/neptune/neptune-facts/) describes atmospheric winds above 2,000 km/h. That is over 33 km in a minute.
