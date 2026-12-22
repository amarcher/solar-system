"""python3 scripts/build-olympus.py [local megt44n180hb.img]"""
import gzip
import hashlib
from pathlib import Path
import sys
from urllib.request import urlopen

url = 'https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg128/megt44n180hb.img'
data = Path(sys.argv[1]).read_bytes() if len(sys.argv) > 1 else urlopen(url, timeout=120).read()
if hashlib.sha256(data).hexdigest() != '951de9b021808027f4b96e4fa82e1f4f9e621b2ddf978bc2ef235cd3d7dbf3c5':
    raise ValueError('Unexpected MOLA source version')
# Keep the original signed big-endian metres and pixel centres.
crop = bytearray()
# North 20.125° N, west 224.75° E relative to 44° N, 180° E.
top = int((44 - 20.125) * 128)
left = int((224.75 - 180) * 128)
for row in range(top, top + 4 * 128):
    start = 2 * (row * 11520 + left)
    crop.extend(data[start:start + 2 * 6 * 128])
Path('public/terrain/olympus.bin').write_bytes(gzip.compress(crop, mtime=0))
