import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Vector3, type Mesh, type DirectionalLight } from 'three';
import { getPlanetPosition } from '../utils/planetPositions';
// Place the source on the same parallel ray as the local shadow test.
// Its distance makes stereo parallax negligible while keeping ordinary
// depth testing for each eye, so a foreground moon masks the disk.
export function SurfaceSun({ eye, axis }: { eye: Vector3; axis: Vector3 }) {
  const disk = useRef<Mesh>(null);
  const light = useRef<DirectionalLight>(null);
  useFrame(() => {
    const parent = getPlanetPosition('jupiter');
    if (!parent || !disk.current || !light.current) return;
    axis.copy(parent).negate().normalize();
    light.current.position.copy(axis);
    disk.current.position.copy(eye).addScaledVector(axis, 100);
    disk.current.lookAt(eye);
  }, -0.75);
  return (
    <>
      <directionalLight ref={light} intensity={3.5} color="#fff8ee" />
      <mesh ref={disk} name="Jovian sunlight" frustumCulled={false} pointerEvents="none">
        <planeGeometry args={[12, 12]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          toneMapped={false}
          vertexShader={`varying vec2 p;
        void main(){
          p=(uv-.5)*12.;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`}
          fragmentShader={`varying vec2 p;
        void main(){
          float r=length(p)/1.076;
          float edge=max(.002,fwidth(r)*.5);
          float disc=1.-smoothstep(1.-edge,1.+edge,r);
          float halo=exp(-max(0.,r-1.)*1.38)*(1.-smoothstep(3.,5.,r));
          gl_FragColor=vec4(mix(vec3(1.,.66,.28),vec3(1.,.99,.9),disc),max(disc,.48*halo));
        }`}
        />
      </mesh>
    </>
  );
}
