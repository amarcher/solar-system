import { WorldHold } from '../../features/pilot/worldHold';
import { useContext, useRef, type RefObject } from 'react';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import type { Group, Mesh, SphereGeometry } from 'three';
import { MoonSizing, LabelLayout } from './labelLayout';

// Scale only the visual group, never the orbital frame. The same projection
// drives the label clearance, the visible moon and its invisible tap target.
export function useMoonTarget(id: string, group: RefObject<Group | null>, radius: number) {
  const sizing = useContext(MoonSizing);
  const side = useContext(LabelLayout).get(id);
  const pad = useRef<Mesh<SphereGeometry>>(null);
  useFrame(() => {
    const body = sizing?.get(id);
    group.current?.scale.setScalar(body?.scale ?? 1);
    if (pad.current) {
      const base = pad.current.geometry.parameters.radius;
      const reach = body ? radius * Math.max(1 + 4 / body.pixels, 22 / body.pixels) : base;
      pad.current.scale.setScalar(body?.blocked ? 0 : reach / base);
    }
  }, -0.1);
  const hold = useContext(WorldHold);
  const indicate = sizing ? (e: ThreeEvent<PointerEvent>) => {
    if (e.intersections[0]?.object !== e.object || (e.type === 'pointermove' && e.buttons)) return;
    if (sizing.get(id)?.blocked) return;
    if (e.type === 'pointerdown') hold?.(id, e.nativeEvent);
    sizing.indicate(id, e.pointerType === 'touch' ? 700 : 900);
  } : undefined;
  const leave = () => sizing?.leave(id);
  const labelEvents = sizing ? {
    onPointerDown: (e: React.PointerEvent) => hold?.(id, e.nativeEvent),
    onPointerEnter: () => sizing.indicate(id, 900),
    onPointerLeave: leave,
    onFocus: () => sizing.indicate(id, 1400),
    onBlur: leave,
  } : {};
  return { pad, side, active: !!sizing, indicate, leave, labelEvents };
}
