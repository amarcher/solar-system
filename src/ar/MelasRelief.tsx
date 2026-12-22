import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, BufferGeometry, Vector3, type Group, type Vector2 } from 'three';
import { useReducedMotion } from '../hooks/useReducedMotion';
import { canyonGeometry, sectionGeometry, regionWidth, height, metre, readings, type Relief } from './melasModel';

// Both eyes see one mesh. Scaling the local vertical also transforms the
// slope normals, without touching the headset pose or projection.
export function MelasRelief({
  view,
  press,
}: {
  view: Relief & { grid: DataView };
  press: (point: Vector2) => void;
}) {
  const geometry = useMemo(() => canyonGeometry(view.grid, view.region), [view.grid, view.region]);
  const sides = useMemo(() => sectionGeometry(geometry), [geometry]);
  const measure = useMemo(() => {
    const pair = readings(view).sort((a, b) => b.elevation - a.elevation);
    if (pair.length !== 2) return;
    const [high, low] = pair;
    const z = high.relief * metre;
    return new BufferGeometry().setFromPoints([
      new Vector3(high.x, high.y, z),
      new Vector3(low.x, low.y, z),
      new Vector3(low.x, low.y, z),
      new Vector3(low.x, low.y, low.relief * metre),
    ]);
  }, [view]);
  useEffect(
    () => () => {
      geometry.dispose();
      sides.dispose();
    },
    [geometry, sides],
  );
  useEffect(() => () => measure?.dispose(), [measure]);
  const terrain = useRef<Group>(null);
  const reduced = useReducedMotion();
  useFrame((_, dt) => {
    const target = view.raised ? 5 : 1;
    const s = terrain.current!.scale;
    s.z = reduced ? target : MathUtils.damp(s.z, target, 9, dt);
  });
  return (
    <group rotation-x={-0.84} position-y={-0.07}>
      <group ref={terrain}>
        <mesh geometry={sides} raycast={() => {}}>
          <shaderMaterial
            toneMapped={false}
            side={DoubleSide}
            vertexShader={`
            varying float h;
            void main(){
              h=position.z;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`}
            fragmentShader={`
            varying float h;
            void main(){
              vec3 stone=mix(vec3(.026,.011,.012),vec3(.24,.082,.042),smoothstep(-.048,.052,h));
              gl_FragColor=vec4(stone,1.);
              #include <colorspace_fragment>
            }`}
          />
        </mesh>
        <mesh position-z={-0.048} raycast={() => {}}>
          <planeGeometry args={[regionWidth(view.region), height]} />
          <meshBasicMaterial color="#301b1a" side={DoubleSide} toneMapped={false} />
        </mesh>
        {measure && (
          <lineSegments name="Elevation comparison" geometry={measure} raycast={() => {}}>
            <lineBasicMaterial color="#fff2bd" toneMapped={false} />
          </lineSegments>
        )}
        <mesh
          name={view.region === 'olympus' ? 'Olympus Mons' : 'Melas Chasma'}
          geometry={geometry}
          onPointerDown={(e) => {
            e.stopPropagation();
            if (e.uv) press(e.uv.clone());
          }}
        >
          <shaderMaterial
            side={DoubleSide}
            toneMapped={false}
            vertexShader={`
            varying vec3 face;
            varying float m;
            void main(){
              face=normal/vec3(1.,1.,length(modelMatrix[2].xyz));
              m=position.z;
              gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
            }`}
            fragmentShader={`
            varying vec3 face;
            varying float m;
            void main(){
              vec3 n=normalize(face);
              float sun=max(0.,dot(n,normalize(vec3(.85,.32,.37))));
              vec3 soil=mix(vec3(.22,.057,.025),vec3(.94,.51,.25),smoothstep(-.035,.06,m));
              float ledge=sin(m*1110.)*.055*(1.-smoothstep(.0003,.003,fwidth(m)));
              soil*=.83+.17*n.z+ledge;
              gl_FragColor=vec4(soil*(.23+1.15*sun)+vec3(.035,.019,.018),1.);
              #include <colorspace_fragment>
            }`}
          />
        </mesh>
        {readings(view).map(({ x, y, relief }, i) => (
          <mesh key={i} name={'Melas marker ' + i} position={[x, y, relief * metre]} raycast={() => {}}>
            <cylinderGeometry args={[0.009, 0.009, 0.018, 16]} />
            <meshBasicMaterial color={i ? '#ffc661' : '#c6f6ff'} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}
