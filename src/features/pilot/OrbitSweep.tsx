import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import type { ResonanceClock } from './alignment';
import { DoubleSide, MathUtils, type Mesh, type ShaderMaterial, Vector3, type BufferGeometry, type PlaneGeometry } from 'three';
import { orbitRibbon, updateRibbon } from '../../sceneLayout/orbitRibbon';
import { moonOrbitPath, moonOrbitPoint, type MoonOrbitShape } from '../../astronomy/moonOrbitShape';
import { laplace, sweepDuration, type ResonantMoon } from './resonance';
import { useGuideInk, guideFragment, guideVertex, type Guides } from './resonanceGuides';

type Orbit = RefObject<{ value: MoonOrbitShape }>;

export function OrbitGuidePath({id, guides, orbit, points}: {
  id: ResonantMoon; guides: Guides; orbit: Orbit; points: Float32Array;
}) {
  const geometry = useRef<BufferGeometry>(null);
  const shape = useMemo(() => orbitRibbon(points), [points]);
  const uniforms = useGuideInk(guides, id, .36);
  const previous = useRef(NaN);
  useFrame(() => {
    // The parent rewrites the sampled ellipse at priority -2 when
    // switching between eccentric and circular illustrations.
    const e = orbit.current.value.eccentricity;
    if (!geometry.current || previous.current === e) return;
    previous.current = e;
    updateRibbon(points, shape);
    geometry.current.attributes.position.needsUpdate = true;
    geometry.current.attributes.heading.needsUpdate = true;
  }, -1.6);
  return <mesh name={id + ' guide path'} raycast={() => {}} frustumCulled={false}>
    <bufferGeometry ref={geometry}>
      <bufferAttribute attach="attributes-position" args={[shape.positions, 3]} />
      <bufferAttribute attach="attributes-heading" args={[shape.tangents, 3]} />
      <bufferAttribute attach="attributes-side" args={[shape.sides, 1]} />
      <bufferAttribute attach="index" args={[shape.triangles, 1]} />
    </bufferGeometry>
    <shaderMaterial uniforms={uniforms} defines={{TRACK:1}} vertexShader={guideVertex}
      fragmentShader={guideFragment} side={DoubleSide} forceSinglePass transparent depthWrite={false} />
  </mesh>;
}

// Keep Io's original ellipse in the same planetary frame as the evolving
// track. Gaps are in model space so the two eyes agree even near the limb.
export function IoOriginalOrbit({ guides, orbit, original, radius, clock }: {
  guides: Guides; orbit: Orbit; original: MoonOrbitShape; radius: number;
  clock: Pick<ResonanceClock, 'ioForcing'>;
}) {
  const ribbon = useMemo(() => orbitRibbon(moonOrbitPath(original, radius)), [original, radius]);
  const uniforms = useGuideInk(guides, 'split', 0);
  const line = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  useFrame(() => {
    if (!line.current) return;
    const change = 1 - orbit.current.value.eccentricity / original.eccentricity;
    const fade = clock.ioForcing ? MathUtils.smoothstep(change, .12, .62) : 0;
    line.current.visible = fade > 0;
    line.current.material.uniforms.strength.value = .76 * fade;
  }, -1.6);
  return <mesh ref={line} name="Io original orbit" raycast={() => {}} frustumCulled={false}>
    <bufferGeometry>
      <bufferAttribute attach="attributes-position" args={[ribbon.positions, 3]} />
      <bufferAttribute attach="attributes-heading" args={[ribbon.tangents, 3]} />
      <bufferAttribute attach="attributes-side" args={[ribbon.sides, 1]} />
      <bufferAttribute attach="index" args={[ribbon.triangles, 1]} />
    </bufferGeometry>
    <shaderMaterial uniforms={uniforms} defines={{TRACK:1, ORIGINAL:1}} vertexShader={guideVertex}
      fragmentShader={guideFragment} side={DoubleSide} forceSinglePass transparent depthWrite={false} />
  </mesh>;
}

// Show the previous eighth of a staged cycle in every orbit. Reconstruct it
// from the same mean anomaly and current ellipse as the moon so seeking,
// reversing and changing eccentricity never leave stale trails.
const steps = 96;
export function OrbitSweep({
  id,
  guides,
  cycle,
  orbit,
  radius,
}: {
  id: ResonantMoon;
  guides: Guides;
  cycle: RefObject<number>;
  orbit: Orbit;
  radius: number;
}) {
  const strip = useRef<PlaneGeometry>(null);
  const uniforms = useGuideInk(guides, id, 1);
  const headings = useMemo(() => new Float32Array((steps+1)*6), []);
  const point = useMemo(() => new Vector3(), []);
  const last = useRef({ time: NaN, eccentricity: NaN, radius: NaN });
  useFrame(() => {
    if (!strip.current) return;
    const shape = orbit.current.value;
    const time = cycle.current;
    const prev = last.current;
    if (prev.time === time && prev.eccentricity === shape.eccentricity && prev.radius === radius) return;
    prev.time = time;
    prev.eccentricity = shape.eccentricity;
    prev.radius = radius;
    const position = strip.current.attributes.position;
    for (let i = 0; i <= steps; i++) {
      const t = time - (1 - i / steps) * sweepDuration;
      moonOrbitPoint(shape, radius, laplace(id, t) - shape.periapsis, point);
      position.setXYZ(i, point.x, 0, point.z);
      position.setXYZ(i + steps + 1, point.x, 0, point.z);
    }
    // Differentiate the actual projected ellipse, including the two
    // endpoints. A circular tangent shifts the edges on tight bends.
    const heading = strip.current.attributes.heading;
    for (let i = 0; i <= steps; i++) {
      const a = Math.max(0,i-1), b = Math.min(steps,i+1);
      const x = position.getX(b)-position.getX(a), z = position.getZ(b)-position.getZ(a);
      heading.setXYZ(i,x,0,z);
      heading.setXYZ(i+steps+1,x,0,z);
    }
    heading.needsUpdate = true;
    position.needsUpdate = true;
  }, -1.6);
  return (
    <mesh name={id + ' equal-time arc'} raycast={() => {}} frustumCulled={false}>
      <planeGeometry ref={strip} args={[1, 1, steps, 1]}>
        <bufferAttribute attach="attributes-heading" args={[headings,3]} />
      </planeGeometry>
      <shaderMaterial
        uniforms={uniforms}
        defines={{ SWEEP: 1 }}
        vertexShader={guideVertex}
        fragmentShader={guideFragment}
        side={DoubleSide}
        forceSinglePass
        transparent
        depthWrite={false}
      />
    </mesh>
  );
}
