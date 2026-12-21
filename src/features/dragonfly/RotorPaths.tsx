import { advanceRotors, movingBlades, shafts } from './rotors';
import type { RotorDrive } from './useRotorDrive';
import { scoutDuration } from './scout';
import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BufferGeometry, Color, Float32BufferAttribute, type Camera, type Mesh, type ShaderMaterial } from 'three';
import { partIds, rotorDiameter } from './parts';

// Blade tracks in the printable model's local metres. The hubs and blade
// planes are fitted to assemblies 7–10. The two colors separate each pair.
// Give the lines a round cross-section so they also read at eye level.
function tracks() {
  const positions: number[] = [],
    colors: number[] = [],
    phases: number[] = [],
    indices: number[] = [];
  const segments = 96,
    sides = 6;
  for (const { x, z, top, side } of shafts) {
    for (const upper of [true, false]) {
      const color = new Color(upper ? '#8effff' : '#ffc666');
      const base = positions.length / 3;
      const y = upper ? top : 0.865;
      for (let i = 0; i < segments; i++) {
        const a = (i * 2 * Math.PI) / segments;
        for (let j = 0; j < sides; j++) {
          const b = (j * 2 * Math.PI) / sides;
          const r = rotorDiameter / 2 + 0.009 * Math.cos(b);
          positions.push(x + r * Math.cos(a), y + 0.009 * Math.sin(b), z + r * Math.sin(a));
          colors.push(color.r, color.g, color.b);
          // One outboard tip per rotor. Mirror the bottom deck so both
          // sweeps can use the same positive motor angle.
          phases.push(side * Math.cos(a), side * (upper ? 1 : -1) * Math.sin(a));
          const here = base + i * sides,
            next = base + ((i + 1) % segments) * sides;
          const k = (j + 1) % sides;
          indices.push(here + j, here + k, next + j, next + j, here + k, next + k);
        }
      }
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('phase', new Float32BufferAttribute(phases, 2));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

export function RotorPaths({
  focus,
  drive,
  eye,
}: {
  drive?: RotorDrive;
  eye?: Camera;
  focus: { value: number };
}) {
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const uniforms = useMemo(() => ({ angle: { value: 0 }, strength: { value: 0 } }), []);
  const geometry = useMemo(() => tracks(), []);
  const state = useRef<{ geometry: BufferGeometry; rotate: ReturnType<typeof movingBlades> } | null>(null);
  useFrame(({ camera, gl }, dt) => {
    const lines = mesh.current!;
    lines.visible = drive?.flight ? drive.traceRotors : focus.value === partIds.rotors;
    const u = lines.material.uniforms;
    u.strength.value = drive?.motion.speed ?? 0;
    const model = lines.parent as Mesh;
    if (!model.visible) return;
    if (!drive) {
      state.current?.rotate?.(0);
      return;
    }
    const { motion, running, paused } = drive;
    if (!running && motion.speed === 0) return;
    if (state.current?.geometry !== model.geometry)
      state.current = { geometry: model.geometry, rotate: movingBlades(model.geometry) };
    if (!state.current.rotate) return;
    if (!paused) {
      const target = drive.flight ? Math.min(1, scoutDuration - drive.flight.seconds) : drive.gentle ? .52 : 1;
      advanceRotors(motion, running, dt, drive.flight?.blur, target);
    }
    state.current.rotate(motion.angle, motion.thrust);
    u.angle.value = motion.angle;
    u.strength.value = motion.speed;
    const listener = eye ?? (gl.xr.isPresenting ? gl.xr.getCamera() : camera);
    model.updateWorldMatrix(true, false);
    if (eye) eye.updateMatrixWorld();
    shafts.forEach(({ x, z }, i) =>
      motion.sources[i]
        .set(x, 1, z)
        .applyMatrix4(model.matrixWorld)
        .applyMatrix4(listener.matrixWorldInverse),
    );
  });
  return (
    <mesh name="Rotor paths" ref={mesh} geometry={geometry} raycast={() => {}} renderOrder={2}>
      <shaderMaterial
        vertexColors transparent depthWrite={false} toneMapped={false}
        uniforms={uniforms}
        vertexShader={`attribute vec2 phase;
          uniform float angle, strength;
          varying vec4 trail;
          void main(){
            float c = cos(angle), s = sin(angle);
            vec2 p = mat2(c,s,-s,c) * phase;
            // Smooth leading bead with a longer, fading wake behind it.
            float bead = smoothstep(.985,1.,p.x);
            float wake = smoothstep(-.3,1.,p.x)*smoothstep(-.22,.1,p.y);
            float light = max(bead, wake);
            trail = vec4(mix(color,vec3(1.),.48*bead*strength),
                         mix(.82,.32+.68*light,strength));
            vec3 tip = position + normal * strength * (.021*bead + .009*wake);
            gl_Position = projectionMatrix*modelViewMatrix*vec4(tip,1.);
          }`}
        fragmentShader={`varying vec4 trail;
          void main(){
            gl_FragColor = trail;
            #include <colorspace_fragment>
          }`}
      />
    </mesh>
  );
}
