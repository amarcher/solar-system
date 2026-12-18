import { Component, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { PlaneGeometry, Quaternion, Vector3, type Group } from 'three';
import type { SceneStatus } from './sceneStatus';
import { LABEL_ASPECT, createLabelTexture } from './textSprite';

/** Where the notice floats, in metres: ahead of the viewer and a little below eye level. */
const NOTICE = { distance: 0.9, drop: 0.25, lineHeight: 0.09, lineGap: 0.12 };
/** A wait this long, in seconds, is worth explaining. */
const EXPLAIN_AFTER_SECONDS = 6;
const MAX_ERROR_LENGTH = 60;

const LINE = new PlaneGeometry(NOTICE.lineHeight * LABEL_ASPECT, NOTICE.lineHeight);
const eye = new Vector3();
const facing = new Quaternion();
const size = new Vector3();
const ahead = new Vector3();
const ignoreRaycast = () => null;

function Line({ text, row, onPress }: { text: string; row: number; onPress?: () => void }) {
  const texture = useMemo(() => createLabelTexture(text, { button: onPress != null }), [text, onPress]);
  useEffect(() => () => texture.dispose(), [texture]);
  return (
    <mesh
      geometry={LINE}
      position={[0, -row * NOTICE.lineGap, 0]}
      renderOrder={1000}
      raycast={onPress ? undefined : ignoreRaycast}
      onPointerDown={onPress && ((event) => { event.stopPropagation(); onPress(); })}
    >
      <meshBasicMaterial map={texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/**
 * Shown in the headset until the solar system appears: a line saying it is on
 * its way, and a way out. It does not depend on the scene, so a viewer is never
 * left in an empty room with nothing to press. A long wait is explained.
 */
export function Launching({ statusRef, onLeave }: { statusRef: RefObject<SceneStatus>; onLeave: () => void }) {
  const group = useRef<Group>(null);
  const waited = useRef(0);
  const [visible, setVisible] = useState(false);
  const shown = useRef<string | null>(null);
  const [reason, setReason] = useState<string | null>(null);

  useFrame(({ camera, gl }, delta) => {
    const notice = group.current;
    const status = statusRef.current;
    if (!notice) return;
    if (!gl.xr.isPresenting || status.placed) {
      notice.visible = false;
      notice.pointerEvents = 'none';
      if (visible) setVisible(false);
      waited.current = 0;
      return;
    }
    // Avoid flashing instructions during an ordinary short pose settle.
    waited.current += Math.min(delta, .1);
    notice.visible = !!status.error || waited.current > .5;
    notice.pointerEvents = notice.visible ? 'auto' : 'none';
    if (notice.visible !== visible) setVisible(notice.visible);
    if (!notice.visible) return;
    let next: string | null = null;
    if (status.error) next = `Problem: ${status.error.slice(0, MAX_ERROR_LENGTH)}`;
    else if (waited.current > EXPLAIN_AFTER_SECONDS) next = !status.mounted ? 'Still fetching the planets' : !status.tracked ? 'Still finding where you are' : 'Still setting up';
    if (next !== shown.current) {
      shown.current = next;
      setReason(next);
    }
    // The viewer may be inside a scaled scene, so the notice is sized and placed by the viewer's own scale.
    camera.getWorldPosition(eye);
    camera.getWorldQuaternion(facing);
    const scale = camera.getWorldScale(size).x;
    ahead.set(0, 0, -1).applyQuaternion(facing).setY(0);
    if (ahead.lengthSq() < 1e-6) ahead.set(0, 0, -1);
    ahead.normalize();
    notice.position.copy(eye).addScaledVector(ahead, NOTICE.distance * scale);
    notice.position.y -= NOTICE.drop * scale;
    notice.scale.setScalar(scale);
    notice.lookAt(eye);
  });

  return (
    <group ref={group} visible={visible} pointerEvents={visible ? 'auto' : 'none'}>
      {/* XR rays can intersect hidden meshes. Remove the loading exit
          entirely before the visitor starts interacting with the scene. */}
      {visible && (
        <>
          <Line text="Loading the solar system…" row={0} />
          {reason && <Line text={reason} row={1} />}
          <Line text="Leave" row={reason ? 2 : 1} onPress={onLeave} />
        </>
      )}
    </group>
  );
}

/** Keeps a failure inside the scene from taking the notice, and the way out, down with it. */
export class SceneFailure extends Component<{ statusRef: RefObject<SceneStatus>; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    this.props.statusRef.current.placed = false;
    this.props.statusRef.current.error = error instanceof Error ? error.message : String(error);
    console.error('[ar] the scene failed:', error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}
