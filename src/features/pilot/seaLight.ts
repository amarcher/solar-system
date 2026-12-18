// Local scene axes. A flat patch reflects the solar ray across the
// horizontal plane. The animated normals spread the glint around it.
export const seaSun = [-0.26, 0.24, -0.94] as const;
const [east, up, south] = seaSun;
export const reflectionYaw = Math.atan2(-east, -south);
export const reflectionPitch = -Math.atan2(up, Math.hypot(east, south));
