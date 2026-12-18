"""Simplify Davies et al., Supplementary Table 1 (CC BY 4.0) for the Io layer."""
import csv
import hashlib
import io
import json
from pathlib import Path
from urllib.request import urlopen

SOURCE = "https://static-content.springer.com/esm/art%3A10.1038%2Fs41550-023-02123-5/MediaObjects/41550_2023_2123_MOESM2_ESM.csv"
raw = urlopen(SOURCE, timeout=30).read()
assert hashlib.sha256(raw).hexdigest() == "4e410f85255a6ddbf619fb7840ab160ce2c88cf70da8142ac4137128fec4107e"
rows = csv.reader(io.StringIO(raw.decode("latin1")))
header = next(rows)
assert header[7].startswith("Average Unsaturated Spectral Radiance")
spots = [[int(r[0][3:]), float(r[2]), float(r[3]), round(float(r[7]), 5), r[1].strip()] for r in rows]
assert len(set(s[0] for s in spots)) == len(spots) == 266
target = Path(__file__).resolve().parents[2] / "src/data/ioHeat.json"
target.write_text("[\n  " + ",\n  ".join(map(json.dumps, spots)) + "\n]\n")
