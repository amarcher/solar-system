import { useFrame } from '@react-three/fiber';
import { useRef } from 'react';
import { AdditiveBlending, DoubleSide, type ShaderMaterial } from 'three';
import { spin } from './footprint';
import { tilt, flattening } from './field';
import type { JupiterSection } from './jupiter';

// A folded sheet over each pole. Rotate its magnetic frame with FluxPath.
// Intersect the oblate surface before raising the luminous filaments.
// Oval shape and height are illustrative. Neither encodes a measurement.
const vertex = `
uniform float phase, seconds, signY;
varying vec2 curtain;
void main(){
 float a=uv.x*6.2831853, h=uv.y;
 float r=.179+.017*sin(3.*a+.4)+.009*sin(7.*a+seconds*.21)
        +.003*sin(19.*a+seconds*.37)+.002*sin(41.*a-seconds*.43);
 float theta=r*(1.+.16*h);
 float u=sin(theta)*cos(a), v=signY*cos(theta), w=sin(theta)*sin(a);
 vec3 p=vec3(u*cos(${tilt})-v*sin(${tilt}),u*sin(${tilt})+v*cos(${tilt}),w);
 p.xz=mat2(cos(phase),sin(phase),-sin(phase),cos(phase))*p.xz;
 p.y/=${flattening};
 p=normalize(p)*(1.001+.081*h);
 curtain=vec2(a,h);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`;

const fragment = `
uniform float seconds, amount;
varying vec2 curtain;
void main(){
 float a=curtain.x, h=curtain.y;
 float folds=sin(a*8.+.47*seconds)+.34*sin(17.*a-.29*seconds);
 float rays=.5+.5*sin(a*118.+folds*7.+.42*seconds);
 rays=mix(rays,.5,smoothstep(.012,.045,fwidth(a)));
 float wave=.61+.29*sin(3.*a+.43*seconds)+.1*cos(9.*a-.52*seconds);
 float thin=exp(-h*23.);
 float glow=exp(-h*(3.8-1.7*rays))*(1.-smoothstep(.5,1.,h));
 vec3 col=mix(vec3(.06,.54,1.),vec3(.46,.12,.99),smoothstep(.05,.5,h));
 col=col*glow*(.32+.78*rays)+vec3(.45,.93,1.)*thin;
 gl_FragColor=vec4(col*wave*amount,1.);
 #include <colorspace_fragment>
}`;

export function Aurora({ model, hemisphere }: { model: JupiterSection; hemisphere: number }) {
  const ref = useRef<ShaderMaterial>(null);
  useFrame(() => {
    const u = ref.current!.uniforms;
    u.seconds.value = model.seconds - model.started;
    u.phase.value = -spin * u.seconds.value;
    u.amount.value = 1 - model.opening;
  });
  return (
    <mesh
      name={hemisphere > 0 ? 'Northern auroral curtain' : 'Southern auroral curtain'}
      frustumCulled={false}
      raycast={() => {}}
    >
      <planeGeometry args={[1, 1, 320, 3]} />
      <shaderMaterial
        ref={ref}
        vertexShader={vertex}
        fragmentShader={fragment}
        uniforms={{
          seconds: { value: 0 },
          phase: { value: 0 },
          amount: { value: 0 },
          signY: { value: hemisphere },
        }}
        transparent
        depthWrite={false}
        blending={AdditiveBlending}
        side={DoubleSide}
        forceSinglePass
      />
    </mesh>
  );
}
