import { useMemo } from 'react';
import { Vector2 } from 'three';
import { probeZ } from './dive';

// One turned hull, including tether, recessed optics and a rounded thermal head.
// Height is measured from the nose, which also drives the light in the ceiling.
const profile = [
  [0, 0], [.16, .027], [.29, .1], [.36, .2], [.38, .32],
  [.38, .39], [.33, .41], [.33, .53], [.38, .55], [.38, .63],
  [.36, .66], [.36, 1.02], [.38, 1.04], [.38, 1.13], [.35, 1.15],
  [.35, 2.35], [.38, 2.38], [.38, 2.46], [.33, 2.5], [.33, 2.84],
  [.38, 2.86], [.38, 2.96], [.24, 3.06], [.1, 3.1], [.1, 3.18],
  [.019, 3.24], [.019, 9], [0, 9],
].map(([radius, y]) => new Vector2(radius, y));

export function Cryobot({ nose, lamp }: { nose: { value: number }; lamp: { value: number } }) {
  const uniforms = useMemo(() => ({ nose, lamp, probeZ: { value: probeZ } }), [nose, lamp]);
  return (
    <mesh name="Europa cryobot" frustumCulled={false}>
      <latheGeometry args={[profile, 80]} />
      <shaderMaterial uniforms={uniforms} vertexShader={`
        uniform float nose, probeZ;
        varying vec3 p, n, eye;
        void main(){
          p=position;
          n=normal;
          vec4 mv=modelViewMatrix*vec4(position+vec3(0.,nose,probeZ),1.);
          eye=mat3(transpose(modelViewMatrix))*(-mv.xyz);
          gl_Position=projectionMatrix*mv;
        }`} fragmentShader={`
        varying vec3 p, n, eye;
        uniform float lamp;
        void main(){
          vec3 N=normalize(n), V=normalize(eye);
          float y=p.y;
          float angle=atan(p.x,p.z+.00001);
          float panel=cos(angle*12.);
          float ring=length(p.xz);
          float seam=1.-smoothstep(.91,.99,panel);
          vec3 metal=vec3(.47,.59,.66);
          if(y<.39){
            metal=vec3(.88,.46,.21)*(.79+.21*cos(ring*127.));
          }else if(y>3.18){
            metal=vec3(.49,.66,.76);
          }else if(y<.54){
            metal=vec3(.058,.085,.11);
          }else if(y>1.15 && y<2.36){
            metal=vec3(.93,.55,.19)*(.63+.37*seam)*(.86+.14*sin(y*94.));
          }else if(y>.66 && y<1.02){
            float port=length(vec2(sin(4.*angle)*.09,y-.84));
            metal=mix(vec3(.018,.041,.07),metal,smoothstep(.052,.067,port));
          }else if(y>2.5 && y<2.84){
            metal*=.4+.25*sin(y*123.);
          }
          vec3 L=normalize(vec3(-.7,.45,1.));
          float key=max(0.,dot(L,N));
          float shine=pow(max(0.,dot(normalize(L+V),N)),38.);
          float rim=pow(1.-clamp(dot(N,V),0.,1.),3.);
          vec3 light=metal*(.15+.67*key+.23*max(0.,dot(N,V)))+vec3(.76,.89,1.)*(shine+.42*rim);
          if(y>.424 && y<.51)light=vec3(.54,.92,1.)*(1.25+.42*panel);
          gl_FragColor=vec4(lamp*mix(light,vec3(.034,.114,.2),.12),1.);
        }`} />
    </mesh>
  );
}
