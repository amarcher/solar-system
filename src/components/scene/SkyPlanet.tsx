import { useMemo, useRef, type RefObject } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Vector3, type BufferGeometry, type Mesh, type ShaderMaterial } from 'three';
import { planetDisc, type DiscPlanet } from '../../astronomy/telescope';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { usePlanetTexture } from '../../utils/textures';
import { skyBodyColor } from '../../astronomy/skyFinder';
import type { ObserverLocation } from '../../astronomy/types';

const vertex = `
varying vec3 direction;
varying vec2 coord;
varying float facing;
void main(){
  direction=normal;
  coord=uv;
  facing=abs(normalize(mat3(modelViewMatrix)*normal).z);
  gl_Position=projectionMatrix*(modelViewMatrix*vec4(position,1.));
}`;

const fragment = `
varying vec3 direction;
varying vec2 coord;
varying float facing;
uniform sampler2D surfaceMap;
uniform vec3 sunlight,air,tint;
uniform float resolved;
uniform bool venus,mapped;

vec3 clouds(vec3 n) {
  // Soft sweeping streaks, fixed to the globe. No surface relief is
  // visible through the cloud deck in this simulated visible-light view.
  float wave=n.y+.14*n.x*n.y+.022*sin(n.z*9.+n.y*6.);
  float wisps=.035*sin(31.*wave+.68*sin(19.*wave))+.015*sin(94.*wave+n.z*4.);
  return vec3(1.,.894,.688)+wisps*vec3(.38,.83,1.35);
}
void main(){
  vec3 n=normalize(direction);
  float mu=dot(n,sunlight);
  vec3 pigment=venus ? clouds(n) : mapped ? texture2D(surfaceMap,coord).rgb : tint;
  float day=smoothstep(-.014,.014,mu);
  float diffuse=pow(max(0.,mu),venus ? .36 : .6);
  vec3 lit=pigment*(.055+diffuse*(venus ? .84 : 1.16))*day;
  if(venus) lit+=vec3(1.,.93,.76)*.16*pow(1.-clamp(facing,0.,1.),3.)*smoothstep(-.18,.14,mu);
  gl_FragColor=vec4(mix(tint,air+(1.-air)*lit,resolved),1.);
  #include <colorspace_fragment>
}`;

// The parent point marker shrinks as 1/zoom. Cancel that factor once the
// actual disc is resolvable, with a small floor for a legible finder dot.
export function SkyPlanet({
  id,
  sky,
  select,
}: {
  id: DiscPlanet;
  sky: RefObject<Color>;
  select: () => void;
}) {
  const { observer, timeRef } = useAstronomy();
  const texture = usePlanetTexture(id === 'venus' ? '' : id);
  const mesh = useRef<Mesh<BufferGeometry, ShaderMaterial>>(null);
  const sample = useRef<{ ms: number; site: ObserverLocation; frame: ReturnType<typeof planetDisc> }>(null);
  const uniforms = useMemo(
    () => ({
      surfaceMap: { value: null },
      mapped: { value: false },
      venus: { value: id === 'venus' },
      tint: { value: new Color(skyBodyColor(id)) },
      air: { value: new Color() },
      sunlight: { value: new Vector3() },
      resolved: { value: 0 },
    }),
    [id],
  );
  useFrame(({ camera, size }) => {
    const globe = mesh.current;
    const parent = globe?.parent;
    if (!globe || !parent?.visible) return;
    const ms = timeRef.current;
    if (!sample.current || sample.current.site !== observer || Math.abs(ms - sample.current.ms) > 250)
      sample.current = { ms, site: observer, frame: planetDisc(id, new Date(ms), observer) };
    const { radius, orientation, sunlight } = sample.current.frame;
    const distance = parent.position.length();
    const pixels = (size.height * camera.projectionMatrix.elements[5] * radius) / 2;
    const blend = MathUtils.smoothstep(pixels, 3, 10);
    const apparent = MathUtils.lerp(1, distance * radius * camera.zoom, blend);
    globe.scale.setScalar(apparent);
    globe.quaternion.copy(orientation);
    const u = globe.material.uniforms;
    u.air.value.copy(sky.current);
    u.sunlight.value.copy(sunlight).applyQuaternion(globe.quaternion.clone().invert());
    u.surfaceMap.value = texture;
    u.mapped.value = !!texture;
    u.resolved.value = blend;
  }, -0.5);
  return (
    <mesh
      ref={mesh}
      name={'Telescope ' + id}
      onClick={(event) => {
        event.stopPropagation();
        select();
      }}
    >
      <sphereGeometry args={[1, 128, 80]} />
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={vertex}
        fragmentShader={fragment}
        toneMapped={false}
      />
    </mesh>
  );
}
