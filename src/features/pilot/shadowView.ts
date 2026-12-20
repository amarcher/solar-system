import { MathUtils, Matrix3, Matrix4, Quaternion, Vector3 } from 'three';
import { loadedEngine } from '../../astronomy/AstronomyService';
import { eclipseStart, eclipseEnd } from './eclipse';
import { earthCone } from '../../astronomy/telescope';

export type ShadowPerspective = 'space' | 'earth';
export function shadowView(window?: { start: number; end: number }) {
  return {
    perspective: 'space' as ShadowPerspective,
    roll: 0,
    earth: [0, 0, 0],
    moon: [0, 0, 0],
    // A restored Orrery date can reach the renderer one frame before
    // the eclipse layer unmounts. Never evaluate it as this replay.
    instant(ms: number) {
      return MathUtils.clamp(ms, window?.start ?? eclipseStart, window?.end ?? eclipseEnd);
    },
    turn(angle: number) {
      this.roll = angle;
    },
  };
}
export type ShadowView = ReturnType<typeof shadowView>;
export function readShadow(search: string) {
  const q = new URLSearchParams(search);
  const side = q.get('shadow');
  if (
    q.get('scene') !== 'eclipse' ||
    q.getAll('shadow').length !== 1 ||
    (side !== 'space' && side !== 'earth')
  )
    return;
  const view = shadowView();
  view.perspective = side;
  const angle = Number(q.get('roll'));
  if (Number.isFinite(angle) && Math.abs(angle) <= Math.PI + 0.00001) view.turn(angle);
  return view;
}
export function shadowLink(link: string | undefined, view?: ShadowView) {
  if (!link || !view) return link;
  const url = new URL(link);
  url.searchParams.set('shadow', view.perspective);
  if (view.roll)
    url.searchParams.set('roll', Math.atan2(Math.sin(view.roll), Math.cos(view.roll)).toFixed(6));
  return url.href;
}

const vec = ({ x, y, z }: { x: number; y: number; z: number }) => new Vector3(x, y, z);
const cross = (a: Vector3, b: Vector3) => new Vector3().crossVectors(a, b).normalize();

// EQJ geometry in lunar radii. Shorten only the axial Earth–Moon gap.
// The cross section, lateral motion and relative diameters keep one scale.
export function shadowGeometry(ms: number) {
  const a = loadedEngine();
  const date = new Date(ms);
  const moon = vec(a.GeoMoon(date));
  const sun = vec(a.GeoVector(a.Body.Sun, date, true));
  const cone = earthCone(sun.clone(), moon.clone(), a.KM_PER_AU, new Quaternion(), true)!;
  const pole = a.RotationAxis(a.Body.Moon, date);
  const north = vec(pole.north);
  const prime = new Vector3(-north.y, north.x, 0)
    .normalize()
    .applyAxisAngle(north, MathUtils.degToRad(pole.spin % 360));
  const lunar = new Matrix3().setFromMatrix4(new Matrix4().makeBasis(prime, north, cross(prime, north)));
  const eq = a.Rotation_EQD_EQJ(date).rot;
  const polar = new Vector3().fromArray(eq[2]);
  const greenwich = new Vector3()
    .fromArray(eq[0])
    .applyAxisAngle(polar, MathUtils.degToRad(15 * a.SiderealTime(date)));
  const earth = new Matrix3().setFromMatrix4(
    new Matrix4().makeBasis(greenwich, polar, cross(greenwich, polar)),
  );
  const motion = vec(a.GeoMoon(new Date(ms + 60000))).sub(moon);
  return { ...cone, lunar, earth, towardEarth: moon.normalize().negate(), motion };
}
export type Geometry = ReturnType<typeof shadowGeometry>;
export function shadowPhase({ offset, inner, outer }: Geometry) {
  const d = offset.length();
  return d <= inner - 1
    ? 'Totality'
    : d < inner + 1
      ? 'Partial eclipse'
      : d < outer + 1
        ? 'Penumbral eclipse'
        : 'Full sunlight';
}

export function shadowBasis(g: Geometry, view: ShadowView, portrait: boolean) {
  const away = g.axis.clone().negate();
  if (view.perspective === 'earth') {
    const front = g.towardEarth;
    const right = cross(new Vector3(0, 0, 1), front);
    return new Matrix3().setFromMatrix4(new Matrix4().makeBasis(right, cross(front, right), front));
  }
  const up = g.motion.clone().projectOnPlane(away).normalize().applyAxisAngle(away, view.roll);
  const right = away.clone().applyAxisAngle(up, 0.51);
  const front = cross(right, up);
  return new Matrix3().setFromMatrix4(
    new Matrix4().makeBasis(portrait ? up : right, portrait ? right.negate() : up, front),
  );
}
export const shadowBrief =
  'The Moon crosses Earth’s shadow. The amber rim bounds the umbra where Earth hides the whole Sun. The wider blue rim bounds the penumbra. In the side view the distance along the Sun–Earth line is shortened. The widths at the Moon and its path across the shadow use a common scale. Copper tones and shadow guides are illustrative.';
export function shadowRequest(message: string) {
  const s = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:you|we|i) )?(?:please )?/, '');
  if (
    /^(?:show(?: me| us)?|see|watch|view) (?:the |this |that |the same )?(?:earth['’]s shadow|shadow cone|(?:lunar )?eclipse from space|eclipse geometry|shadow from space)$/.test(
      s,
    )
  )
    return 'space';
  if (
    /^(?:show(?: me| us)?|watch|see|view) (?:the |this |that |the same )?(?:moon|(?:lunar )?eclipse|it) from earth$/.test(
      s,
    )
  )
    return 'earth';
  if (
    /^(?:(?:go |take me )?back to (?:the )?(?:moon|tycho|crater floor)|(?:show(?: me)?|watch|see) (?:this |the )?eclipse from (?:the moon|tycho))$/.test(
      s,
    )
  )
    return 'tycho';
}
