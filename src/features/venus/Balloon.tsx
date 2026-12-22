import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import type { Group, Mesh } from 'three';
import { gasVolume, type Descent } from './descent';

// The camera can move around the probe. Use the same kilometre depth
// convention as the Venera terrain, including in the scaled XR scene.
const vertex = `
uniform float metersPerUnit;
varying vec3 viewRay, face, local;
void main() {
  vec4 mv=modelViewMatrix*vec4(position,1.);
  viewRay=-mv.xyz;
  face=normalMatrix*normal;
  local=position;
  gl_Position=projectionMatrix*mv;
  float meters=length(mv.xyz)*metersPerUnit;
  gl_Position.z=gl_Position.w*(.91+.005*log(1.+meters*10.));
}`;

const membrane = `
varying vec3 viewRay, face, local;
uniform bool thermal;
void main(){
 vec3 n=normalize(face), v=normalize(viewRay);
 float rim=1.-max(0.,dot(n,v));
 vec3 r=reflect(-v,n);
 float key=max(0.,dot(n,normalize(vec3(-.53,.76,.41))));
 vec3 base=thermal?vec3(.97,.255,.16):vec3(.055,.67,.92);
 vec3 color=base*(.23+.65*key+.19*pow(rim,2.));
 color+=vec3(.13,.07,.02)*smoothstep(-.2,.25,r.y);
 color+=base*.33*exp(-7.*length(n.xy-vec2(.42,-.63)));
 vec3 h=normalize(vec3(-.51,.72,.36));
 float spec=max(0.,dot(r,h));
 color+=vec3(1.,.93,.82)*(.7*pow(spec,68.)+.22*pow(spec,9.));
 color+=vec3(.9,.96,1.)*pow(rim,3.)*.87;
 float seam=abs(local.y);
 color*=1.-.18*(1.-smoothstep(.002,.006+fwidth(seam),seam));
 gl_FragColor=vec4(color,1.);
}`;

// A sparse reference shell lets the visitor compare diameters in depth.
const reference = `
varying vec3 viewRay, face, local;
void main(){
 vec3 n=normalize(face), v=normalize(viewRay);
 float edge=abs(dot(n,v));
 vec3 p=normalize(local);
 float a=atan(p.x,p.y);
 float ticks=smoothstep(-.28,.12,cos(48.*a));
 float line=1.-smoothstep(.09,.18,edge);
 vec3 grid=abs(p);
 float guides=min(grid.y,min(grid.x,grid.z));
 float meridian=1.-smoothstep(.001,.006+fwidth(guides),guides);
 float alpha=.19*meridian+.9*line*ticks;
 gl_FragColor=vec4(vec3(.86,.96,1.),alpha);
}`;

export function Balloon({ model, xr }: { model: Descent; xr: boolean }) {
  const uniforms = useMemo(() => ({ metersPerUnit: { value: 1 }, thermal: { value: false } }), []);
  const mount = useRef<Group>(null);
  const gas = useRef<Mesh>(null);
  useFrame(({ size }) => {
    Object.assign(uniforms.thermal, { value: model.thermal });
    Object.assign(uniforms.metersPerUnit, { value: xr && !model.room ? 1 : 1000 });
    const ratio = Math.cbrt(gasVolume(model.height, model.thermal));
    // Keep both spheres in the same frame when scrubbing into thinner air.
    const fit = xr ? 1 : Math.min(1, (size.width / size.height) * 1.53);
    const radius = (0.42 * fit) / Math.max(1, ratio);
    mount.current!.scale.setScalar(radius * 0.001);
    gas.current!.scale.setScalar(ratio);
  });
  return (
    <group
      ref={mount}
      position={[0, xr && !model.room ? 0.00018 : -0.00032, -0.00162]}
      name="Venus pressure experiment"
    >
      <mesh ref={gas} name="Venus gas volume" raycast={() => {}}>
        <sphereGeometry args={[1, 80, 48]} />
        <shaderMaterial uniforms={uniforms} vertexShader={vertex} fragmentShader={membrane} />
      </mesh>
      <mesh scale={1.003} name="Venus reference volume" raycast={() => {}}>
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial
          uniforms={uniforms}
          transparent
          depthTest={false}
          depthWrite={false}
          vertexShader={vertex}
          fragmentShader={reference}
        />
      </mesh>
    </group>
  );
}
