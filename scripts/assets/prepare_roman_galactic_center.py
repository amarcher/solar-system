#!/usr/bin/env python3
"""Prepare Roman's galactic-centre mosaic for the sky and (optionally) refit its
placement against 2MASS. Requires NumPy and Pillow; --fit also needs SciPy and
network access to NASA/IPAC IRSA.

The placement fit matches the brightest compact sources in NASA's 1809 x 2000
rendition to 2MASS stars with K < 4.5 inside 3 degrees of Sgr A*, assuming an
affine map from galactic (l, b) offsets to pixels. Results go to
docs/assets/roman-galactic-center.json; copy the affine into
src/data/romanGalacticCenter.ts when it changes.
"""

import argparse
import csv
import hashlib
import io
import json
import math
from pathlib import Path
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image, __version__ as pillow_version

ROOT = Path(__file__).resolve().parents[2]
SOURCE_URL = (
    "https://assets.science.nasa.gov/content/dam/science/missions/rst/releases/2026/12/"
    "STScI-01M91239P2E7R443PXVB8R7Y3H.jpg/jcr:content/renditions/1809x2000.jpg"
)
CREDIT = "NASA, STScI, Caltech/IPAC"
OUTPUT = ROOT / "public/textures/roman/galactic_center_2k.jpg"
FIT_JSON = ROOT / "docs/assets/roman-galactic-center.json"
SGR_A_RADEC = (266.41683, -29.00781)

RA_GP, DEC_GP, L_NCP = math.radians(192.85948), math.radians(27.12825), math.radians(122.93192)


def to_galactic(ra_deg, dec_deg):
    ra, dec = math.radians(ra_deg), math.radians(dec_deg)
    b = math.asin(math.sin(dec) * math.sin(DEC_GP) + math.cos(dec) * math.cos(DEC_GP) * math.cos(ra - RA_GP))
    y = math.cos(dec) * math.sin(ra - RA_GP)
    x = math.sin(dec) * math.cos(DEC_GP) - math.cos(dec) * math.sin(DEC_GP) * math.cos(ra - RA_GP)
    l = math.degrees(L_NCP - math.atan2(y, x)) % 360
    return (l - 360 if l > 180 else l), math.degrees(b)


def fetch_2mass():
    query = (
        "SELECT ra, dec, k_m FROM fp_psc WHERE CONTAINS(POINT('ICRS',ra,dec), "
        f"CIRCLE('ICRS',{SGR_A_RADEC[0]},{SGR_A_RADEC[1]},3.0))=1 AND k_m < 4.5"
    )
    url = "https://irsa.ipac.caltech.edu/TAP/sync?" + urllib.parse.urlencode({"QUERY": query, "FORMAT": "csv"})
    with urllib.request.urlopen(url, timeout=120) as response:
        rows = list(csv.DictReader(io.StringIO(response.read().decode())))
    return np.array([to_galactic(float(r["ra"]), float(r["dec"])) for r in rows])


def detections(image):
    from scipy import ndimage

    lum = np.asarray(image.convert("L"), dtype=np.float32)
    valid = ndimage.binary_erosion(lum > 8, iterations=20)
    resid = ndimage.gaussian_filter(lum - ndimage.median_filter(lum, size=25), 1.5)
    peaks = (resid == ndimage.maximum_filter(resid, size=21)) & (resid > 0) & valid
    ys, xs = np.nonzero(peaks)
    out = []
    for i in np.argsort(-resid[ys, xs])[:300]:
        x0, y0 = int(xs[i]), int(ys[i])
        gy, gx = np.mgrid[max(0, y0 - 3):y0 + 4, max(0, x0 - 3):x0 + 4]
        win = resid[gy, gx].clip(0)
        out.append(((gx * win).sum() / win.sum(), (gy * win).sum() / win.sum()))
    return np.array(out)


def fit(image, start):
    """Iterative nearest-neighbour least squares from a starting affine."""
    det, cat = detections(image), fetch_2mass()
    sgr = np.array(to_galactic(*SGR_A_RADEC))
    affine = np.array(start, dtype=float)
    for tol in (8, 4, 2.5, 2):
        d = cat - sgr
        pred = np.c_[affine[0] + d @ affine[1:3], affine[3] + d @ affine[4:6]]
        dist = np.hypot(pred[:, None, 0] - det[None, :, 0], pred[:, None, 1] - det[None, :, 1])
        keep = dist.min(axis=1) < tol
        design = np.c_[np.ones(keep.sum()), d[keep]]
        xy = det[dist.argmin(axis=1)[keep]]
        affine = np.r_[np.linalg.lstsq(design, xy[:, 0], rcond=None)[0], np.linalg.lstsq(design, xy[:, 1], rcond=None)[0]]
    d = cat[keep] - sgr
    resid = np.hypot(affine[0] + d @ affine[1:3] - xy[:, 0], affine[3] + d @ affine[4:6] - xy[:, 1])
    return affine, int(keep.sum()), float(np.sqrt((resid ** 2).mean())), sgr


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--source", type=Path, default=ROOT / "dist/asset-source-roman/galactic_center_1809x2000.jpg")
    parser.add_argument("--download", action="store_true", help="Download the source if it is absent")
    parser.add_argument("--fit", action="store_true", help="Refit placement against 2MASS (network)")
    args = parser.parse_args()
    if not args.source.exists() and args.download:
        args.source.parent.mkdir(parents=True, exist_ok=True)
        with urllib.request.urlopen(SOURCE_URL, timeout=120) as response:
            args.source.write_bytes(response.read())
    source_bytes = args.source.read_bytes()
    image = Image.open(io.BytesIO(source_bytes)).convert("RGB")

    OUTPUT.parent.mkdir(parents=True, exist_ok=True)
    image.save(OUTPUT, quality=86, optimize=True, progressive=True)

    record = json.loads(FIT_JSON.read_text()) if FIT_JSON.exists() else {}
    record.update({
        "source_url": SOURCE_URL,
        "source_sha256": hashlib.sha256(source_bytes).hexdigest(),
        "source_size": list(image.size),
        "output": str(OUTPUT.relative_to(ROOT)),
        "output_sha256": hashlib.sha256(OUTPUT.read_bytes()).hexdigest(),
        "output_bytes": OUTPUT.stat().st_size,
        "credit": CREDIT,
        "pillow": pillow_version,
    })
    if args.fit:
        start = record.get("affine", [715.0, 607.6, 6.4, 1249.0, -6.4, 607.6])
        affine, matches, rms, sgr = fit(image, start)
        record.update({
            "affine": [round(v, 4) for v in affine.tolist()],
            "affine_meaning": "x = a0 + a1*dl + a2*db; y = a3 + a4*dl + a5*db (pixels, y down; dl, db in degrees from Sgr A*)",
            "sgr_a_galactic": [round(v, 6) for v in sgr.tolist()],
            "fit_catalogue": "2MASS PSC via IRSA TAP, K < 4.5, 3 deg radius",
            "fit_matches": matches,
            "fit_rms_px": round(rms, 3),
        })
    FIT_JSON.write_text(json.dumps(record, indent=2) + "\n")
    print(json.dumps(record, indent=2))


if __name__ == "__main__":
    main()
