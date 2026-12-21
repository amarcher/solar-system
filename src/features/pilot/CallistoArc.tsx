import { useMemo, useRef, useSyncExternalStore } from 'react';
import { useFrame } from '@react-three/fiber';
import { DoubleSide, MathUtils, type Group, type ShaderMaterial } from 'three';
import { getMoonById } from '../../data/moons';
import { usePlanetTexture } from '../../utils/textures';
import { moonVisualRadius } from '../../utils/moonFraming';
import type { ResonanceClock } from './alignment';
import { callistoSpan } from './callistoTrack';
import { callistoTurns } from './callistoLap';

const moon = getMoonById('callisto')!;
const size = moonVisualRadius(moon.diameter);

// A comparison scale in the teaching plane. Keep it out of the three-body
// conjunction, shadow and tide calculations. The hollow bead is zero.
export function CallistoArc({
  clock,
  tilt,
  spacing,
}: {
  clock: ResonanceClock;
  tilt: number;
  spacing: number;
}) {
  const enabled = useSyncExternalStore(clock.subscribe, clock.comparingCallisto);
  return enabled ? <Track clock={clock} tilt={tilt} spacing={spacing} /> : null;
}

function Track({ clock, tilt, spacing }: { clock: ResonanceClock; tilt: number; spacing: number }) {
  const body = useRef<Group>(null);
  const material = useRef<ShaderMaterial>(null);
  const map = usePlanetTexture('callisto');
  const radius = spacing * moon.orbitRadius;
  const uniforms = useMemo(
    () => ({
      progress: { value: 0 },
      span: { value: callistoSpan },
      hover: { value: -1 },
      radius: { value: radius },
    }),
    [radius],
  );
  useFrame(() => {
    const angle = 2 * Math.PI * callistoTurns(clock.lapElapsed ?? 0);
    if (material.current) {
      material.current.uniforms.progress.value = angle;
      material.current.uniforms.hover.value =
        clock.callistoPreview < 0 ? -1 : 2 * Math.PI * callistoTurns(clock.callistoPreview);
    }
    if (body.current) {
      body.current.position.set(radius * Math.cos(angle), 0, -radius * Math.sin(angle));
      body.current.rotation.y = angle;
    }
  });
  return (
    <group rotation-z={MathUtils.degToRad(tilt)} name="Callisto comparison" userData={{ radius }}>
      <mesh rotation-x={-Math.PI / 2} raycast={() => {}}>
        <ringGeometry args={[radius - 0.12, radius + 0.12, 192]} />
        <shaderMaterial
          ref={material}
          transparent
          depthWrite={false}
          side={DoubleSide}
          forceSinglePass
          uniforms={uniforms}
          vertexShader={`
          varying vec2 point;
          void main(){
            point=position.xy;
            gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
          }`}
          fragmentShader={`
          varying vec2 point;
          uniform float progress, radius, span, hover;
          void main(){
            float theta=atan(point.y,point.x);
            float a=mod(theta,6.2831853);
            float d=abs(length(point)-radius);
            float aa=clamp(fwidth(length(point)),.001,.06);
            float start=length(point-vec2(radius,0.));
            float bead=1.-smoothstep(.012,.012+aa,abs(start-.068));
            float swept=step(a,progress);
            float ink=1.-smoothstep(.002,.002+aa,d);
            float arc=exp(-d*44.)*swept;
            float line=mix(ink*.39,ink+arc*.7,swept);
            // Four Io returns. Only the measurable part is illuminated.
            float tick=clamp(floor(a*4./span+.5),1.,4.)*span*.25;
            float mark=1.-smoothstep(.036,.036+aa,length(vec2(radius*(a-tick),d)));
            float cursor=hover<0.?0.:1.-smoothstep(.05,.05+aa,length(vec2(radius*(theta-hover),d)));
            line *= a > span ? .46 : 1.;
            float opacity=max(max(mark,cursor),max(bead,line*smoothstep(.06,.1,start)));
            gl_FragColor=vec4(mix(vec3(.09,.68,.43),vec3(.48,1.,.82),max(max(bead,arc),max(mark,cursor))),min(1.,opacity));
            #include <colorspace_fragment>
          }`}
        />
      </mesh>
      <group ref={body} name="Callisto lap marker">
        <mesh raycast={() => {}}>
          <sphereGeometry args={[size, 40, 24]} />
          <meshStandardMaterial
            key={map?.uuid ?? 'loading'}
            color={map ? '#ffffff' : '#776f6d'}
            map={map}
            emissiveMap={map}
            emissive={map ? '#8d9995' : '#302d2a'}
            roughness={1}
          />
        </mesh>
      </group>
    </group>
  );
}
