"""Run uv run scripts/build-rocky-terrain.py [source-cache-directory].
Keep the large source products out of public/. The three outputs are
north first, 0-360 east, 8 pixel centres per degree, in scaled metres.
"""
# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy==2.5.5", "tifffile==2026.12.12"]
# ///
import gzip
import hashlib
from pathlib import Path
import shutil
import sys
import tempfile
from urllib.request import urlopen

import numpy as np
import tifffile

products = {
    'mercury': (
        'https://planetarymaps.usgs.gov/mosaic/Mercury_Messenger_USGS_DEM_Global_665m_v2.tif',
        'defce776241dcaf44cb0f081ee508c17dbea28aa5a22880bf7a5e8c25f96cbea',
        -5500, 40,
    ),
    'venus': (
        'https://planetarymaps.usgs.gov/mosaic/Venus_Magellan_Topography_Global_4641m_v02.tif',
        '92dd2c8850b128f9dcceb400f1367e3df96229f5309840fee4275b74f192ea11',
        -3100, 60,
    ),
    'mars': (
        'https://pds-geosciences.wustl.edu/mgs/urn-nasa-pds-mgs_mola_topography_derived/meg016/megt90n000eb.img',
        'd18d9b9ab8c5516d02e157dd2cde0f1d0d160c21940e953ba22391269a545e7b',
        -8400, 120,
    ),
}


def convert(name, folder):
    url, digest, base, step = products[name]
    path = folder / Path(url).name
    if not path.exists():
        with urlopen(url, timeout=120) as response, path.open('wb') as output:
            shutil.copyfileobj(response, output)
    with path.open('rb') as stream:
        if hashlib.file_digest(stream, 'sha256').hexdigest() != digest:
            raise ValueError('Check source version: ' + name)
    if name == 'venus':
        # Magellan spans -180 to +180. Interpolate gaps within each
        # latitude circle, then fill missing polar rows from the nearest.
        grid = np.roll(tifffile.imread(path), 4096, axis=1)
        cols = np.arange(8192)
        valid = np.flatnonzero((grid != -32768).any(axis=1))
        for j in valid:
            row = grid[j]
            mask = row != -32768
            if not mask.all():
                row[:] = np.interp(cols, cols[mask], row[mask], period=8192)
        grid[:valid[0]] = grid[valid[0]]
        grid[valid[-1]+1:] = grid[valid[-1]]
        assert grid.min() > -32768
        # Average samples in each target cell with the actual sample count.
        idx = np.floor(np.arange(2880) * 8192 / 2880 + .5).astype(int)
        rows = idx[:1440]
        grid = np.add.reduceat(np.add.reduceat(grid, rows, axis=0), idx, axis=1)
        grid = grid / np.diff(np.r_[idx,8192]) / np.diff(np.r_[rows,4096])[:,None]
    else:
        # MEGDR labels specify SignedMSB2, meters above the areoid.
        # The USGS MESSENGER GeoTIFF has a 0.5 metre scale factor.
        grid = (np.fromfile(path, dtype='>i2').reshape(2880,5760) if name == 'mars'
                else tifffile.memmap(path))
        assert grid.min() > -32768
        stride = len(grid) // 1440
        grid = grid.reshape(1440,stride,2880,stride).mean(axis=(1,3))
        if name == 'mercury':
            grid *= .5
    encoded = np.rint((grid - base) / step)
    assert encoded.min() >= 0 and encoded.max() <= 255
    data = gzip.compress(encoded.astype('u1').tobytes(), mtime=0)
    Path('public/terrain', name + '.bin').write_bytes(data)
    print(name, grid.min(), grid.max(), len(data))


with tempfile.TemporaryDirectory() as tmp:
    for world in products:
        convert(world, Path(sys.argv[1] if len(sys.argv) > 1 else tmp))
