"""Run with numpy and rasterio. An optional path supplies the raw range below."""
import gzip
import hashlib
import sys
from pathlib import Path
from urllib.request import Request, urlopen

import numpy as np
from rasterio.fill import fillnodata

url = ("https://pds.lroc.im-ldi.com/data/LRO-L-LROC-5-RDR-V1.0/LROLRC_2001/"
       "DATA/SDP/NAC_DTM/TYCHOPK/NAC_DTM_TYCHOPK.TIF")
# v1.9 uncompressed TIFF strip offsets for rows [11000,20600).
if len(sys.argv) > 1:
    raw = Path(sys.argv[1]).read_bytes()
else:
    with urlopen(Request(url, headers={"Range": "bytes=538073407-1008089406"})) as response:
        assert response.status == 206
        raw = response.read()
assert len(raw) == 9600 * 12240 * 4
print("Range SHA256", hashlib.sha256(raw).hexdigest())
# Keep original pixel centers. Include both endpoints of each 512-cell block.
crop = np.frombuffer(raw, "<f4").reshape(9600, 12240)[2176:8833, 4864:7937].copy()
valid = crop > -10000
print("Missing pixels", (~valid).sum(), "of", crop.size)
h = fillnodata(crop, mask=valid.astype("uint8"), max_search_distance=256, smoothing_iterations=2)
assert np.isfinite(h).all() and h.min() > -4000 and h.max() < -900
print("Range", h.min(), h.max(), "summit", np.unravel_index(h.argmax(), h.shape))
# Lossless delta coding of heights rounded to quarter metres.
q = np.rint(h * 4).astype("<i2")
q[:, 1:] -= q[:, :-1]
q[1:] -= q[:-1]
packed = gzip.compress(q.tobytes(), compresslevel=5, mtime=0)
Path("public/terrain/tycho-peak.bin").write_bytes(packed)
print(len(packed),hashlib.sha256(packed).hexdigest())
