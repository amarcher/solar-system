import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { Color, Matrix4, Vector3, type Camera, type Group, type InstancedMesh } from 'three';
import { useReducedMotion } from '../../hooks/useReducedMotion';

// A cutaway overlay. Neither detector is resolved in the printable model.
// In local metres, choose the nearer runner once just as for the drill.
const targets = [new Vector3(.733,.22,.56), new Vector3(.12,.83,-.43)];
const colors = ['#ffbc52', '#63eaff'];
const rays = targets.flatMap((target, channel) => [-1,0,1].map(offset => ({
  target, color: new Color(colors[channel]),
  start: new Vector3(1.02,.03,target.z + .33*offset),
})));
const ignore = () => {};
const guide = { transparent: true, depthTest: false, depthWrite: false, toneMapped: false };

export function DetectorPath({ eye, paused }: { eye?: Camera; paused: boolean }) {
  const root = useRef<Group>(null);
  const pulses = useRef<InstancedMesh>(null);
  const reduced = useReducedMotion();
  const movement = useRef({ time: 0, placed: false, pos: new Vector3(), matrix: new Matrix4() });
  useFrame(({ camera, gl }, dt) => {
    const rig = root.current!;
    if (!rig.parent?.visible) return;
    const { pos, matrix } = movement.current;
    const state = movement.current;
    const mesh = pulses.current!;
    if (!state.placed) {
      (eye ?? (gl.xr.isPresenting ? gl.xr.getCamera() : camera)).getWorldPosition(pos);
      rig.parent.worldToLocal(pos);
      rig.scale.x = pos.x < 0 ? -1 : 1;
      rays.forEach(({color}, i) => {
        for (let j=0; j<8; j++) mesh.setColorAt(i*8+j,color);
      });
      mesh.instanceColor!.needsUpdate = true;
      state.placed = true;
    }
    if (!paused && !reduced) state.time = (state.time + Math.min(dt,.08)*.58) % 1;
    rays.forEach(({start,target},i) => {
      const t = (state.time + .38 + i*.39) % 1;
      for (let j=0; j<8; j++) {
        const u = (t - j*.038 + 1) % 1;
        const radius = (.023 - j*.0027) * Math.min(1,u*8,(1-u)*8);
        matrix.makeScale(radius,radius,radius).setPosition(pos.lerpVectors(start,target,u));
        mesh.setMatrixAt(i*8+j,matrix);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });
  return (
    <group ref={root}>
      {targets.map((target,i) => (
        <group position={target} key={i}>
          <mesh raycast={ignore} renderOrder={7}>
            <sphereGeometry args={[.083,20,12]} />
            <meshBasicMaterial {...guide} color={colors[i]} opacity={.55} />
          </mesh>
          <mesh raycast={ignore} renderOrder={8} rotation-y={Math.PI/2}>
            <torusGeometry args={[.095,.009,8,32]} />
            <meshBasicMaterial {...guide} color={colors[i]} />
          </mesh>
        </group>
      ))}
      <instancedMesh name="DraGNS signals" ref={pulses} args={[undefined,undefined,rays.length*8]} renderOrder={9}
        frustumCulled={false} raycast={ignore}>
        <icosahedronGeometry args={[1,1]} />
        <meshBasicMaterial {...guide} />
      </instancedMesh>
    </group>
  );
}
