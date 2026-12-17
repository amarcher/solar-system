import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, type ShaderMaterial } from 'three';
import { celestialVertex } from '../../components/scene/celestialShaders';

import { harmonics } from './skyline';

const skyline = `
  uniform float day;
  varying vec3 vDirection;
  float ridge(float a) {
    return ${harmonics.map(([n,k]) => `${k}*sin(${n}.*a)`).join('+')};
  }
  void main() {
    vec3 d = normalize(vDirection);
    float a = atan(d.x,-d.z);
    float h = d.y;
    float line = ridge(a)*.5-.012;
    float nearLine = ridge(a+.9)*1.8-.087;
    vec3 haze = mix(vec3(.16,.24,.4), vec3(.85,.92,1.), day);
    float mist = exp(-max(0.,h)*7.);
    vec3 land = mix(vec3(.065,.099,.165),vec3(.29,.43,.53),day);
    land *= mix(.55,1.,smoothstep(-.13,.0,h));
    land *= mix(.4,1.,smoothstep(nearLine-.002,nearLine+.002,h));
    land *= mix(.38,1.,smoothstep(-.28,-.11,h));
    float sky = smoothstep(line-.0015,line+.0015,h);
    gl_FragColor = vec4(mix(land,haze,sky),mix(1.,.54*mist,sky));
  }`;

export function LocalHorizon({ daylight }: { daylight: React.RefObject<number> }) {
  const material = useRef<ShaderMaterial>(null);
  useFrame(() => {
    if (material.current) material.current.uniforms.day.value = daylight.current;
  });
  return <mesh frustumCulled={false} renderOrder={10}>
    <sphereGeometry args={[180, 48, 24]} />
    <shaderMaterial ref={material} vertexShader={celestialVertex} fragmentShader={skyline}
      uniforms={{day: {value: 0}}} side={BackSide} transparent depthTest={false} depthWrite={false} toneMapped={false} />
  </mesh>;
}
