import { useEffect, useRef, useReducer } from 'react';
import { useFrame } from '@react-three/fiber';
import { BackSide, Color, Group, MathUtils, Vector3, Quaternion } from 'three';
import { celestialVertex } from '../components/scene/celestialShaders';
import { SiteHorizon } from '../components/scene/EarthHorizon';
import { MeteorTrails } from '../components/scene/MeteorTrails';
import { MilkyWay } from '../components/scene/CelestialLayers';
import { RealisticStarField } from '../components/scene/RealisticStarField';
import { ConstellationLines } from '../components/scene/ConstellationLines';
import { getCelestialRotation, skyNightAltitude } from '../astronomy/AstronomyService';
import { celestialRotationMatrix } from '../astronomy/celestialCoordinates';
import { pairGeometry } from '../astronomy/moonPair';
import { skyBodyColor } from '../astronomy/skyFinder';
import { lunarFrame } from '../astronomy/telescope';
import { moonlight } from '../astronomy/moonlight';
import { Scope } from '../features/interior/Scope';
import { usePlanetTexture } from '../utils/textures';
import { skyRadius } from './skyAscent';
import type { Observatory } from './observatory';

type Props = {
  model: Observatory;
  choose: (id: string) => void;
  aim: (p: Vector3) => void;
  leave: () => void;
};
const ignore = () => {};
export function EarthSky(props: Props) {
  const { model } = props;
  const [, redraw] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    if (!model.ready) void model.start();
    const timer = setInterval(() => {
      if (model.running && model.ready) {
        model.tick();
        redraw();
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [model]);
  if (!model.ready) return null;
  const middle = model.window && model.pair && model.target
    ? pairGeometry(model.target,model.sky.find(body=>body.id==='moon')!)
    : undefined;
  const dome = <Dome {...props} pairBearing={middle?.azimuth} />;
  // A window may reframe a subject. The full sky always keeps its original compass.
  if (model.window)
    return (
      <Scope
        linear
        name="Earth sky window"
        pitch={middle ? middle.altitude * MathUtils.DEG2RAD : Math.max(14, (model.meteor?.altitude ?? model.target?.altitude ?? 0) - (model.meteor ? 0 : 15)) * MathUtils.DEG2RAD}
        fov={model.pair ? model.pair.span * 1.8 : 83}
      >
        {dome}
      </Scope>
    );
  return dome;
}

function Dome({ model, choose, aim, leave, pairBearing }: Props & {pairBearing?:number}) {
  const moonTexture = usePlanetTexture('moon');
  const site = model.site,
    date = new Date(model.time);
  const solar = model.sky.find((b) => b.id === 'sun')!;
  const lunar = model.sky.find((b) => b.id === 'moon')!;
  const day = MathUtils.smoothstep(solar.altitude, skyNightAltitude, 5);
  const skyColor =
    day < 0.5
      ? new Color('#060a19').lerp(new Color('#243054'), 2 * day)
      : new Color('#243054').lerp(new Color('#7fb2e6'), 2 * day - 1);
  const sky = celestialRotationMatrix(getCelestialRotation('horizon', date, site), 'horizon');
  const phase = lunarFrame(date, site, lunar.direction);
  const light = phase.sunlight.clone().applyQuaternion(phase.orientation.clone().invert());
  const bearing = model.window ? (pairBearing ?? model.meteor?.azimuth ?? model.archBearing ?? model.target?.azimuth ?? model.bearing) : model.bearing;
  const sun = useRef<Group>(null),
    moon = useRef<Group>(null),
    center = useRef<Group>(null);
  const daylight = useRef(day),
    moonLevel = useRef(0);
  useFrame(({ camera }) => {
    daylight.current = day;
    moonLevel.current = moonlight(lunar.direction, phase);
    const g = center.current;
    if (!model.window && g?.parent) g.parent.worldToLocal(camera.getWorldPosition(g.position));
  }, -2);
  useEffect(() => () => leave(), [leave]);
  return (
    <group ref={center} name="Observer horizon" rotation-y={bearing * MathUtils.DEG2RAD}>
      <mesh frustumCulled={false} raycast={ignore} renderOrder={-110}>
        <sphereGeometry args={[210, 48, 24]} />
        {model.room && model.ceiling ? (
          <shaderMaterial
            side={BackSide}
            depthWrite={false}
            transparent
            uniforms={{ tint: { value: skyColor } }}
            vertexShader={celestialVertex}
            fragmentShader={`varying float vAltitude; uniform vec3 tint;void main(){
       gl_FragColor=vec4(tint,smoothstep(.28,.64,vAltitude));
       #include <colorspace_fragment>
     }`}
          />
        ) : (
          <meshBasicMaterial side={BackSide} color={skyColor} depthWrite={false} toneMapped={false} />
        )}
      </mesh>
      {model.meteor && <MeteorTrails daylight={daylight} night={model.meteor} clock={model.preciseTime}/>}
      <group matrix={sky} matrixAutoUpdate={false} name="Observer stars" pointerEvents="none">
        <MilkyWay system dimRef={daylight} horizon opacity={1} />
        <RealisticStarField system dimRef={daylight} horizon sizeScale={model.window ? 1.25 : 1} />
        {model.lines && <ConstellationLines showNames={false} horizon dimRef={daylight} />}
      </group>
      {!(model.room && model.ceiling) && (
        <group pointerEvents="none">
          <SiteHorizon
            observer={site}
            rate={0}
            sun={sun}
            moon={moon}
            moonLevel={moonLevel}
            daylight={daylight}
          />
        </group>
      )}
      {/* The XR origin scale can be many thousands of units per metre.
      Three's combined stereo frustum can cull a distant disc even with
      its centre in both eyes. Project the few sky bodies in each eye. */}
      {model.sky.map(({ id, altitude, direction }) => {
        const face = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), direction.clone().negate());
        const isMoon = id === 'moon';
        const close = model.pair && model.window;
        const radius = close ? (isMoon ? phase.radius * 150 : .14) : skyRadius(id);
        return (
          <group
            key={id}
            name={'Observer ' + id}
            position={direction.clone().multiplyScalar(150)}
            visible={altitude > 0}
            ref={isMoon ? moon : id === 'sun' ? sun : undefined}
          >
            <mesh frustumCulled={false} raycast={ignore} quaternion={isMoon ? phase.orientation : undefined}>
              <sphereGeometry args={[radius, 48, 32]} />
              {isMoon && moonTexture ? (
                <shaderMaterial
                  uniforms={{ map: { value: moonTexture }, sunDir: { value: light } }}
                  vertexShader="varying vec3 n;varying vec2 tex;void main(){tex=uv;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                  fragmentShader={`varying vec3 n;varying vec2 tex;uniform sampler2D map;uniform vec3 sunDir;void main(){
            float lit=max(0.,dot(normalize(n),sunDir));
            gl_FragColor=vec4(texture2D(map,tex).rgb*(vec3(.048,.073,.13)+3.8*sqrt(lit)),1.);
            #include <colorspace_fragment>
          }`}
                />
              ) : (
                <meshBasicMaterial color={skyBodyColor(id)} toneMapped={false} />
              )}
            </mesh>
            {!isMoon && (
              <mesh frustumCulled={false} quaternion={face} raycast={ignore}>
                <planeGeometry args={[radius * 10, radius * 10]} />
                <shaderMaterial
                  transparent
                  depthWrite={false}
                  uniforms={{ tint: { value: new Color(skyBodyColor(id)) } }}
                  vertexShader="varying vec2 v;void main(){v=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}"
                  fragmentShader={`uniform vec3 tint;varying vec2 v;void main(){
           gl_FragColor=vec4(tint,.4*exp(-24.*dot(v,v)));
           #include <colorspace_fragment>
         }`}
                />
              </mesh>
            )}
            {id === model.selected && (
              <mesh frustumCulled={false} raycast={ignore} quaternion={face}>
                <ringGeometry args={close ? [.46, .49, 80] : model.pair ? [1.8,2,80] : [4.3, 4.95, 80]} />
                <meshBasicMaterial color="#ffda93" transparent opacity={0.72} depthWrite={false} />
              </mesh>
            )}
            {!model.window && altitude > 0 && (
              <mesh
                onPointerDown={(e) => {
                  e.stopPropagation();
                  choose(id);
                }}
                onPointerMove={(e) => {
                  e.stopPropagation();
                  aim(e.point);
                }}
                onPointerOut={leave}
              >
                <sphereGeometry args={[model.pair ? (isMoon ? 3.1 : 2.4) : 5.2, 20, 12]} />
                <meshBasicMaterial visible={false} />
              </mesh>
            )}
          </group>
        );
      })}
    </group>
  );
}
