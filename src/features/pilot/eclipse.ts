import { lensName, type Lens } from './optics';
import { MathUtils, Vector3 } from 'three';
import type { Aim } from './model';
import { peakBody } from './peak';
import { floorSite } from './tycho';
import { loadedEngine } from '../../astronomy/AstronomyService';
import { datedAim, tychoSky } from './tychoSky';

export const eclipseStart = Date.parse('2025-03-14T03:50:00Z');
// Keep the entire disk in view through final penumbral exit at about 10 UTC.
export const eclipseEnd = Date.parse('2025-03-14T10:10:00Z');
export const eclipseRate = 600;
// A narrow field from the floor cannot fit both the 45°-high eclipse
// and the skyline. Use an actual NAC sample on the massif for that shot.
const slope = peakBody(1228, 4654, new Vector3());
export const lenses = {
  wide: { pitch: 16, field: 96, site: floorSite },
  natural: { pitch: 26.5, field: 50, site: floorSite },
  telephoto: { pitch: 41.55, field: 12, site: slope },
  telescope: { pitch: 16, field: 5, site: floorSite },
};
export type EclipseLens = Lens;
export function eclipsePhase(time: number, lens: EclipseLens) {
  const { sunlight } = tychoSky(loadedEngine(), time, lenses[lens].site);
  return sunlight === 0 ? 'Totality' : sunlight === 1 ? 'Full sunlight' : 'Partial eclipse';
}

export function readLens(query: URLSearchParams): EclipseLens {
  const lens = lensName(query.get('lens'));
  if (lens) return lens;
  return query.get('framing') === 'crater' ? 'wide' : 'telescope';
}
export function eclipseAim(lens: EclipseLens = 'telescope'): Aim {
  const { site, field } = lenses[lens];
  return { ...datedAim(false, site), eclipse: lens, yaw: 0, pitch: 0, zoom: field / 96 };
}

// Relative zoom keeps the selected observation site. As the field narrows,
// lift the original composition towards Earth's mid-eclipse elevation.
// This offset depends only on magnification, never the running clock.
export function frameEclipse(aim: Aim) {
  if (!aim.eclipse || aim.manual || aim.eclipse === 'telescope') return;
  const base = lenses[aim.eclipse];
  const ratio = Math.min(1, (96 * aim.zoom) / base.field);
  aim.pitch = MathUtils.degToRad((44.75 - base.pitch) * (1 - ratio));
}

// Keep a minimum horizontal field for the moving disks on narrow screens.
export function eclipseField(lens: EclipseLens, aspect: number) {
  if (lens === 'wide' || lens === 'telescope') return 96 / Math.min(1, aspect);
  return 96 * Math.max(1, 4.6 / (lenses[lens].field * aspect));
}

// Zooming into the floor must never turn solar tracking back on. In the
// telescope, ease tracking out as we pull back to include the landscape.
export function eclipseBearing(aim: Aim, sun: { azimuth: number; altitude: number }, zoom = aim.zoom) {
  const tracking = aim.eclipse === 'telescope' ? 1 - MathUtils.smoothstep(zoom, 0.15, 0.4) : 0;
  return {
    yaw: -MathUtils.degToRad(MathUtils.lerp(20, sun.azimuth, tracking)),
    pitch: MathUtils.degToRad(MathUtils.lerp(lenses[aim.eclipse ?? 'wide'].pitch, sun.altitude, tracking)),
  };
}

// A single tangent plane in Earth radii keeps the solar photosphere and
// its glare behind the same occulting edge. The air glow is illustrative.
export const eclipseFragment = `
varying vec2 tex;
uniform vec2 sunCenter;
uniform float sunRadius, sunlight, earthTan;
uniform mat4 earthFromDisc;
uniform sampler2D nightMap;
void main() {
  vec2 p=(tex-.5)*12.;
  float r=length(p), d=length(p-sunCenter);
  float aa=max(.0001,.5*fwidth(r));
  float edge=abs(r-1.);
  float outside=smoothstep(1.-aa,1.+aa,r);
  float disk=1.-smoothstep(sunRadius-aa,sunRadius+aa,d);
  float mu=sqrt(max(0.,1.-pow(d/sunRadius,2.)));
  float glare=pow(sunlight,.45)*(.59*exp(-6.*max(d-sunRadius,0.))+.12*exp(-2.*d));
  vec3 sun=vec3(1.,.91,.69)*(disk*(.72+.32*mu)+glare);
  float a=atan(p.y,p.x);
  float air=.86+.07*sin(13.*a+sin(17.*a))+.05*sin(49.*a)+.02*sin(143.*a);
  float alignment=dot(p/max(r,.001),sunCenter);
  float strength=(1.-smoothstep(.72,1.48,length(sunCenter)))*air;
  float light=strength*clamp(.72+alignment*1.25,.09,1.55);
  float line=exp(-edge/max(.006,aa)) * min(1.,.014/aa);
  vec3 ring=vec3(1.,.18,.032)*light*(.46*exp(-edge*32.)+.18*exp(-edge*6.))
           +vec3(1.,.55,.18)*line*light*1.65;
  // A faint backlit limb leads into the bright ring during ingress.
  ring += vec3(.35,.20,.095)*line*sunlight*max(0.,alignment)*.42;
  float fade=1.-smoothstep(4.,5.9,r);
  // Intersect a ray through the tangent plane with the near hemisphere.
  // The Earth-fixed frame follows sidereal rotation. Keep derivatives
  // continuous at the map seam so city lights don't streak across it.
  vec3 ray=normalize(vec3(p*earthTan,-1.));
  vec3 nearest=vec3(p,dot(p,p)*earthTan)*sqrt(1.+earthTan*earthTan)*ray.z*ray.z;
  vec3 normal=normalize(nearest-ray*sqrt(max(0.,1.-dot(nearest,nearest))));
  vec3 n=(earthFromDisc*vec4(normal,0.)).xyz;
  vec2 uv=vec2(.5+atan(-n.z,n.x)*.159154943,.5+asin(clamp(n.y,-1.,1.))*.318309886);
  vec2 dx=dFdx(uv),dy=dFdy(uv);
  dx.x-=floor(dx.x+.5);
  dy.x-=floor(dy.x+.5);
  float lights=textureGrad(nightMap,uv,dx,dy).r;
  vec3 night=vec3(1.,.47,.17)*pow(lights,.62)*(1.-smoothstep(.88,1.,r))*(.025+.82*strength*(1.-sunlight));
  gl_FragColor=vec4(sun*outside+ring+night,fade);
}`;
