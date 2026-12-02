import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { useXR } from '@react-three/xr';
import { BufferAttribute, BufferGeometry, type Group, type LineBasicMaterial, type PointsMaterial } from 'three';

/** WebXR lists a hand's joints in this order: the wrist, then five joints for each finger (four for the thumb). */
const JOINT_COUNT = 25;
const WRIST = 0;
/** The first joint of the thumb and of each finger. */
const FINGER_STARTS = [1, 5, 10, 15, 20];
const FINGER_LENGTHS = [4, 5, 5, 5, 5];

/** Pairs of joints to join with a line: the wrist to each finger, then along it. */
const BONES = FINGER_STARTS.flatMap((start, finger) => {
  const pairs = [WRIST, start];
  for (let joint = start; joint < start + FINGER_LENGTHS[finger] - 1; joint++) pairs.push(joint, joint + 1);
  return pairs;
});

const HANDS = ['left', 'right'] as const;
const ignoreRaycast = () => null;

function createHandGeometry() {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(JOINT_COUNT * 3), 3));
  geometry.setIndex(BONES);
  return geometry;
}

/**
 * The viewer's hands drawn as lines of light. In the room view the headset's
 * cameras show the real hands; full space covers them, so they are drawn here
 * instead, at their true size and place. Sits under the viewer's origin, in metres.
 */
export function SpaceHands({ hiddenRef }: { /** 1 while the room is showing, 0 in full space. */ hiddenRef: RefObject<number> }) {
  return <>{HANDS.map((side) => <SpaceHand key={side} side={side} hiddenRef={hiddenRef} />)}</>;
}

function SpaceHand({ side, hiddenRef }: { side: (typeof HANDS)[number]; hiddenRef: RefObject<number> }) {
  const session = useXR((xr) => xr.session);
  const geometry = useMemo(() => createHandGeometry(), []);
  const group = useRef<Group>(null);
  const line = useRef<LineBasicMaterial>(null);
  const dot = useRef<PointsMaterial>(null);

  useFrame(({ gl }) => {
    if (!group.current) return;
    group.current.visible = false;
    const shown = 1 - hiddenRef.current;
    const frame = gl.xr.getFrame() as XRFrame | null;
    const space = gl.xr.getReferenceSpace();
    if (shown < 0.01 || !session || !frame?.getJointPose || !space) return;
    let hand: XRHand | undefined;
    for (const source of session.inputSources) if (source.handedness === side && source.hand) hand = source.hand;
    if (!hand) return;
    const positions = geometry.getAttribute('position') as BufferAttribute;
    let index = 0;
    for (const joint of hand.values()) {
      const pose = index < JOINT_COUNT ? frame.getJointPose(joint, space) : null;
      // A hand that is only partly tracked is not drawn at all.
      if (!pose) return;
      const { x, y, z } = pose.transform.position;
      positions.setXYZ(index++, x, y, z);
    }
    if (index < JOINT_COUNT) return;
    positions.needsUpdate = true;
    group.current.visible = true;
    if (line.current) line.current.opacity = shown * 0.8;
    if (dot.current) dot.current.opacity = shown;
  });

  return (
    <group ref={group} visible={false}>
      <lineSegments geometry={geometry} frustumCulled={false} raycast={ignoreRaycast}>
        <lineBasicMaterial ref={line} color="#9cc4ff" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </lineSegments>
      <points geometry={geometry} frustumCulled={false} raycast={ignoreRaycast}>
        <pointsMaterial ref={dot} color="#ffffff" size={5} sizeAttenuation={false} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </points>
    </group>
  );
}
