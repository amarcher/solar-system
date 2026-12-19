"""Rebuild Voyager 1's path and the sightline home. Run from the project root."""
from datetime import datetime, timedelta
from pathlib import Path
from hashlib import sha256
import json
import math
from urllib.parse import urlencode
from urllib.request import urlopen

def read(target, center, start, stop=None, step='1 m', correction='NONE'):
    args = dict(COMMAND=target, CENTER='500@'+center, EPHEM_TYPE='VECTORS',
                START_TIME=start, STOP_TIME=stop or (datetime.fromisoformat(start)+timedelta(minutes=1)).isoformat(' '),
                STEP_SIZE=step, TIME_TYPE='UT', OUT_UNITS='KM-S', REF_PLANE='ECLIPTIC',
                REF_SYSTEM='ICRF', VEC_TABLE='2', VEC_CORR=correction, CSV_FORMAT='YES')
    url='https://ssd.jpl.nasa.gov/api/horizons.api?format=json&'+urlencode({k:"'"+v+"'" for k,v in args.items()})
    result=json.load(urlopen(url,timeout=45))['result']
    if '$$SOE' not in result or 'Ecliptic of J2000.0' not in result:
        raise ValueError(result[-420:])
    rows=result.split('$$SOE')[1].split('$$EOE')[0].strip().splitlines()
    print(target, center, len(rows),rows[0][:50],flush=True)
    return [list(map(float, row.split(',')[2:5])) for row in rows]

photo='1990-02-14 04:48:00'
apparent={key:read(body,'-31',photo,correction='LT+S')[0] for key,body in [('earth','399'),('sun','10')]}
delay=math.hypot(*apparent['earth'])/299792.458
emitted=(datetime.fromisoformat(photo)-timedelta(seconds=delay)).isoformat(' ',timespec='seconds')
path=read('-31','10','1977-09-06 00:00:00',photo,'5 d')
path.append(read('-31','10',photo)[0])
anchors=[read('-31','10',date)[0] for date in ['1979-03-05 12:05:00','1980-11-12 23:46:00']]
earth=read('399','10',emitted)[0]
moon=read('301','399',emitted)[0]
# Center each orbit guide on the actual encounter epoch. Barycenter
# tracks avoid long extrapolations of individual satellite ephemerides.
guides=[]
for target,date,step in [('5','1979-03-05 12:05:00',24),('6','1980-11-12 23:46:00',60)]:
    mid=datetime.fromisoformat(date)
    half=timedelta(days=step*90)
    points=read(target,'10',str(mid-half),str(mid+half),str(step)+' d')
    assert len(points)==181
    guides.append([[round(v) for v in row] for row in points])
data=dict(guides=guides,apparent=apparent,emitted=emitted,earth=earth,moon=moon,encounters=anchors,path=[[round(v) for v in row] for row in path])
Path('public/data/blue-dot.json').write_text(json.dumps(data,separators=(',',':'))+'\n')

# The main file is an enlargement. Preserve the whole frame and original aspect.
url='https://assets.science.nasa.gov/content/dam/science/psd/photojournal/pia/pia23/pia23645/PIA23645.jpg'
jpg=urlopen(url,timeout=30).read()
assert sha256(jpg).hexdigest()=='b783a29a134377ba41ffe8f644fd1f066b591b77b316daac3d32b315cc265c34'
Path('public/data/PIA23645.jpg').write_bytes(jpg)
