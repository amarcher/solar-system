"""Build a small angular-velocity field from the public GRS-WFC3 data.

https://doi.org/10.17909/t9-jfs3-p240 (Wong et al. 2021)
https://archive.stsci.edu/hlsps/grs-wfc3/hlsp_grs-wfc3_hst_wfc3-uvis_2019.48-grs19opal-d12_f631n_v1_output-data.tar.gz
uv run --with h5py --with numpy scripts/assets/jupiter_wind.py outGridVelocity.h5
"""
import hashlib
import sys
from pathlib import Path
import h5py
import numpy as np

src = Path(sys.argv[1])
assert hashlib.sha256(src.read_bytes()).hexdigest() == 'c612fe7724d1e628014b3fbc34fd985e6a8d7e42d595efb1f3d2fabe36ba2f28'
with h5py.File(src) as grid:
    assert np.array_equal(grid['bounds'][:], [310, 260, -40, -5])
    # Original grid is south to north, increasing column toward the east.
    # dataX is System III west longitude per second. Flip its sign for
    # east-positive map coordinates. Verify against linear components.
    angular = np.stack((-grid['dataX'][:], grid['dataY'][:]), axis=-1)
    for i, component in enumerate(['vx', 'vy']):
        assert np.all(grid[component][:] * angular[:, :, i] >= 0)
    # Average 5x5 cells around each quarter degree node, padding endpoints.
    smooth = np.pad(angular, ((2, 2), (2, 2), (0, 0)), mode='edge')
    samples = smooth.reshape(141, 5, 201, 5, 2).mean(axis=(1, 3))
    packed = np.rint(samples / 1.1e-6) + 128
    assert packed.min() >= 0 and packed.max() < 256
    packed.astype('uint8').tofile('public/scenes/grs-wfc3-2019.bin')
