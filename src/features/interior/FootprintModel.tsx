import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, DoubleSide, Mesh, ShaderMaterial, Vector3 } from 'three';
import { usePlanetTexture } from '../../utils/textures';
import { flattening } from './field';
import { colors, type Satellite } from './footprint';
import type { JupiterSection } from './jupiter';

// A camera-facing strip per hemisphere. Expand after transforming to
// view space so each eye sees a continuous thread even from the side.
const vertex = `
uniform vec3 axis, radial;
uniform float latitude,shell,hemisphere;
varying vec2 along;
vec3 pointAt(float a){
 float c=cos(a), r=shell*c*c;
 return (radial*c+axis*sin(a))*(r>1.?1.+.41*log(r):r);
}
void main(){
 along=vec2(uv.x,2.*uv.y-1.);
 float a=mix(latitude,hemisphere*acos(sqrt(.93/shell)),along.x);
 vec4 view=modelViewMatrix*vec4(pointAt(a),1.);
 vec3 tangent=mat3(modelViewMatrix)*(pointAt(a+.001)-pointAt(a-.001));
 vec3 side=normalize(cross(tangent,view.xyz));
 view.xyz+=side*along.y*.027*length(modelViewMatrix[0].xyz);
 gl_Position=projectionMatrix*view;
}`;
const fragment = `
uniform float seconds;
uniform vec3 tint;
varying vec2 along;
void main(){
 float d=along.y*along.y;
 float pulse=fract(seconds*.74-along.x*2.);
 float hot=exp(-9.*pulse)*smoothstep(0.,.04,pulse);
 float halo=exp(-4.*d);
 vec3 col=tint*(halo*.22+exp(-75.*d));
 col+=mix(tint,vec3(1.),.36)*hot*halo*2.;
 gl_FragColor=vec4(col,1.);
 #include <colorspace_fragment>
}`;
const rock = `
varying vec2 st;
varying vec3 n;
void main(){
 st=uv;
 n=normal;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const shade = `
varying vec2 st;
varying vec3 n;
uniform sampler2D surface;
uniform bool ready;
void main(){
 vec3 albedo=ready?texture2D(surface,st).rgb:vec3(.68,.55,.35);
 float light=max(0.,dot(normalize(n),normalize(vec3(-.5,.46,.71))));
 gl_FragColor=vec4(albedo*(.09+light*1.34),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`;
export function Footprint({
  model,
  id,
  press,
}: {
  model: JupiterSection;
  id: Satellite;
  press?: (id: Satellite) => void;
}) {
  const texture = usePlanetTexture(id);
  const globe = useRef<Mesh>(null);
  const top = useRef<ShaderMaterial>(null),
    bottom = useRef<ShaderMaterial>(null);
  const paths = useMemo(
    () =>
      [1, -1].map((hemisphere) => ({
        tint: { value: new Color(colors[id]) },
        hemisphere: { value: hemisphere },
        axis: { value: new Vector3() },
        radial: { value: new Vector3() },
        latitude: { value: 0 },
        shell: { value: 6 },
        seconds: { value: 0 },
      })),
    [id],
  );
  const moon = useMemo(() => ({ surface: { value: null }, ready: { value: false } }), []);
  useFrame(() => {
    const path = model.paths?.[id];
    if (!path) return;
    globe.current!.position.copy(path.moon);
    const material = globe.current!.material as ShaderMaterial;
    material.uniforms.surface.value = texture;
    material.uniforms.ready.value = !!texture;
    for (const ref of [top, bottom]) {
      const u = ref.current!.uniforms;
      u.axis.value.copy(path.axis);
      u.radial.value.copy(path.radial);
      u.latitude.value = path.latitude;
      u.shell.value = path.shell;
      u.seconds.value = model.seconds - model.started;
    }
  });
  return (
    <group scale-y={1 / flattening} name="Auroral footprints">
      <mesh
        ref={globe}
        name={id}
        onPointerDown={(e) => {
          e.stopPropagation();
          press?.(id);
        }}
      >
        <sphereGeometry args={[0.105, 48, 32]} />
        <shaderMaterial uniforms={moon} vertexShader={rock} fragmentShader={shade} />
      </mesh>
      {paths.map((u, i) => (
        <mesh key={i} frustumCulled={false} raycast={() => {}}>
          <planeGeometry args={[1, 1, 96, 1]} />
          <shaderMaterial
            ref={i ? bottom : top}
            vertexShader={vertex}
            fragmentShader={fragment}
            uniforms={u}
            blending={AdditiveBlending}
            transparent
            depthWrite={false}
            side={DoubleSide}
            forceSinglePass
          />
        </mesh>
      ))}
    </group>
  );
}
