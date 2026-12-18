import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import { Color, type Mesh } from 'three';
import { getVisualMagnitude } from '../../astronomy/AstronomyService';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { skyBodyColor } from '../../astronomy/skyFinder';

// The parent cancels the lens zoom. Keep the original pick volume separate
// from the wider, transparent wings of the point spread function.
export function SkyPointLight({
  id,
  radius,
  daylight,
  select,
}: {
  id: string;
  radius: number;
  daylight: React.RefObject<number>;
  select: () => void;
}) {
  const { timeRef } = useAstronomy();
  const light = useRef<Mesh>(null);
  const last = useRef(-Infinity);
  const uniforms = useMemo(
    () => ({
      tint: { value: new Color(skyBodyColor(id)) },
      strength: { value: 0.5 },
      sky: { value: 0 },
      low: { value: 0 },
    }),
    [id],
  );
  useFrame(({ camera }) => {
    const plane = light.current,
      group = plane?.parent;
    if (!plane || !group?.visible || !group.position.lengthSq()) return;
    const now = timeRef.current;
    if (Math.abs(now - last.current) > 600000) {
      const mag = getVisualMagnitude(id, new Date(now));
      // Compress the visual range so faint targets can still be found.
      uniforms.strength.value = 1 / (1 + Math.exp(0.55 * (mag - 0.5)));
      last.current = now;
    }
    plane.quaternion.copy(camera.quaternion);
    uniforms.sky.value = daylight.current;
    uniforms.low.value = Math.exp((-6 * group.position.y) / group.position.length());
  });
  return (
    <>
      <mesh
        onClick={(e) => {
          e.stopPropagation();
          select();
        }}
      >
        <sphereGeometry args={[radius, 12, 12]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
      <mesh ref={light} raycast={() => null}>
        <planeGeometry args={[10 * radius, 10 * radius]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          toneMapped={false}
          uniforms={uniforms}
          vertexShader={`
          varying vec2 p;
          void main(){
            p=(uv-.5)*10.;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`}
          fragmentShader={`
          varying vec2 p;
          uniform vec3 tint;
          uniform float strength,sky,low;
          void main(){
            float r=length(p);
            float width=.28+.26*strength;
            float core=exp(-r*r/(width*width));
            float bloom=exp(-r*1.1)*strength*(1.-smoothstep(3.,5.,r));
            float air=1.-.28*low-.52*sky;
            float alpha=clamp((core*(.75+strength)+.66*bloom)*air,0.,1.);
            vec3 warm=mix(tint,vec3(1.,.55,.24),low*.65);
            gl_FragColor=vec4(mix(warm,vec3(1.),.8*core+.12),alpha);
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
    </>
  );
}
