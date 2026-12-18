import { useContext, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Quaternion, type Mesh, type ShaderMaterial } from 'three';
import { OrbitStroke } from '../../sceneLayout/OrbitStroke';
import { orbitRibbon, updateRibbon } from '../../sceneLayout/orbitRibbon';
import { MoonSizing } from './labelLayout';

// Inherit the plane directly from the same parent as the faint line loop.
// Only the indicated moon uploads a stroke, after orbit updates at priority -2.
export function MoonTrack({ id, points }: { id: string; points: Float32Array }) {
  const chart = useContext(MoonSizing);
  const mesh = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const shape = useMemo(() => orbitRibbon(points), [points]);
  useFrame(({ size, gl }) => {
    const track = mesh.current;
    if (!track || !material.current) return;
    const remaining = chart?.aim?.id === id ? chart.aim.until - performance.now() : 0;
    track.visible = remaining > 0 && !gl.domElement.closest('.app--cinema');
    if (!track.visible) return;
    updateRibbon(points, shape);
    track.geometry.attributes.position.needsUpdate = true;
    track.geometry.attributes.heading.needsUpdate = true;
    material.current.uniforms.viewport.value.set(size.width, size.height);
    material.current.uniforms.emphasis.value = Math.min(1, remaining / 240);
  });
  return <OrbitStroke name={'moon-track-' + id} shape={shape}
    material={material} overlayMesh={mesh} />;
}

// The local frame can be tipped by both the planet and the moon's orbit.
export function MoonMarker({ id, radius }: { id: string; radius: number }) {
  const chart = useContext(MoonSizing);
  const mark = useRef<Mesh>(null);
  const facing = useMemo(() => new Quaternion(), []);
  useFrame(({camera,gl}) => {
    const ring = mark.current;
    if (!ring?.parent) return;
    const disc = chart?.get(id);
    ring.visible = !!disc && !disc.blocked && chart?.aim?.id === id &&
      chart.aim.until > performance.now() && !gl.domElement.closest('.app--cinema');
    if (!ring.visible || !disc) return;
    ring.parent.getWorldQuaternion(ring.quaternion).invert().multiply(camera.getWorldQuaternion(facing));
    ring.scale.setScalar(radius * (1 + 5 / disc.pixels));
  });
  return <mesh ref={mark} name={'aim-' + id} visible={false} raycast={() => {}} renderOrder={10}>
    <ringGeometry args={[.9, 1, 64]} />
    <meshBasicMaterial color="#ffd995" transparent opacity={.95} depthWrite={false} />
  </mesh>;
}
