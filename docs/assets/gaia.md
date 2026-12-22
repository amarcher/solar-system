# Gaia star dance

[Open the model](https://spaceexplorer.tech/?observation=gaia) or [read the NASA story](https://science.nasa.gov/image-article/apod-2026-december-22-stars-dance-and-sing-with-gaia/). This independent visualization uses a different field selection from the film. It includes no film frames or audio.

This work has made use of data from the European Space Agency (ESA) mission [Gaia](https://www.cosmos.esa.int/gaia), processed by the Gaia Data Processing and Analysis Consortium (DPAC, https://www.cosmos.esa.int/web/gaia/dpac/consortium). Funding for the DPAC has been provided by national institutions, in particular the institutions participating in the Gaia Multilateral Agreement.

[Gaia Collaboration, Vallenari et al. (2023), A&A 674, A1](https://doi.org/10.1051/0004-6361/202243940) describes Data Release 3. See the [Gaia Archive](https://gea.esac.esa.int/archive/) and [credits](https://www.cosmos.esa.int/web/gaia-users/credits).

Run `node scripts/gaia-field.mjs > /tmp/gaia.json` and compare with `src/features/gaia/field.json`. The script also accepts an archived CSV. It selects 64 well-separated sources from 1,497 candidates within 8° of ICRS (88.52°, −60°), favoring large parallaxes and moderate proper motions. This is a teaching sample with clear loops near the south ecliptic pole. Columns are source ID, right ascension and declination in degrees, parallax in mas, east and north motion in mas/year, G magnitude and BP−RP. Identifiers remain strings.

Positions at J2016.0 define the tangent plane projection with north up and east left. Linear proper motion and annual parallax are magnified 45,000 times after projection. The observer follows a circular 1 AU orbit with longitude 100° at each model year boundary and obliquity 23.43928°. The scene omits eccentricity, spacecraft motion, binaries and perspective acceleration. The gold source is DR3 4758877919212831104, about 42 light-years away by inverse parallax. Colors, light levels, the background and trails are artistic choices. The poster is a crop of the model.
