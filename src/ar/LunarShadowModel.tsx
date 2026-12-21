import { useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, DoubleSide, Group, Matrix4, Mesh, type Texture, Vector2, Vector3 } from 'three';
import { usePlanetTexture, useTexturePath } from '../utils/textures';
import { earthNightMap } from '../data/textureManifest';
import { shadowBasis } from '../features/pilot/shadowView';
import { moonLight } from '../features/pilot/moonLight';
import type { LunarShadow } from './lunarShadow';
import { Crater } from './ShadowCrater';

const vertexShader = `
varying vec3 n; varying vec2 tex;
void main(){n=normal;tex=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
`;
const common = `
varying vec3 n; varying vec2 tex;
uniform vec3 sun,offset;
uniform vec2 radii;uniform bool ready;
uniform sampler2D albedo,clouds,night;`;
const moon =
  common +
  moonLight +
  `
void main(){
 gl_FragColor=vec4(moonLight(normalize(n),sun,offset,radii,ready?texture2D(albedo,tex).rgb:vec3(.32)),1.);
 #include <colorspace_fragment>
}`;
const planet =
  common +
  `
void main(){
 float day=dot(normalize(n),sun);
 vec3 c=mix(ready?texture2D(albedo,tex).rgb:vec3(.07,.21,.45),vec3(.97),texture2D(clouds,tex).r*.85)*(.063+1.7*max(0.,day));
 c+=texture2D(night,tex).r*vec3(1.5,.79,.28)*(1.-smoothstep(-.3,.05,day));
 c+=vec3(.045,.13,.32)*exp(-abs(day)*9.);
 gl_FragColor=vec4(c,1.);
 #include <colorspace_fragment>
}`;
const up = new Vector3(0, 1, 0),
  front = new Vector3(0, 0, 1);
