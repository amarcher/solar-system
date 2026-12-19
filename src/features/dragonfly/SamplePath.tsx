import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import {
  CatmullRomCurve3, Color, DoubleSide, Matrix4, Vector3,
  type Camera, type Group, type InstancedMesh, type Mesh,
} from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

// A diagram in the printable lander's local metres. The runner is at
// x = ±.733. The instrument and plumbing aren't resolved on this model.
// Keep the chosen skid fixed as the viewer walks around the lander.
const route = new CatmullRomCurve3([
  new Vector3(.84, .045, .36), new Vector3(.84, .25, .36),
  new Vector3(.74, .43, .29), new Vector3(.54, .58, -.06),
  new Vector3(.41, .81, -.22), new Vector3(.30, .89, -.43),
  new Vector3(.27, .79, -.50),
]);
const count = 32;
const ignore = () => {};
const guide = { transparent: true, depthWrite: false, depthTest: false, toneMapped: false };
// A lit edge and a narrow reflection keep the diagram legible over
// both the dark chassis and the pale sky. Each eye supplies its own view.
const glassVertex = `
  varying vec3 n;
  varying vec3 v;
  void main(){
    vec4 p=modelViewMatrix*vec4(position,1.);
    n=normalMatrix*normal;
    v=-p.xyz;
    gl_Position=projectionMatrix*p;
  }`;
const glassFragment = `
  varying vec3 n;
  varying vec3 v;
  void main(){
    vec3 face=normalize(n);
    float edge=pow(1.-abs(dot(face,normalize(v))),1.4);
    float shine=pow(max(0.,dot(face,normalize(vec3(-.4,.67,.65)))),14.);
    vec3 amber=mix(vec3(.19,.065,.018),vec3(1.,.55,.12),edge);
    gl_FragColor=vec4(amber+vec3(.86,.64,.34)*shine,.70+.28*edge);
  }`;
const gold = new Color('#ffd38a');
const cream = new Color('#fff5d0');

export function SamplePath({ eye, paused }: { eye?: Camera; paused: boolean }) {
  const root = useRef<Group>(null);
  const grains = useRef<InstancedMesh>(null);
  const sample = useRef<Mesh>(null);
  const drill = useRef<Group>(null);
  const reduced = useReducedMotion();
  const animation = useRef({
    time: paused ? 3.5 : 0, placed: false, pos: new Vector3(), matrix: new Matrix4(),
  });
  useFrame(({ camera, gl }, dt) => {
    const state = animation.current;
    const rig = root.current!;
    if (!rig.parent?.visible) return;
    if (!state.placed) {
      const view = eye ?? (gl.xr.isPresenting ? gl.xr.getCamera() : camera);
      view.getWorldPosition(state.pos);
      rig.parent.worldToLocal(state.pos);
      rig.scale.x = state.pos.x < 0 ? -1 : 1;
      state.placed = true;
    }
    if (!paused && !reduced) state.time = (state.time + Math.min(dt,.08)) % 7;
    const t = reduced ? 3.5 : state.time;
    const lower = Math.min(1,t*1.5, (7-t)*2);
    drill.current!.position.y = .082*(1-lower);
    drill.current!.rotation.y = reduced ? 0 : -Math.min(t,2)*Math.PI*3;
    // A train of grains travels up the hose and drops into a cup.
    // At rest, leave a legible trail rather than an empty tube.
    const points = grains.current!;
    const tint = !points.instanceColor;
    for (let i=0;i<count;i++) {
      const u = (t-.7-2.5*i/count)/2.8;
      const p = route.getPointAt(Math.max(0,Math.min(1,u)),state.pos);
      const a = i*2.4;
      p.x += .015*Math.cos(a);
      p.z += .015*Math.sin(a);
      const radius = u<0 || u>1 ? 0 : .012+.008*(.5+.5*Math.sin(i*17));
      points.setMatrixAt(i,state.matrix.makeScale(radius,radius,radius).setPosition(p));
      if (tint) points.setColorAt(i,i%3 ? cream : gold);
    }
    points.instanceMatrix.needsUpdate = true;
    const fill = reduced ? .65 : Math.min(1, Math.max(0,(t-3.5)/2.4), (7-t)*2);
    sample.current!.scale.y = .001+fill;
    sample.current!.position.y = .675+.046*fill;
  });
  return (
    <group ref={root} name="DrACO sample route">
      <group ref={drill} position={[.84,0,.36]}>
        <mesh position-y={.11} raycast={ignore} renderOrder={4}>
          <cylinderGeometry args={[.046,.021,.20,12]} />
          <meshBasicMaterial {...guide} color="#57331b" />
        </mesh>
        {[0,1,2].map(i=><mesh key={i} position-y={.06+i*.045} rotation-z={.32} raycast={ignore} renderOrder={5}>
          <torusGeometry args={[.036+i*.006,.009,6,24]} />
          <meshBasicMaterial {...guide} color="#ffc16b" />
        </mesh>)}
      </group>
      <mesh raycast={ignore} renderOrder={5}>
        <tubeGeometry args={[route,64,.044,16,false]} />
        <shaderMaterial {...guide} vertexShader={glassVertex} fragmentShader={glassFragment} />
      </mesh>
      <mesh position={[.27,.744,-.50]} raycast={ignore} renderOrder={6}>
        <cylinderGeometry args={[.097,.067,.158,24,1,true]} />
        <shaderMaterial {...guide} vertexShader={glassVertex} fragmentShader={glassFragment} side={DoubleSide} />
      </mesh>
      <mesh ref={sample} position={[.27,.675,-.50]} raycast={ignore} renderOrder={7}>
        <cylinderGeometry args={[.079,.061,.092,24]} />
        <meshBasicMaterial {...guide} color="#ffc56f" />
      </mesh>
      <mesh position={[.27,.823,-.50]} rotation-x={Math.PI/2} raycast={ignore} renderOrder={8}>
        <torusGeometry args={[.097,.011,8,32]} />
        <meshBasicMaterial {...guide} color="#ffeec1" />
      </mesh>
      <instancedMesh name="Titan grains" ref={grains} args={[undefined,undefined,count]} frustumCulled={false}
        raycast={ignore} renderOrder={9}>
        <icosahedronGeometry args={[1,1]} />
        <meshBasicMaterial {...guide} />
      </instancedMesh>
    </group>
  );
}
