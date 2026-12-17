import type { ResonanceClock } from './alignment';
import { useGuideInk, guideVertex, guideFragment, type Guides } from './resonanceGuides';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, MathUtils, Vector2, Vector3, type Mesh, type ShaderMaterial } from 'three';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { conjunctionStrength, type ResonantMoon } from './resonance';

const north = new Vector3(0, 1, 0);
function Pair({ a, b, guides }: { guides: Guides; a: ResonantMoon; b: ResonantMoon }) {
  const radius = useRef<Mesh>(null);
  const radialInk = useRef<ShaderMaterial>(null);
  const bar = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useGuideInk(guides,'link',0);
  const radialUniforms = useGuideInk(guides,'link',0);
  const { inner, outer, delta } = useMemo(
    () => ({ inner: new Vector3(), outer: new Vector3(), delta: new Vector3() }),
    [],
  );
  useFrame(() => {
    const origin = getPlanetPosition('jupiter'),
      left = getMoonPosition(a),
      right = getMoonPosition(b);
    if (!origin || !left || !right || !bar.current || !radius.current) return;
    inner.subVectors(left, origin);
    outer.subVectors(right, origin);
    const angle = inner.angleTo(outer);
    const alignment = conjunctionStrength(angle);
    // As the two directions coincide, trace the inner radius back to
    // Jupiter. The globe depth and the per-eye disk mask clip both ends.
    radius.current.visible = angle < 0.13;
    if (radius.current.visible) {
      radius.current.position.copy(inner).multiplyScalar(0.5);
      radius.current.scale.set(1, inner.length(), 1);
      radius.current.quaternion.setFromUnitVectors(north, delta.copy(inner).normalize());
      if (radialInk.current)
        radialInk.current.uniforms.strength.value = 0.65 * (1 - MathUtils.smoothstep(angle, 0, 0.13));
    }
    bar.current.visible = alignment > 0.001;
    if (!bar.current.visible) return;
    bar.current.position.lerpVectors(inner, outer, 0.5);
    delta.subVectors(outer, inner);
    bar.current.scale.set(1, delta.length(), 1);
    bar.current.quaternion.setFromUnitVectors(north, delta.normalize());
    if (material.current) material.current.uniforms.strength.value = alignment;
  });
  return (
    <>
      <mesh ref={radius} name={a + '-' + b + ' radius'} visible={false} raycast={() => {}}>
        <planeGeometry args={[1, 1, 1, 12]} />
        <shaderMaterial
          ref={radialInk}
          defines={{ LINK: 1 }}
          vertexShader={guideVertex}
          fragmentShader={guideFragment}
          uniforms={radialUniforms}
          side={DoubleSide} forceSinglePass transparent
          depthWrite={false}
        />
      </mesh>
      <mesh ref={bar} name={a + '-' + b + ' bar'} visible={false} raycast={() => {}}>
        <planeGeometry args={[1, 1, 1, 12]} />
        <shaderMaterial
          ref={material}
          defines={{ LINK: 1 }}
          vertexShader={guideVertex}
          fragmentShader={guideFragment}
          uniforms={uniforms}
          side={DoubleSide} forceSinglePass transparent
          depthWrite={false}
        />
      </mesh>
    </>
  );
}
function RecordLine({ inner, clock, guides }: { inner: 'io' | 'europa'; clock: ResonanceClock; guides: Guides }) {
  const line = useRef<Mesh>(null);
  const ink = useRef<ShaderMaterial>(null);
  // Keep the original uniform objects when the camera finishes its flight.
  const uniforms = useMemo(() => ({
    viewport: { value: new Vector2() },
    stereo: { value: false },
    tint: { value: new Color('#ffcc7a') },
    disks: { value: guides.disks },
    jupiter: { value: guides.jupiter },
    strength: { value: 1 },
    count: { value: 0 },
  }), [guides]);
  const axis = useMemo(() => new Vector3(), []);
  useFrame(({size, gl}) => {
    if (!line.current || !ink.current) return;
    const count = clock.conjunctions(inner);
    const [a, b] = guides.encounters[inner];
    line.current.visible = count > 0 && a.distanceToSquared(b) > 0;
    if (!line.current.visible) return;
    axis.subVectors(b, a);
    line.current.position.lerpVectors(a, b, .5);
    line.current.scale.y = axis.length();
    line.current.quaternion.setFromUnitVectors(north, axis.normalize());
    const u = ink.current.uniforms;
    u.viewport.value.set(size.width, size.height);
    u.stereo.value = gl.xr.isPresenting;
    u.count.value = count;
  });
  return (
    <mesh ref={line} visible={false} name={'Conjunction count ' + inner} raycast={() => {}}>
      <planeGeometry args={[1, 1, 1, 12]} />
      <shaderMaterial ref={ink} defines={{LINK: 1, RECORD: 1}} uniforms={uniforms}
        vertexShader={guideVertex} fragmentShader={guideFragment}
        side={DoubleSide} forceSinglePass transparent depthWrite={false} />
    </mesh>
  );
}

export function Conjunctions({ guides, clock }: { guides: Guides; clock?: ResonanceClock }) {
  return (
    <>
      {clock && <RecordLine guides={guides} inner="io" clock={clock} />}
      {clock && <RecordLine guides={guides} inner="europa" clock={clock} />}
      <Pair guides={guides} a="io" b="europa" />
      <Pair guides={guides} a="europa" b="ganymede" />
    </>
  );
}