function Cone({ model, edge, color }: { model: LunarShadow; edge: 'outer' | 'inner'; color: string }) {
  const ring = useRef<Mesh>(null);
  const material = useRef<import('three').ShaderMaterial>(null);
  const u = useMemo(() => ({ radius: { value: 0 }, shade: { value: new Color(color) } }), [color]);
  useFrame(() => {
    const r = model.geometry![edge];
    ring.current!.scale.setScalar(r);
    material.current!.uniforms.radius.value = r;
  });
  return (
    <>
      <mesh rotation-x={Math.PI / 2} position-z={7}>
        <cylinderGeometry args={[1, 1, 14, 80, 1, true]} />
        <shaderMaterial
          transparent
          depthWrite={false}
          side={DoubleSide}
          ref={material}
          uniforms={u}
          vertexShader={`
 uniform float radius;
 void main(){
 vec3 p=position;p.xz*=mix(3.667,radius,uv.y);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
 }`}
          fragmentShader={`
 uniform vec3 shade;
 void main(){
 gl_FragColor=vec4(shade,.055);
 #include <colorspace_fragment>
 }`}
        />
      </mesh>
      <mesh ref={ring} position-z={14}>
        <torusGeometry args={[1, edge === 'inner' ? 0.01 : 0.006, 6, 120]} />
        <meshBasicMaterial color={color} />
      </mesh>
    </>
  );
}
export function LunarShadowModel({ model, tap }: { model: LunarShadow; tap: () => void }) {
  useEffect(() => {
    void model.init();
  }, [model]);
  useFrame((_, dt) => model.tick(dt), -1);
  if (!model.geometry) return null;
  return model.crater ? <Crater model={model} /> : <Model model={model} tap={tap} />;
}
function Model({ model, tap }: { model: LunarShadow; tap: () => void }) {
  const earth = usePlanetTexture('earth'),
    luna = usePlanetTexture('moon');
  const clouds = useTexturePath('/textures/2k/earth_clouds.jpg'),
    night = useTexturePath(earthNightMap.variants[0].path);
  const m = useRef<Mesh>(null),
    e = useRef<Mesh>(null),
    guide = useRef<Group>(null),
    root = useRef<Group>(null),
    path = useRef<Mesh>(null);
  // Three retains the first uniform cells even when the imagery arrives
  // after the first stereo frame. Keep both geometry and map bindings live.
  const { world, satellite, mat, axis, bind } = useMemo(() => {
    const world = {
      sun: { value: new Vector3() },
      albedo: { value: null as Texture | null },
      ready: { value: false },
      clouds: { value: null as Texture | null },
      night: { value: null as Texture | null },
    };
    const satellite = {
      sun: { value: new Vector3() },
      albedo: { value: null as Texture | null },
      ready: { value: false },
      offset: { value: new Vector3() },
      radii: { value: new Vector2() },
    };
    function bind(day: Texture | null, moon: Texture | null, sky: Texture | null, lights: Texture | null) {
      world.albedo.value = day;
      world.ready.value = !!day;
      world.clouds.value = sky;
      world.night.value = lights;
      satellite.albedo.value = moon;
      satellite.ready.value = !!moon;
    }
    return { world, satellite, mat: new Matrix4(), axis: new Vector3(), bind };
  }, []);
  useLayoutEffect(() => bind(earth, luna, clouds, night), [bind, earth, luna, clouds, night]);
  const close = model.view.perspective === 'earth';

  useFrame(() => {
    const g = model.geometry!;
    const b = shadowBasis(g, model.view, false).transpose();
    const local = g.lunar.clone().transpose();
    satellite.sun.value.copy(g.axis).applyMatrix3(local);
    satellite.offset.value.copy(g.offset).applyMatrix3(local);
    satellite.radii.value.set(g.inner, g.outer);
    world.sun.value.copy(g.axis).applyMatrix3(g.earth.clone().transpose());
    root.current!.scale.setScalar((close ? 0.38 : 0.068) * model.zoom);
    m.current!.quaternion.setFromRotationMatrix(mat.setFromMatrix3(b.clone().multiply(g.lunar)));
    if (close) {
      m.current!.position.set(0, 0, 0);
      return;
    }
    axis.copy(g.axis).applyMatrix3(b);
    e.current!.position.copy(axis).multiplyScalar(7);
    e.current!.quaternion.setFromRotationMatrix(mat.setFromMatrix3(b.clone().multiply(g.earth)));
    m.current!.position.copy(g.offset).applyMatrix3(b).addScaledVector(axis, -7);
    guide.current!.position.copy(e.current!.position);
    guide.current!.quaternion.setFromUnitVectors(front, axis.negate());
    path.current!.position.copy(m.current!.position);
    path.current!.quaternion.setFromUnitVectors(
      up,
      g.motion.clone().projectOnPlane(g.axis).normalize().applyMatrix3(b),
    );
  });
  return (
    <group position-z={-1.55} ref={root}>
      <mesh
        name="Shadow Moon"
        ref={m}
        onPointerDown={(ev) => {
          ev.stopPropagation();
          tap();
        }}
      >
        <sphereGeometry args={[1, 96, 64]} />
        <shaderMaterial uniforms={satellite} vertexShader={vertexShader} fragmentShader={moon} />
      </mesh>
      {!close && (
        <>
          <mesh
            ref={e}
            name="Shadow Earth"
            onPointerDown={(ev) => {
              ev.stopPropagation();
              tap();
            }}
          >
            <sphereGeometry args={[3.667, 96, 64]} />
            <shaderMaterial uniforms={world} vertexShader={vertexShader} fragmentShader={planet} />
          </mesh>
          <group ref={guide}>
            <Cone model={model} edge="outer" color="#6db3ff" />
            <Cone model={model} edge="inner" color="#ff9344" />
          </group>
          <mesh ref={path}>
            <cylinderGeometry args={[0.012, 0.012, 14, 6]} />
            <meshBasicMaterial color="#dedeea" transparent opacity={0.54} />
          </mesh>
        </>
      )}
    </group>
  );
}
