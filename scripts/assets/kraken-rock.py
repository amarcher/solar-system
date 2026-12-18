"""Generate a periodic, synthetic rock material for the illustrated Titan coast.

Run with numpy, scipy and Pillow from the project root. The only photographic
input is a noise spectrum, estimated from Curiosity Mastcam PIA26807 (NASA,
JPL-Caltech, MSSS, see curiosity.sh). Discard phase, lighting and color. No
feature, location, height or material property is a measurement of Titan.
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter
from scipy.spatial import cKDTree

root = Path('public/scenes')
rng = np.random.default_rng(412)
n = 1024
y, x = np.indices((n, n), dtype=float) / n


def blur(a, radius):
    return gaussian_filter(a, radius, mode='wrap')


def unit(a):
    return (a - a.mean()) / a.std()


def field(r):
    return unit(blur(rng.normal(size=x.shape), r))


def grain():
    # The averaged power in each direction and frequency controls the
    # shape of the noise. Random phases give it a new, seamless layout.
    power = np.zeros_like(x)
    window = np.outer(np.hanning(n), np.hanning(n))
    for column in (3840, 5120, 6400, 7680):
        tile = root / 'curiosity' / f'{column}-1080.webp'
        sample = np.asarray(Image.open(tile).convert('L'), float)[:n, :n]
        sample = np.log(sample + 24)
        residual = sample - gaussian_filter(sample, 12)
        power += abs(np.fft.fft2(window * residual)) ** 2
    phase = np.angle(np.fft.fft2(rng.normal(size=x.shape)))
    return unit(np.fft.ifft2(np.sqrt(blur(power, 2)) * np.exp(1j * phase)).real)


def fractures(columns, rows, u, v):
    # Intersect irregular plates. Each has its own tilted face and
    # slightly bevelled edges. Keep neighbour pairs across the wrap.
    size = np.array([columns, rows])
    seeds = rng.random((columns * rows, 2)) * size
    tree = cKDTree(seeds, boxsize=size)
    pos = np.stack((u * columns, v * rows), axis=-1)
    dist, ids = tree.query(pos, k=2)
    closest = ids[:, :, 0]
    tilt = rng.normal(size=seeds.shape) * .32
    delta = (pos - seeds[closest] + size / 2) % size - size / 2
    face = (delta * tilt[closest]).sum(axis=2) + rng.normal(size=len(seeds))[closest] * .23
    gap = dist[:, :, 1] - dist[:, :, 0]
    return face - .28 * np.exp(-gap * 6) - .38 * np.exp(-gap * 42)


fine = grain()
u = x + .013 * field(55) + .0028 * field(13) + .0009 * fine
v = y + .008 * field(65) + .0017 * field(14) + .0007 * fine
plates = fractures(10, 17, u, v)
chips = fractures(29, 51, u, v)
wear = np.clip(.5 + .22 * field(48), 0, 1)
relief = blur(plates, 1.8) + (.17 + .4 * wear) * blur(chips, .9) + .046 * fine
# Encode height, concavity and mineral variation as linear data. Each
# octave of recessed material receives less ambient light.
occlusion = sum(np.maximum(blur(relief, r) - relief, 0) for r in (2, 8, 21))
channels = np.stack((.5 + .18 * unit(relief), np.exp(-1.25 * occlusion),
                     .5 + .15 * unit(fine + .4 * field(6) + .58 * chips + .7 * plates)), axis=-1)
data = np.rint(255 * np.clip(channels, 0, 1)).astype(np.uint8)
Image.fromarray(data).save(root / 'kraken-rock.webp', lossless=True, method=5)
