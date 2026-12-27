import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { getMoonById } from '../data/moons';
import { getPlanetById } from '../data/planets';
import { EuropaSightline } from '../features/pilot/EuropaSightline';
import {
  placeShadow,
  shadowCenter,
  shadowReport,
  type ShadowMesh,
  diskContact, fullTransit,
  transitRadius,
  placeSightline,
  type SightlineMesh,
} from '../features/pilot/ioTransit';
import { eyeHeight, siteUp } from '../features/pilot/relief';
import { moonVisualRadius } from '../utils/moonFraming';
import { getMoonOrientation, getMoonPosition, getPlanetPosition } from '../utils/planetPositions';

const ioRadius = transitRadius(getMoonById('io')!.diameter);
const europaEye = moonVisualRadius(getMoonById('europa')!.diameter) * eyeHeight('europa');
const radius = getPlanetById('jupiter')!.visualRadius;

// Observe the line from the same patch of ice as the flat-screen scene.
// Moving either headset eye must never change the contact classification.
export function TransitGuide({
  room,
  sunlight,
  onIce,
  report,
}: {
  sunlight: Vector3;
  onIce: boolean;
  room: { radiusBoost: number };
  report: (state: string, full: boolean) => void;
}) {
  const shadow = useRef<ShadowMesh>(null);
  const sightline = useRef<SightlineMesh>(null);
  const last = useRef('');
  const scratch = useMemo(
    () => ({ hit: new Vector3(), eye: new Vector3(), near: new Vector3(), far: new Vector3() }),
    [],
  );
  useFrame(() => {
    const cone = sightline.current;
    const europa = getMoonPosition('europa'),
      io = getMoonPosition('io'),
      jupiter = getPlanetPosition('jupiter');
    const frame = getMoonOrientation('europa');
    if (!cone || !europa || !io || !jupiter || !frame) return;
    const { eye, near, far } = scratch;
    eye.copy(siteUp).multiplyScalar(europaEye).applyQuaternion(frame).add(europa);
    const size = radius + room.radiusBoost;
    placeSightline(cone, eye, jupiter, size, 2.1);
    const hit = shadowCenter(io, jupiter, sunlight, size, scratch.hit) ? scratch.hit : null;
    if (shadow.current) {
      if (hit) placeShadow(shadow.current, io, hit, jupiter, sunlight, ioRadius, 3.2);
      else shadow.current.visible = false;
    }
    const contact = diskContact(near.subVectors(io, eye), far.subVectors(jupiter, eye), ioRadius, size);
    const ioShadow = shadowReport(hit, jupiter, eye);
    const europaHit = shadowCenter(europa, jupiter, sunlight, size, scratch.hit) ? scratch.hit : null;
    const state = contact + ' ' + ioShadow + ' ' + shadowReport(europaHit, jupiter, eye, 'Europa');
    if (last.current !== state) {
      last.current = state;
      report(state, contact === fullTransit);
    }
  }, -0.75);
  // Continue measuring the same rays while looking through the cone.
  return <group visible={!onIce}><EuropaSightline sightline={sightline} shadow={shadow} /></group>;
}
