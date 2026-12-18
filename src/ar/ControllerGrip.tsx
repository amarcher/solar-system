import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { XRControllerModel, useXRInputSourceStateContext } from '@react-three/xr';
import { Material, Mesh, Quaternion, Vector3, type Object3D } from 'three';

// Only fade the physical grip. The target ray and the scene's aiming dot
// remain live, so a stationary controller can still select a passing moon.
export function ControllerGrip() {
  const { inputSource } = useXRInputSourceStateContext('controller');
  const motion = useRef({
    position: new Vector3(), sample: new Quaternion(), orientation: new Quaternion(), tracked: false, idle: 0, opacity: 1,
  });
  const grip = useRef<Object3D | null>(null);
  const materials = useMemo(() => new Map<Material, number>(), []);
  const attach = useCallback((model: Object3D | null) => {
    if (!model) return;
    grip.current = model;
    motion.current.tracked = false;
    const originalName = model.name;
    model.name = 'Controller grip ' + inputSource.handedness;
    const original = new Map<Mesh, Material | Material[]>();
    const copy = (material: Material) => {
      const local = material.clone();
      local.transparent = true;
      materials.set(local, local.opacity);
      return local;
    };
    // XR caches controller models. Never adjust shared GLTF materials.
    model.traverse(child => {
      if (!(child instanceof Mesh)) return;
      original.set(child, child.material);
      child.material = Array.isArray(child.material) ? child.material.map(copy) : copy(child.material);
    });
    return () => {
      grip.current = null;
      model.visible = true;
      model.name = originalName;
      original.forEach((material, mesh) => { mesh.material = material; });
      materials.forEach((_, material) => material.dispose());
      materials.clear();
    };
  }, [materials, inputSource]);

  useFrame(({gl}, delta, frame) => {
    const model = grip.current;
    const space = gl.xr.getReferenceSpace();
    if (!model || !space || !frame || !inputSource.gripSpace) return;
    // Measure in metres relative to the room. Zoom, head motion and the
    // orbital simulation must not wake a controller resting on a desk.
    const last = motion.current;
    const pose = frame.getPose(inputSource.gripSpace, space);
    if (!pose) { last.tracked = false; return; }
    const {position, orientation} = pose.transform;
    const active = !last.tracked || inputSource.gamepad?.buttons.some(button => button.pressed)
      || last.position.distanceToSquared(position) > .025 ** 2
      || Math.abs(last.orientation.dot(last.sample.copy(orientation))) < Math.cos(4 * Math.PI / 180);
    if (active) {
      last.position.copy(position);
      last.orientation.copy(orientation);
      last.tracked = true;
      last.idle = 0;
    } else last.idle += delta;
    const show = last.idle < 1.2;
    if (!show && !model.visible) return;
    last.opacity = show ? Math.min(1, last.opacity + delta / .12) : Math.max(0, last.opacity - delta / .45);
    model.visible = last.opacity > 0;
    materials.forEach((opacity, material) => { material.opacity = opacity * last.opacity; });
  });
  return <XRControllerModel ref={attach} />;
}
