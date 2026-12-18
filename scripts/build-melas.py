"""python3 scripts/build-melas.py [local megt00n270hb.img]"""
import gzip
import hashlib
from pathlib import Path
import sys
from urllib.request import urlopen

url = 'https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt00n270hb.img'
data = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(url, timeout=120).read()
if hashlib.sha256(data).hexdigest() != '074356eea72882c0560f2c15f4466d01fd6b18b57decb419fb96878154dd7b29':
    raise ValueError('Unexpected MOLA source version')
# Keep the original signed big-endian metres and pixel centres.
crop = bytearray()
for row in range(9 * 128, 13 * 128):
    start = 2 * (row * 11520 + (283 - 270) * 128)
    crop.extend(data[start:start + 2 * 6 * 128])
Path('public/terrain/melas.bin').write_bytes(gzip.compress(crop, mtime=0))
