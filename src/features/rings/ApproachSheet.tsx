import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import type { Mesh, ShaderMaterial, Texture } from 'three';
import { ringFrames } from '../../data/ringBands';
import { edge, outer, type RingVisit } from './edge';
import { polarRadius } from './rain';
import { approachFrame } from './approach';

const { radius, inner, outer: rim } = ringFrames.saturn;
export function ApproachSheet({ view, map }: { view: RingVisit; map?: Texture }) {
  const plane = useRef<Mesh>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(
    () => ({
      radial: { value: map },
      direction: { value: view.sun.direction },
      km: { value: 0 },
      travel: { value: 0 },
      alpha: { value: 0 },
    }),
    [map, view],
  );
  useFrame(() => {
    if (!plane.current || !material.current) return;
    plane.current.visible = view.approach < 1 && !!map;
    if (!plane.current.visible) return;
    const f = approachFrame(view.approach);
    plane.current.position.y = -f.sheetY - (view.height - 10) * f.local;
    const { uniforms } = material.current;
    uniforms.km.value = f.km;
    uniforms.travel.value = f.range * (1 - f.local);
    uniforms.alpha.value = 1 - f.local * f.local;
  });
  return (
    <mesh name="Approach to Encke" ref={plane} rotation-x={-Math.PI / 2} renderOrder={-21}>
      <planeGeometry args={[1024, 1024]} />
      <shaderMaterial ref={material}
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
        varying vec2 p;
        void main(){
          p=vec2(position.x,-position.y);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`}
        fragmentShader={`
        varying vec2 p;
        uniform sampler2D radial;
        uniform vec3 direction;
        uniform float km, travel, alpha;
        float grain(vec2 p){
          vec3 v=fract(p.xyx*vec3(.1031,.103,.0973));
          v+=dot(v,v.yzx+33.33);
          return fract((v.x+v.y)*v.z);
        }
        float frost(vec2 p){
          vec2 i=floor(p),f=fract(p);
          f=f*f*(3.-2.*f);
          return mix(mix(grain(i),grain(i+vec2(1,0)),f.x),
              mix(grain(i+vec2(0,1)),grain(i+1.),f.x),f.y);
        }
        void main(){
          vec2 d=p*km;
          float z=d.y+travel;
          vec2 r=vec2(d.x,z+${edge}.);
          // Difference of squares keeps the inner edge stable at small offsets.
          float delta=(d.x*d.x+z*(z+2.*${edge}.))/(length(r)+${edge}.);
          float u=(delta+${edge - inner}.)/${rim - inner};
          if(u<0. || u>1.)discard;
          float footprint=max(.001,fwidth(delta));
          vec4 band=texture2D(radial,vec2(u,.5));
          float local=1.-smoothstep(6.,55.,km);
          float gap=smoothstep(-footprint,footprint,delta)*(1.-smoothstep(${outer - edge}.-footprint,${outer - edge}.+footprint,delta));
          // Resolve the inner shore finer than the 4096-sample radial map.
          vec4 shore=texture2D(radial,vec2(${(edge - inner - 72) / (rim - inner)},.5));
          band=mix(band,shore,local*(1.-smoothstep(24.,70.,abs(delta))));
          float depth=band.a*(1.-gap*local);
          vec3 sun=normalize(direction/vec3(1.,${polarRadius},1.));
          vec3 v=vec3(r.x,0.,r.y);
          float shadow=length(v+sun*max(0.,-dot(v,sun)));
          float lit=smoothstep(.98,1.02,shadow/${radius}.);
          float angle=1./sqrt(1.+dot(p,p)/pow(max(.01,travel*.43/max(.000001,km)),2.));
          float opacity=1.-pow(1.-min(.99,depth),1./max(.16,angle));
          vec3 color=band.rgb*vec3(.94,.91,.86)*(.09+.79*lit);
          // Filter the ice texture as it approaches a pixel across.
          vec2 ice=vec2(d.x,z)*45.;
          float detail=1.-smoothstep(.1,1.2,length(fwidth(ice)));
          float flecks=frost(ice)*.66+frost(ice*2.7)*.34;
          color*=mix(1.,.25+flecks*flecks*2.6,detail);
          gl_FragColor=vec4(color,opacity*alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`}
      />
    </mesh>
  );
}
