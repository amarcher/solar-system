import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Vector3 } from 'three';
import { getPlanetById } from '../data/planets';
import { EuropaSightline } from '../features/pilot/EuropaSightline';
import {
  traceShadow,
  transitReading,
  type ShadowMesh, type Caster,
  diskContact, type TransitStop,
  transitRadii,
  placeSightline,
  type SightlineMesh,
} from '../features/pilot/ioTransit';
import { eyeHeight, siteUp } from '../features/pilot/relief';
import { getMoonOrientation, getMoonPosition, getPlanetPosition } from '../utils/planetPositions';

const europaEye = transitRadii.europa * eyeHeight('europa');
const radius = getPlanetById('jupiter')!.visualRadius;

// Observe the line from the same patch of ice as the flat-screen scene.
// Moving either headset eye must never change the contact classification.
export function TransitGuide({
  room,
  sunlight,
  onIce, trace,
  report,
}: {
  sunlight: Vector3;
  onIce: boolean; trace?: Caster;
  room: { radiusBoost: number };
  report: (state: string, stop?: TransitStop) => void;
}) {
  const shadow = useRef<ShadowMesh>(null);
  const europaShadow = useRef<ShadowMesh>(null);
  const sightline = useRef<SightlineMesh>(null);
  const last = useRef('');
  const scratch = useMemo(
    () => ({ hit: new Vector3(), second: new Vector3(), eye: new Vector3(), near: new Vector3(), far: new Vector3() }),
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
    const hit = traceShadow(shadow.current, io, scratch.hit, jupiter, sunlight, size, 'io', trace ? (trace === 'io' ? 5 : .45) : 3.2);
    const second = traceShadow(europaShadow.current, europa, scratch.second, jupiter, sunlight, size, 'europa', trace ? (trace === 'europa' ? 5 : .45) : 2.1);
    const contact = diskContact(near.subVectors(io, eye), far.subVectors(jupiter, eye), transitRadii.io, size);
    const { status: state, stop } = transitReading(contact, hit, second, jupiter, eye);
    if (last.current !== state) {
      last.current = state;
      report(state, stop);
    }
  }, -0.75);
  // Continue measuring the same rays while looking through the cone.
  return <group visible={!onIce}><EuropaSightline sightline={sightline} shadow={shadow} europaShadow={europaShadow} /></group>;
}
