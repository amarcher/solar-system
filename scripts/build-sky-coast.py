"""Run with uv run scripts/build-sky-coast.py from the repository root.
Rasterize public-domain Natural Earth vectors into sorted coastline
crossings. Only the small global index ships. No requests reveal a site.
"""
# /// script
# requires-python = ">=3.12"
# dependencies = ["pyshp==3.2.0", "numpy==2.5.5", "tifffile==2026.12.12", "imagecodecs==2026.11.11"]
# ///
from array import array
from gzip import compress
from hashlib import sha256
from io import BytesIO
from math import ceil
from pathlib import Path
from sys import byteorder
from urllib.request import urlopen
from zipfile import ZipFile

import shapefile
import numpy as np
import tifffile
from tempfile import TemporaryDirectory
from shutil import copyfileobj
from sys import argv

scale = 80  # cells per degree, both axes
width = 360 * scale
height = 180 * scale


def crossings(name, digest):
    source = 'ne_10m_' + name
    data = urlopen('https://naturalearth.s3.amazonaws.com/10m_physical/' + source + '.zip', timeout=60).read()
    if sha256(data).hexdigest() != digest:
        raise ValueError('Check the Natural Earth version for ' + name)
    rows = [[] for _ in range(height)]
    with ZipFile(BytesIO(data)) as archive:
        shp = BytesIO(archive.read(source + '.shp'))
    with shapefile.Reader(shp=shp) as reader:
        for shape in reader.iterShapes():
            parts = [*shape.parts, len(shape.points)]
            for first, last in zip(parts, parts[1:]):
                ring = shape.points[first:last]
                for (x0, y0), (x1, y1) in zip(ring, ring[1:]):
                    if y0 > y1:
                        x0, y0, x1, y1 = x1, y1, x0, y0
                    for j in range(ceil((y0 + 90)*scale - .5), ceil((y1 + 90)*scale - .5)):
                        y = (j + .5) / scale - 90
                        x = x0 + (x1-x0) * ((y-y0)/(y1-y0))
                        rows[j].append(ceil((x+180)*scale - .5))
    return rows


land = crossings('land', 'e547d749445eaa0964aba76738090ec88f5e63c4585122170f98c67a7ea922dc')
lakes = crossings('lakes', '0803a06f9c3cb4671d89b68c48b142aad9366ba40f665245e12a913fbc61722a')
offsets = array('I', [0])
edges = array('H')
for a, b in zip(land, lakes):
    # Cancel coincident edges between polygon pieces and subtract lakes.
    solid = water = False
    for x, lake in sorted([(x, False) for x in a] + [(x, True) for x in b]):
        before = solid and not water
        if lake:
            water = not water
        else:
            solid = not solid
        if before != (solid and not water):
            if len(edges) > offsets[-1] and edges[-1] == x:
                edges.pop()
            else:
                edges.append(x)
    assert not solid and not water
    offsets.append(len(edges))
if byteorder == 'big':
    offsets.byteswap()
    edges.byteswap()

def regional_relief(path):
    # NOAA ETOPO 2022, 60 arc-second ice surface. Discard marine depths
    # before measuring the height range within each 10 arc-minute cell.
    with path.open("rb") as stream:
        from hashlib import file_digest
        if file_digest(stream, "sha256").hexdigest() != "9d27d4b8ea8e76977e2988bca667d7c8fa68b927355feffcddd6b4875a7fd08e":
            raise ValueError("Unexpected ETOPO grid")
    with TemporaryDirectory() as tmp:
        grid = tifffile.imread(path, out=tmp + "/grid")
        assert grid.shape == (10800, 21600)
        result = np.empty((1080, 2160), dtype=np.uint8)
        for i in range(1080):
            blocks = grid[i*10:(i+1)*10].reshape(10, 2160, 10)
            blocks = np.maximum(blocks, 0.)
            span = blocks.max(axis=(0,2)) - blocks.min(axis=(0,2))
            result[i] = np.rint(np.sqrt(np.clip(span / 1800, 0, 1)) * 63)
        # Four arc-minute mean heights. Square-root quantization keeps the
        # lowlands legible. Delta-code along parallels for the optional Sky asset.
        heights = np.empty((2700, 5400), dtype=np.uint8)
        for i in range(len(heights)):
            cells = grid[i*4:(i+1)*4].reshape(4, 5400, 4)
            mean = np.maximum(cells, 0.).mean(axis=(0, 2))
            heights[i] = np.rint(np.sqrt(mean / 9000.) * 255)
        delta = np.diff(heights, axis=1, prepend=np.zeros((2700, 1), dtype=np.uint8))
        Path("public/data/sky-relief.bin").write_bytes(compress(delta.tobytes(), mtime=0))
        return result.tobytes()


with TemporaryDirectory() as tmp:
    if len(argv) > 1:
        source = Path(argv[1])
    else:
        source = Path(tmp) / "surface.tif"
        url = "https://www.ngdc.noaa.gov/mgg/global/relief/ETOPO2022/data/60s/60s_surface_elev_gtif/ETOPO_2022_v1_60s_N90W180_surface.tif"
        with urlopen(url, timeout=120) as response, source.open('wb') as output:
            copyfileobj(response, output)
    payload = offsets.tobytes()+edges.tobytes()+regional_relief(source)
Path('public/data/sky-coast.bin').write_bytes(compress(payload, mtime=0))
