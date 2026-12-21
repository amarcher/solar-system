import type {RotorDrive} from '../features/dragonfly/useRotorDrive';
import { DetectorPath } from '../features/dragonfly/DetectorPath';
import { SamplePath } from '../features/dragonfly/SamplePath';
import { RotorPaths } from '../features/dragonfly/RotorPaths';
import { partIds, type CraftPart } from '../features/dragonfly/parts';
import { roomFinish } from '../features/dragonfly/finish';
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef, useMemo } from 'react';
import { Object3D, DoubleSide, type Group, type Mesh } from 'three';
import {orientCraft, type RoomCraft, type CraftStatus} from './rotorcraft';

// Keep the miniature in XR reference-space metres. The geometry carries
// baked ambient occlusion and illustrative linear vertex reflectances.
export function RoomDragonfly({
  craft, drive,sound,
  part,
  report,
}: {
  craft: RoomCraft;
  drive:RotorDrive;
  sound?:(hidden:boolean,motion:RotorDrive['motion'])=>void;
  part?: CraftPart;
  report: (status: CraftStatus) => void;
}) {
  const focus = useMemo(() => ({value: 0}), []);
  const lightTarget = useMemo(() => new Object3D(), []);
  const rig = useRef<Group>(null);
  const mesh = useRef<Mesh>(null);
  useEffect(() => {
    const target = mesh.current!;
    let active = true;
    const controller = new AbortController();
    Promise.all([
      import('three/examples/jsm/loaders/GLTFLoader.js'),
      fetch('/models/dragonfly.glb', { signal: controller.signal }).then((r) => {
        if (!r.ok) throw Error('Model unavailable');
        return r.arrayBuffer();
      }),
    ])
      .then(([{ GLTFLoader }, bytes]) => new GLTFLoader().parseAsync(bytes, ''))
      .then((asset) => {
        const body = asset.scene.children[0] as Mesh;
        if (!Array.isArray(body.material)) body.material.dispose();
        if (!active) {
          body.geometry.dispose();
          return;
        }
        target.geometry.dispose();
        target.geometry = body.geometry;
        target.visible = true;
        report('ready');
      })
      .catch(() => {
        if (active) report('failed');
      });
    return () => {
      active = false;
      controller.abort();
      target.geometry.dispose();
    };
  }, [report]);
  useFrame(({gl}) => {
    sound?.(gl.xr.getSession()?.visibilityState!=='visible',drive.motion);
    focus.value = part ? partIds[part] : 0;
    const g = rig.current!;
    g.position.copy(craft.anchor);
    orientCraft(g, craft);
    g.scale.setScalar(0.195 * craft.zoom);
  });
  // Explicit targets share the XR origin with the lights. World zero
  // can be at the Sun, very far from the viewer when focused on Titan.
  return (
    <>
      <primitive object={lightTarget} />
      <ambientLight intensity={2.1} color="#e6ecff" />
      <directionalLight target={lightTarget} position={[3, 5, 3]} intensity={3.8} color="#ffefd4" />
      <directionalLight target={lightTarget} position={[-3, 1, -4]} intensity={4.5} color="#bddfff" />
      <group
        ref={rig}
        name="Dragonfly miniature"
        position={craft.anchor}
        scale={0.195 * craft.zoom}
      >
        <mesh ref={mesh} name="Room rotorcraft" visible={false} position-y={-0.8}>
          {drive.sampling && <SamplePath paused={drive.paused} />}
          {drive.detecting && <DetectorPath paused={drive.paused} />}
          <RotorPaths drive={drive} focus={focus} />
          <meshStandardMaterial onBeforeCompile={shader => roomFinish(focus,shader)} vertexColors side={DoubleSide} metalness={0.24} roughness={0.49} />
        </mesh>
      </group>
    </>
  );
}
