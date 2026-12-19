import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { NoBlending, type Mesh, type Vector3 } from 'three';
import { advanceOpening, smoothOpening, windowDistance, windowRadius } from '../features/pilot/aperture';

export type Placement = { head: Vector3; yaw: number };

// Composite the complete stereo world before the dock. Each eye has its
// own projection and pose relative to this room-fixed group. Unproject in
// the vertex shader so the disc stays circular even in asymmetric frusta.
export function RoomWindow({
  placement,
  entering,
  onEntered,
}: {
  placement: Placement;
  entering: boolean;
  onEntered: () => void;
}) {
  const mesh = useRef<Mesh>(null);
  const amount = useRef(0);
  const uniforms = useMemo(() => ({ opening: { value: 0 } }), []);
  useFrame((_, dt) => {
    const screen = mesh.current;
    if (!screen || (entering && amount.current === 1)) return;
    amount.current = entering ? advanceOpening(amount.current, dt) : 0;
    screen.visible = amount.current < 1;
    if (!screen.visible) onEntered();
    const shader = screen.material as import('three').ShaderMaterial;
    shader.uniforms.opening.value = smoothOpening(amount.current);
  });
  return (
    <group position={placement.head} rotation-y={placement.yaw} pointerEvents="none">
      {/* After transparent sky and terrain, before the XR cursor and ray
        at orders 1 and 2. Controls use their own group above the window. */}
      <mesh ref={mesh} renderOrder={0.5} name="Room window" frustumCulled={false} raycast={() => {}}>
        <planeGeometry args={[2, 2]} />
        <shaderMaterial
          transparent
          blending={NoBlending}
          toneMapped={false}
          depthWrite={false}
          depthTest={false}
          uniforms={uniforms}
          vertexShader={`
          varying vec3 ray;
          varying vec3 eye;
          void main(){
            mat4 toRoom=inverse(modelViewMatrix);
            eye=toRoom[3].xyz;
            vec4 atEye=inverse(projectionMatrix)*vec4(position.xy,0.,1.);
            ray=mat3(toRoom)*atEye.xyz;
            gl_Position=vec4(position.xy,0.,1.);
          }
        `}
          fragmentShader={`
          uniform float opening;
          varying vec3 ray;
          varying vec3 eye;
          void main(){
            vec3 offset=vec3(0.,-.07,-${windowDistance})-eye;
            float distanceToPlane=max(.05,-offset.z);
            vec3 direction=normalize(vec3(ray.xy+offset.xy*ray.z/distanceToPlane,-ray.z));
            float limit=mix(atan(${windowRadius},distanceToPlane),3.141593,opening);
            float gap=direction.z-cos(limit);
            float pixels=gap/max(.0001,fwidth(gap));
            if(pixels>2.)discard;
            // Replace both color and alpha outside the opening, revealing passthrough.
            gl_FragColor=pixels<0.?vec4(0.):vec4(1.,.81,.48,1.);
          }
        `}
        />
      </mesh>
    </group>
  );
}
