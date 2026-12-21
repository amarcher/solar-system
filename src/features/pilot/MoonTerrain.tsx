import { rockyWorld, rocks, terrainReady } from './rockyWorld';
import { skyNames } from './galileanSky';
import { peakStream } from './peakMesh';
import { EntryIce } from './entryIceContext';
import { iceGeometry } from './entryIce';
import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import {
  type BufferGeometry,
  DoubleSide,
  Group,
  MathUtils,
  Mesh,
  MeshStandardMaterial,
  Vector3,
} from 'three';
import type { LocalLight } from './localLight';
import { buildTile, catalog, toSite, type Tile } from './relief';

let tiles: Tile[] | undefined;
export function MoonTerrain({
  blendIce = false,
  radius,
  id,
  lighting,
}: {
  blendIce?: boolean;
  radius: number;
  id: import('./relief').TerrainId;
  lighting: LocalLight;
}) {
  const prepared = useContext(EntryIce);
  const root = useRef<Group>(null);
  const stream = useMemo(
    () => ({
      peak: peakStream(),
      coarse: new Map<number, BufferGeometry>(),
      active: new Map<number, Mesh>(),
      queue: [] as Tile[],
      last: new Vector3(),
      previousEye: new Vector3(),
      point: new Vector3(),
      direction: new Vector3(),
      material: new MeshStandardMaterial({
        vertexColors: true,
        // Blend the outer edge of the local terrain into the orbital mosaic.
        transparent: id === 'io' || blendIce,
        forceSinglePass: id === 'io' || blendIce,
        side: DoubleSide,
        roughness: id === 'moon' || rockyWorld(id) ? 1 : 0.63,
      }),
    }),
    [id, blendIce],
  );
  const detail = useMemo(() => {
    const material = stream.material.clone();
    material.defines = { ...material.defines, NEAR_TERRAIN: 1 };
    return material;
  }, [stream]);
  useLayoutEffect(() => {
    const group = root.current!;
    if (!rockyWorld(id) && id !== 'moon' && id !== 'europa') {
      for (const m of [stream.material, detail])
        m.defines = { ...m.defines, JOVIAN_ROCK: 1, ...(id === 'io' ? { IO_FLOW: 1 } : id === 'ganymede' ? { GROOVED_ICE: 1 } : {}) };
    }
    if (blendIce) {
      for (const m of [stream.material, detail]) m.defines = { ...m.defines, ICE_ASCENT: 1 };
    }
    Object.assign(stream.material, lighting.terrain);
    Object.assign(detail, lighting.terrain);
    stream.last.setScalar(0);
    return () => {
      for (const mesh of stream.active.values()) {
        group.remove(mesh);
        mesh.geometry.dispose();
      }
      stream.peak.clear();
      stream.active.clear();
      stream.coarse.forEach((geometry) => geometry.dispose());
      stream.coarse.clear();
      detail.dispose();
      stream.material.dispose();
    };
  }, [stream, lighting, detail, id, blendIce]);
  // Camera has already advanced (-1). Track it in the rotating moon's
  // coordinates, so steering, hovering and restoring history use one cache.
  useFrame(({ camera }, dt) => {
    const group = root.current!;
    const { active, coarse, point, direction, last } = stream;
    point.copy(camera.position);
    camera.parent?.localToWorld(point);
    group.worldToLocal(point);
    if (id === 'europa') {
      // The parent and its moons move even in a hover. Measure only
      // travel relative to the ground and ignore the initial camera cut.
      const previous = stream.previousEye;
      const distance = previous.distanceTo(point) / radius;
      const speed = distance > 0.01 || dt <= 0 ? 0 : distance / dt;
      lighting.terrainTravel.value = MathUtils.damp(
        lighting.terrainTravel.value,
        MathUtils.smoothstep(speed, 0.00035, 0.0024),
        12,
        dt,
      );
      if (lighting.terrainTravel.value < 0.0001) lighting.terrainTravel.value = 0;
      previous.copy(point);
    }
    group.visible = (!rockyWorld(id) || terrainReady(id)) && point.lengthSq() < (1.26 * radius) ** 2;
    if (!group.visible) {
      stream.peak.clear();
      return;
    }
    toSite(point, direction);
    if (id === 'moon')
      stream.peak.update(
        group,
        stream.material,
        point.normalize(),
        radius,
        camera.userData.terrainDetailMeters,
      );
    if (last.distanceToSquared(direction) > 0.008 ** 2) {
      last.copy(direction);
      tiles ??= catalog();
      for (const [key, mesh] of active) {
        const distance = tiles[key].center.distanceToSquared(direction);
        const base = coarse.get(key);
        if (base && distance > 0.061 ** 2) {
          mesh.geometry.dispose();
          mesh.geometry = base;
          mesh.material = stream.material;
          coarse.delete(key);
        }
        if (distance > 0.247 ** 2) {
          group.remove(mesh);
          mesh.geometry.dispose();
          active.delete(key);
        }
      }
      stream.queue = tiles
        .filter((tile) => {
          const d = tile.center.distanceToSquared(direction);
          return (!active.has(tile.key) && d < 0.219 ** 2) || (d < 0.052 ** 2 && !coarse.has(tile.key));
        })
        .sort((a, b) => b.center.distanceToSquared(direction) - a.center.distanceToSquared(direction));
    }
    // Prioritize the footprint, amortize the rest over subsequent frames.
    const start = performance.now();
    while (stream.queue.length) {
      const tile = stream.queue[stream.queue.length - 1];
      const distance = tile.center.distanceToSquared(direction);
      if (performance.now() - start > 3 && distance > 0.031 ** 2) break;
      stream.queue.pop();
      const patch = id === 'europa' ? prepared?.get(tile.key) : undefined;
      const ready = patch?.radius === radius ? patch : undefined;
      let mesh = active.get(tile.key);
      if (!mesh) {
        mesh = new Mesh(ready ? iceGeometry(ready.base) : buildTile(tile, radius, id), stream.material);
        mesh.userData.destination = rockyWorld(id) ? { kind: 'planet', id, name: rocks[id].name } : { kind: 'moon', id, name: id === 'moon' ? 'The Moon' : skyNames[id] };
        active.set(tile.key, mesh);
        group.add(mesh);
      }
      if (distance < 0.052 ** 2) {
        coarse.set(tile.key, mesh.geometry);
        mesh.geometry = ready ? iceGeometry(ready.fine) : buildTile(tile, radius, id, mesh.geometry);
        mesh.material = detail;
      }
    }
  }, -0.75);
  return <group ref={root} name={`surface-tiles-${id}`} />;
}
