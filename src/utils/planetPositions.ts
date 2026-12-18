import { Quaternion, Vector3 } from 'three';

/**
 * Module-level store for live planet/moon world positions.
 * PlanetOrbit/MoonOrbit write here each frame; CameraRig reads to track objects.
 */
const positions = new Map<string, Vector3>();
const moonPositions = new Map<string, Vector3>();

export function setPlanetPosition(id: string, x: number, y: number, z: number) {
  let v = positions.get(id);
  if (!v) {
    v = new Vector3();
    positions.set(id, v);
  }
  v.set(x, y, z);
}

export function getPlanetPosition(id: string): Vector3 | undefined {
  return positions.get(id);
}

const moonOrientations = new Map<string, Quaternion>();
export function getMoonOrientation(id:string) { return moonOrientations.get(id); }

export function setMoonPosition(id: string, x: number, y: number, z: number, orientation?: Quaternion) {
  if(orientation) {
    let q=moonOrientations.get(id);
    if(!q)moonOrientations.set(id,q=new Quaternion());
    q.copy(orientation);
  } else moonOrientations.delete(id);
  let v = moonPositions.get(id);
  if (!v) {
    v = new Vector3();
    moonPositions.set(id, v);
  }
  v.set(x, y, z);
}

export function getMoonPosition(id: string): Vector3 | undefined {
  return moonPositions.get(id);
}

/** Drops a moon's last known position once it is no longer drawn, so nothing steers by a stale one. */
export function forgetMoonPosition(id: string) {
  moonPositions.delete(id);
}

const smallBodyPositions = new Map<string, Vector3>();

/** Live world positions of small bodies (Rubin finds) for camera tracking. */
export function setSmallBodyPosition(id: string, position: Vector3) {
  let v = smallBodyPositions.get(id);
  if (!v) {
    v = new Vector3();
    smallBodyPositions.set(id, v);
  }
  v.copy(position);
}

export function getSmallBodyPosition(id: string): Vector3 | undefined {
  return smallBodyPositions.get(id);
}
