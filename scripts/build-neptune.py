"""Regenerate the Neptune encounter from JPL Horizons geometric vectors.

Run at project root. No ephemeris request is made when using the app.
ICRF ecliptic of J2000, Neptune-centred km and km/s. Rows in UTC.
https://ssd-api.jpl.nasa.gov/doc/horizons.html
"""
from datetime import datetime
from hashlib import sha256
import json
from pathlib import Path
from struct import pack
from urllib.parse import urlencode
from urllib.request import urlopen

def trajectory(body, start, stop, step, count):
    args = dict(COMMAND=body, CENTER='500@899', EPHEM_TYPE='VECTORS',
                START_TIME=start, STOP_TIME=stop, STEP_SIZE=step, TIME_TYPE='UT',
                OUT_UNITS='KM-S', REF_PLANE='ECLIPTIC', REF_SYSTEM='ICRF',
                VEC_TABLE='2', CSV_FORMAT='YES')
    url = 'https://ssd.jpl.nasa.gov/api/horizons.api?format=json&'+urlencode(
        {k: f"'{v}'" for k, v in args.items()})
    with urlopen(url, timeout=45) as response:
        data = json.load(response)
    text = data['result']
    header, sep, body_text = text.partition('$$SOE')
    if not sep or 'Ecliptic of J2000.0' not in header or 'Neptune (899)' not in header:
        raise ValueError(text[-512:])
    print(next(s for s in header.splitlines() if s.startswith('Target body name')))
    rows = body_text.split('$$EOE')[0].strip().splitlines()
    if len(rows) != count or ' UT' not in header:
        raise ValueError((len(rows),header[-1400:]))
    vectors = []
    for i, row in enumerate(rows):
        values = row.split(',')
        dt = datetime.strptime(values[1].strip(),'A.D. %Y-%b-%d %H:%M:%S.%f')
        if (dt - datetime.fromisoformat(start)).total_seconds() != i*(60 if step=='1 m' else 3600):
            raise ValueError(row)
        x,y,z,vx,vy,vz = map(float, values[2:8])
        vectors.append(pack('<6f', x,z,-y, vx,vz,-vy))
    return vectors

# Sun, Triton, Proteus and Voyager 2 are sampled hourly. Add one-minute
# Voyager data on approach and departure to resolve the gravity assist.
records = []
for body in [10,801,808,-32]:
    records.extend(trajectory(body, '1989-08-22', '1989-08-29', '1 h', 169))
records.extend(trajectory(-32,'1989-08-25','1989-08-25 12:00','1 m',721))
payload = b''.join(records)
print(len(payload),sha256(payload).hexdigest())
Path('public/data/neptune-1989.bin').write_bytes(payload)
