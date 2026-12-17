import { useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { type Group, type ShaderMaterial } from 'three';
import { useFocusedSpace } from './useFocusedSpace';
import { orbitReference } from './focusedSpace';
import { GlobeSizing } from '../components/scene/labelLayout';
import { orbitRibbon } from './orbitRibbon';
import { OrbitStroke } from './OrbitStroke';

/** Scale only the path geometry. Bodies and local satellite groups are siblings. */
export function HeliocentricOrbit({ id, points }: { id: string; points: Float32Array }) {
  const space = useFocusedSpace();
  const chart = useContext(GlobeSizing);
  const shape = useMemo(() => orbitRibbon(points), [points]);
  const line = useRef<Group>(null), material = useRef<ShaderMaterial>(null);
  useEffect(() => {
    const path = orbitReference(points); space.paths.set(id, path);
    return () => { if (space.paths.get(id) === path) space.paths.delete(id); };
  }, [space, id, points]);
  useFrame(({size,camera}) => {
    if (line.current) { line.current.position.copy(space.offset); line.current.scale.setScalar(space.scale); }
    if (material.current) {
      material.current.uniforms.guideOpacity.value = camera.userData.skyGuides ?? 1;
      material.current.uniforms.focusPosition.value.copy(space.focusPosition);
      material.current.uniforms.clearance.value = space.clearance;
      material.current.uniforms.viewport.value.set(size.width, size.height);
      const remaining = chart?.aim?.id === id ? chart.aim.until - performance.now() : 0;
      material.current.uniforms.emphasis.value = Math.min(1, Math.max(0, remaining / 240));
    }
  }, -3);
  return <group ref={line}>
    <OrbitStroke name={'orbit-' + id} shape={shape} material={material} />
  </group>;
}
