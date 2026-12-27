import {
  AdditiveBlending,
  DoubleSide,
  InstancedBufferAttribute,
  InstancedBufferGeometry,
  PlaneGeometry,
  ShaderMaterial,
  Vector3,
} from 'three';
import { useMemo, useRef, useEffect } from 'react';
import { useFrame } from '@react-three/fiber';
import { sources } from './flight';
import type { Plumes } from './model';

// Subpixel dust scatters against the dark sky. Cross sections taper
// toward the mapped vent. Looking down a jet hides the ribbon edge.
function fans() {
  const base = new PlaneGeometry(2, 1, 1, 28);
  const result = new InstancedBufferGeometry();
  result.setIndex(base.index);
  result.setAttribute('position', base.attributes.position);
  const start: number[] = [],
    aim: number[] = [],
    style: number[] = [];
  for (const [i, n] of sources.entries()) {
    const a = i * 19.352,
      s = Math.sin(i * 32.41) * 0.165;
    const dir = n
      .clone()
      .addScaledVector(new Vector3(Math.cos(a), 0, Math.sin(a)), s)
      .normalize();
    start.push(...n.toArray());
    aim.push(...dir.toArray());
    style.push(
      0.225 + 0.13 * Math.sin(i * 41),
      0.63 + 0.36 * Math.cos(i * 43.37),
      1.3 + 0.63 * Math.sin(i * 15.19),
      i * 11.37,
    );
  }
  result.setAttribute('origin', new InstancedBufferAttribute(new Float32Array(start), 3));
  result.setAttribute('axis', new InstancedBufferAttribute(new Float32Array(aim), 3));
  result.setAttribute('params', new InstancedBufferAttribute(new Float32Array(style), 4));
  result.instanceCount = sources.length;
  return result;
}
const vertex = `
attribute vec3 origin,axis;
attribute vec4 params;
varying vec4 jet;
varying float strength,spread;
void main(){
 vec3 localEye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
 vec3 ray=normalize(localEye-origin);
 vec3 span=cross(axis,ray);
 float sine=length(span);
 float h=pow(position.y+.5,1.6)*params.z;
 // Interpolate the physical offset before dividing by the local width.
 // Interpolating a normalized coordinate bent each filament diagonally
 // across every triangle of the widening fan.
 float width=.006+params.x*h;
 float offset=position.x*width;
 vec3 at=origin+axis*h+span/max(.001,sine)*offset;
 jet=vec4(offset,h,h/params.z,params.w);
 spread=width;
 strength=params.y*smoothstep(.02,.5,sine)*smoothstep(.003,.09,length(localEye-at));
 gl_Position=projectionMatrix*modelViewMatrix*vec4(at,1.);
}`;
const fragment = `
varying vec4 jet;
varying float strength,spread;
uniform float elapsed,fade;
void main(){
 float h=jet.y,t=elapsed*.75;
 float w=jet.x/spread;
 float body=exp(-4.2*w*w)*.58+.42*exp(-36.*w*w);
 // Keep the spray radial. Patches of denser dust travel out of the vent.
 float detail=1.-smoothstep(.018,.125,fwidth(w));
 float bands=1.+detail*(.16*sin(19.*w+jet.w)+.10*cos(43.*w-jet.w));
 bands*=1.+.13*sin(14.*h-t+jet.w)+.055*cos(31.*h-2.2*t-jet.w);
 float depth=exp(-h*2.85)*(1.-smoothstep(.52,1.,jet.z));
 float a=body*depth*strength*bands*fade*smoothstep(.0,.0015,h);
 gl_FragColor=vec4(.67,.863,1.,a);
}`;
export function Curtains({ model }: { model: Plumes }) {
  const g = useMemo(() => fans(), []);
  useEffect(() => () => g.dispose(), [g]);
  const mat = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ elapsed: { value: 0 }, fade: { value: 1 } }), []);
  useFrame(() => {
    mat.current!.uniforms.elapsed.value = model.time;
    mat.current!.uniforms.fade.value = model.compare
      ? 0.22
      : model.view === 'pole'
        ? 0.13
        : 0.59 - 0.28 * model.blend;
  });
  return (
    <mesh name="Enceladus plume curtains" geometry={g} frustumCulled={false} raycast={() => {}}>
      <shaderMaterial
        ref={mat}
        vertexShader={vertex}
        fragmentShader={fragment}
        side={DoubleSide}
        forceSinglePass
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        uniforms={uniforms}
      />
    </mesh>
  );
}
