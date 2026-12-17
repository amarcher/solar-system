import { useFrame } from '@react-three/fiber';
import { useRef, useState, type RefObject } from 'react';
import { MathUtils, Vector3, type ShaderMaterial, type Group, type DirectionalLight } from 'three';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { eclipsePoint } from './europaEclipse';

const up = new Vector3(0, 1, 0);

export function EclipseGuide({
  axis,
  offset,
  radius,
  flight,
}: {
  axis?: Vector3;
  offset: Vector3;
  radius: number;
  flight?: RefObject<number>;
}) {
  const pin = useRef<Group>(null),
    path = useRef<Group>(null);
  const light = useRef<DirectionalLight>(null);
  const material = useRef<ShaderMaterial>(null);
  const [uniforms] = useState(() => ({ strength: { value: 1 } }));
  const [sun] = useState(() => new Vector3());
  const [ray] = useState(() => new Vector3());
  useFrame(() => {
    const jupiter = getPlanetPosition('jupiter'),
      io = getMoonPosition('io');
    if (!jupiter || !io || !pin.current || !path.current) return;
    sun.copy(jupiter).negate().normalize();
    if (axis && light.current) {
      axis.copy(sun);
      light.current.position.copy(sun);
    }
    const strength = 1 - MathUtils.smoothstep(flight?.current ?? 0, 0.08, 0.4);
    pin.current.visible = strength > 0;
    pin.current.scale.setScalar(strength);
    if (!strength) {
      path.current.visible = false;
      return;
    }
    const site = eclipsePoint(offset, pin.current.position);
    if (!site) return;
    const depth = ray.subVectors(io, site).dot(sun);
    // A parallel bundle ends at the observer's depth. Fade the guide
    // after the miss instead of stretching a tube across the entire room.
    const miss = ray.cross(sun).length();
    const length = Math.max(0, Math.min(1, depth, (radius * 3 - miss) * 4));
    path.current.visible = length > radius;
    if (material.current)
      material.current.uniforms.strength.value = strength * MathUtils.smoothstep(length, radius, radius * 2);
    path.current.position.copy(io);
    path.current.quaternion.setFromUnitVectors(up, sun);
    path.current.scale.y = length;
  }, -0.75);
  return (
    <group pointerEvents="none">
      {axis && <directionalLight name="Table sunlight" ref={light} intensity={3.5} color="#fff8ee" />}
      <group ref={pin} name="Europa observer">
        <mesh>
          <sphereGeometry args={[0.009, 20, 12]} />
          <meshBasicMaterial color="#ffca65" toneMapped={false} />
        </mesh>
      </group>
      <group ref={path} name="Io shadow path">
        <mesh position-y={-0.5}>
          <cylinderGeometry args={[radius, radius, 1, 64, 1, true]} />
          {/* The two apparent edges follow each eye as the visitor walks
              around the model. Soften the open end over the ice. */}
          <shaderMaterial
            ref={material}
            uniforms={uniforms}
            transparent
            depthWrite={false}
            toneMapped={false}
            vertexShader={`
              varying vec3 n, eye;
              varying float along;
              void main(){
                vec4 p=modelViewMatrix*vec4(position,1.);
                n=normalMatrix*normal;
                eye=-p.xyz;
                along=uv.y;
                gl_Position=projectionMatrix*p;
              }`}
            fragmentShader={`
              uniform float strength;
              varying vec3 n, eye;
              varying float along;
              void main(){
                float edge=1.-smoothstep(0.,.29,abs(dot(normalize(n),normalize(eye))));
                float fade=smoothstep(0.,.26,along)*(1.-smoothstep(.66,1.,along));
                gl_FragColor=vec4(mix(vec3(.43,.63,.96),vec3(1.,.84,.52),edge),
                                  strength*fade*(.047+.4*edge));
                #include <colorspace_fragment>
              }`}
          />
        </mesh>
      </group>
    </group>
  );
}
