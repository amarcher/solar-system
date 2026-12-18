import { Vector3, type ShaderMaterial } from 'three';
import { useFrame } from '@react-three/fiber';
import { getPlanetPosition, getMoonPosition } from '../../utils/planetPositions';
import type { TideSource } from './tideSource';
import { relativeTide } from './moonReading';
import { useMemo, type RefObject } from 'react';

// In a frame falling with the moon, the leading tidal field is
// GM/r³ (3 n (n·x) - x). Show the two principal values, +2 and -1,
// along and across the Jupiter line. The exaggerated surface determines
// where an arrow starts, never the acceleration it represents.
const vertex = `
uniform float strength;
uniform bool companion;
uniform vec3 direction;
varying vec2 glyph;
varying float span;
varying float axial;
varying float opacity;
void main(){
  vec3 center = modelViewMatrix[3].xyz;
  vec3 eye = normalize(-center);
  float d = length(center);
  vec3 axis = normalize(modelViewMatrix[0].xyz);
  // The globe keeps its Jupiter-aligned ellipsoid. Project the selected
  // field separately, preserving each eye's own tangent to the globe.
  vec3 source = companion ? normalize(mat3(viewMatrix)*direction) : axis;
  vec3 normal = cross(eye,source);
  float side = length(normal);
  normal /= max(.0001,side);
  vec3 outward = position.x*cross(normal,eye)+position.y*normal;
  axial = abs(position.x);
  vec3 across = cross(eye,outward)*(2.*axial-1.);
  float a = length(modelViewMatrix[0].xyz);
  float b = length(modelViewMatrix[1].xyz);
  float radius = pow(a*b*b,1./3.);
  // Tangent to the projected ellipsoid in this direction. If k is
  // the angular slope, (d*k)^2 = xx + 2*k*xz + k^2*zz.
  float u = dot(axis,outward), v = dot(axis,eye);
  float diff = a*a-b*b;
  float xx = b*b+diff*u*u;
  float xz = diff*u*v;
  float denom = max(d*d-b*b-diff*v*v,.000001);
  float k = (xz+sqrt(xz*xz+xx*denom))/denom;
  // Place this diagram at the depth of the reference sphere's limb.
  // Looking straight down the Jupiter line leaves no projected axis.
  float depth = d-radius*radius/d;
  opacity = smoothstep(.12,.38,side)*smoothstep(.023,.08,radius/d);
  float shown = companion ? pow(strength, 1./3.) : strength;
  span = .244 * shown * (1.+axial);
  glyph = vec2(mix(-.04,span+.04,uv.x),.23*(uv.y-.5));
  float distanceOut = .067 + mix(span-glyph.x,glyph.x,axial);
  float edge = max(depth*k,radius*sqrt(max(0.,depth/d)));
  vec3 p = -eye*depth + outward*(edge+radius*distanceOut)+across*radius*glyph.y;
  gl_Position=projectionMatrix*vec4(p,1.);
}`;
const fragment = `
uniform bool companion;
uniform float strength;
varying vec2 glyph;
varying float span;
varying float axial;
varying float opacity;
void main(){
  float end = span-glyph.x;
  float head = min(span*.53,.103);
  float wing = abs(glyph.y);
  float shaft = max(wing-.014,max(-glyph.x,head*.35-end));
  float tip = max((wing-.78*end)*.79,end-head);
  float d = min(shaft,tip);
  float aa = max(.002,.58*fwidth(d));
  float ink = 1.-smoothstep(-aa,aa,d);
  float edge = 1.-smoothstep(.012-aa,.012+aa,d);
  vec3 tint=mix(vec3(.09,.85,1.),vec3(1.,.54,.085),axial);
  if(companion) tint=mix(vec3(.01,.42,.39),vec3(.12,1.,.76),sqrt(strength));
  gl_FragColor=vec4(mix(vec3(.006,.012,.024),tint,ink),opacity*edge*.97);
  #include <colorspace_fragment>
}`;

// One draw for all four arrows. The shader expands the quads in each
// eye's view, keeping the axis and endpoints anchored to the 3D globe.
export function TidalArrows({
  radius,
  ink,
  field,
}: {
  radius: number;
  ink: RefObject<ShaderMaterial | null>;
  field?: TideSource;
}) {
  const geometry = useMemo(() => {
    const xyz = [],
      uv = [];
    for (let i = 0; i < 4; i++) {
      const axis = [0, 0, 0];
      axis[i >> 1] = i % 2 ? -1 : 1;
      for (const corner of [0, 1, 2, 2, 1, 3]) {
        xyz.push(...axis);
        uv.push(corner & 1, corner >> 1);
      }
    }
    return { xyz: new Float32Array(xyz), uv: new Float32Array(uv) };
  }, []);
  const uniforms = useMemo(
    () => ({
      strength: { value: 1 },
      companion: { value: false },
      direction: { value: new Vector3() },
    }),
    [],
  );
  const offsets = useMemo(() => [new Vector3(), new Vector3()], []);
  useFrame(() => {
    updateField(ink.current, field, offsets);
  }, -1.5);
  return (
    <mesh
      name={field ? field.source + ' tidal field' : 'Jupiter tidal field'}
      scale={radius}
      frustumCulled={false}
      raycast={() => {}}
      renderOrder={11}
    >
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[geometry.xyz, 3]} />
        <bufferAttribute attach="attributes-uv" args={[geometry.uv, 2]} />
      </bufferGeometry>
      <shaderMaterial
        ref={ink}
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        transparent
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}

// Resolve both positions after every moon has advanced, before drawing either eye.
function updateField(material: ShaderMaterial | null, field: TideSource | undefined, offsets: Vector3[]) {
  const u = material?.uniforms;
  if (!u) return;
  u.companion.value = !!field;
  if (!field) return;
  const a = getMoonPosition(field.target),
    b = getMoonPosition(field.source),
    center = getPlanetPosition('jupiter');
  if (!a || !b || !center) return;
  u.direction.value.subVectors(b, a).normalize();
  const angle = offsets[0].subVectors(a, center).angleTo(offsets[1].subVectors(b, center));
  u.strength.value = relativeTide(field.target, field.source, angle);
}

// Project at the companion's limb in each eye. Ordinary depth testing
// lets Jupiter hide this marker when the moon passes behind it.
export function TideSourceRing({ radius }: { radius: number }) {
  return (
    <mesh scale={radius} name="Tide source ring" raycast={() => {}} renderOrder={10}>
      <planeGeometry />
      <shaderMaterial
        transparent
        depthWrite={false}
        toneMapped={false}
        vertexShader={`
        varying vec2 p;
        void main(){
          vec3 c=modelViewMatrix[3].xyz;
          float r=length(modelViewMatrix[0].xyz);
          float d=max(length(c),r);
          vec3 n=-c/d;
          vec3 x=normalize(cross(abs(n.y)<.98?vec3(0,1,0):vec3(1,0,0),n));
          p=position.xy*2.9;
          float limb=sqrt(max(0.,1.-r*r/(d*d)));
          vec3 v=c+n*r*r/d+r*limb*(x*p.x+cross(n,x)*p.y);
          gl_Position=projectionMatrix*vec4(v,1.);
        }`}
        fragmentShader={`
        varying vec2 p;
        void main(){
          float r=length(p);
          float width=max(.012,fwidth(r));
          float alpha=1.-smoothstep(.0,width*1.15,abs(r-1.21));
          gl_FragColor=vec4(.08,1.,.76,.83*alpha);
          #include <colorspace_fragment>
        }`}
      />
    </mesh>
  );
}
