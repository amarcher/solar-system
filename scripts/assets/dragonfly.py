"""Build the illustrated Titan scene asset. Run from the repository root.
python dragonfly.py 'Dragonfly (STL).zip'
Requires numpy, scipy, trimesh, embreex, node and the repo meshoptimizer package.
Source and assembly guide: https://science.nasa.gov/3d-resources/dragonfly/
"""
import hashlib
import sys
import subprocess
import tempfile
import zipfile
from pathlib import Path

import numpy as np
import trimesh as tm
from trimesh.ray.ray_pyembree import RayMeshIntersector

archive = Path(sys.argv[1])
assert hashlib.sha256(archive.read_bytes()).hexdigest() == 'b01ee8e9e6f9eca814533a3f5cc9b707d8e156ae84675b51c44a2611a00b61a8'
parts = zipfile.ZipFile(archive)

# The pieces are oriented for printing. Reseat the two body halves on
# their common cut plane, in millimetres on the 1:23.5 assembly drawing.
# Y is up, +Z is forward. The mounting offsets are visual fits.
def assemble(i, v):
    x, y, z = (v * 1000).T
    if i == 1:
        return y + 283.527, x - 8.998, -z
    if i == 2:
        return y + 282.927, -x - 13.626, z
    if i == 3:
        return x - 58.19, 46.2 + z, -(y + 235.96)
    if i == 4:
        return x - 60.05, 49.6 + z, -(y + 212.44)
    if i == 5:
        return y + 181.48, 62.5 - z, -x + 44.8
    if i == 6:
        return x + 58, 27.97 - z, y + 227
    if i <= 10:
        # The stacked rotors share the printed spar and hub.
        u, w, station = [(5.57, -207.23, 22), (-53.66, -207.91, -43),
                         (5.57, -176.66, 22), (-55.04, -177.12, -43)][i - 7]
        side = -1 if i < 9 else 1
        return side * (23.3 + z), 39.6 + side * (y - w), station - (x - u)
    if i == 11:
        return x + 3.35, 37.3 + z, -y - 393.1
    return x + 3.35, 33.6 - z, y + 345

# Leave out internal alignment dowels. Reduce each part separately to
# retain the narrow antennae and prop tips even at handheld scale.
def build(i, budget):
    path = parts.namelist()[i-1]
    data = np.frombuffer(parts.read(path), offset=84, dtype=[('n','3f'),('v','(3,3)f'),('tag','u2')])
    vertices = np.column_stack(assemble(i, data['v'].reshape(-1,3))) * .0235
    m = tm.Trimesh(vertices, np.arange(len(vertices)).reshape(-1,3))
    with tempfile.TemporaryDirectory() as folder:
        root = Path(folder)
        m.vertices.astype('<f4').tofile(root / 'v')
        m.faces.astype('<u4').tofile(root / 'f')
        subprocess.run(['node', '--input-type=module', '-e', """
          import { MeshoptSimplifier as opt } from 'meshoptimizer';
          import { readFileSync,writeFileSync } from 'node:fs';
          await opt.ready;
          const path=process.argv[1];
          const raw=file=>Uint8Array.from(readFileSync(path+'/'+file)).buffer;
          const [faces]=opt.simplify(new Uint32Array(raw('f')),new Float32Array(raw('v')),
            3,Number(process.argv[2])*3,.02,['Prune']);
          writeFileSync(path+'/out',faces);
        """, folder, str(budget)], check=True)
        reduced = tm.Trimesh(m.vertices, np.fromfile(root / 'out',dtype='<u4').reshape(-1,3))
    print(i, len(m.faces), len(reduced.faces), reduced.bounds.round(3), flush=True)
    return reduced

budgets = [24000,21000,800,2400,1800,2600,5200,5200,5200,5200,360,360]
meshes = [build(i, budget) for i,budget in enumerate(budgets,1)]
model = tm.util.concatenate(meshes)
model.metadata['credit'] = 'Dragonfly LV / Gary Allen Backus, Backus Creative Imaging via NASA. Adapted for the illustrated Titan scene.'
# Bake soft occlusion in the vehicle's own frame. Lighting and haze
# at the site are calculated separately in the surface shader.
rays = RayMeshIntersector(model)
normal = model.vertex_normals
ao = np.zeros(len(normal))
rng = np.random.default_rng(9047)
for _ in range(56):
    direction = rng.normal(size=normal.shape)
    direction /= np.linalg.norm(direction, axis=1)[:,None]
    ao += rays.intersects_any(model.vertices + .0015 * normal, direction + normal)
ao = .13 + .87 * (1 - ao / 56) ** 1.45
# Linear reflectances, approximating warm metal, thermal blankets and
# dark composites. These colors are not part of the printable original.
palette = [.52,.52,.29,.27,.84,.23,.09,.09,.09,.09,.18,.18]
base = np.repeat(palette,[len(m.vertices) for m in meshes])
x,y,z = model.vertices.T
base[(y < .46)] = .22
base[(y > 1.06) & (z > .70)] = .82
base[(y > 1.06) & (z < -1.15)] = .70
base[(np.abs(x) > 1.08) & (np.abs(x)<1.36)] = .29
model.visual.vertex_colors = (np.clip((ao * base)[:,None]*np.array([1,.935,.84]),.012,1)*255).astype('uint8')

# Project diffuse sky occlusion and a broad solar penumbra onto the local
# tangent plane of the illustrated landing site. 12 m across, north edge first.
from scipy.ndimage import gaussian_filter
from scipy.spatial.transform import Rotation
up = np.array([-.025, 1, -.14])
up /= np.linalg.norm(up)
tilt = Rotation.from_rotvec(np.cross([0,1,0],up) * np.arccos(up[1])/np.sqrt(1-up[1]**2))
turn = tilt * Rotation.from_rotvec([0,-.36,0])
# The parked model has one fixed pose relative to the broad glow on Titan.
# Visibility from that light is separate from diffuse sky occlusion. The
# movable XR miniature only uses the part index and sky occlusion.
counts = [len(m.vertices) for m in meshes]
part = np.repeat(np.arange(1, len(meshes) + 1), counts)
visibility = np.zeros(len(normal))
origin = model.vertices + .002 * normal
rng = np.random.default_rng(307)
for _ in range(64):
    sample = turn.inv().apply([-.52,.25,-.83] + .098 * rng.normal(size=normal.shape))
    visibility += ~rays.intersects_any(origin, sample)
model.vertex_attributes['_FINISH'] = np.column_stack((
    np.rint(visibility * 255 / 64), np.rint(ao * 255), part, np.rint(base * 255)
)).astype('uint8')
model.export('public/models/dragonfly.glb',include_normals=True)

v = (np.arange(256)+.5)*12/256 - 6
x,z = [p.flatten() for p in np.meshgrid(v,v)]
origin = turn.inv().apply(np.stack([x, x*.025+z*.14+.028, z],axis=1))
shade = np.zeros(len(x))
rng = np.random.default_rng(51)
for i in range(96):
    d = rng.normal(size=origin.shape)
    if i < 48:
        d = turn.inv().apply([-.52,.25,-.83] + d*.098)
    else:
        d /= np.linalg.norm(d,axis=1)[:,None]
        d[:,1] += 1
    shade += rays.intersects_any(origin,d)
filtered = gaussian_filter(shade.reshape(256,256)/96,.93)
(filtered*255).round().astype('uint8').tofile('public/models/dragonfly-shadow.bin')
