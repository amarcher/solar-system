import { Balloon } from './Balloon';
import { Heat } from './Heat';
import { createPortal, useFrame } from '@react-three/fiber';
import { BufferGeometry, Float32BufferAttribute, BackSide, PerspectiveCamera, Scene, type Mesh } from 'three';
import { useState, useMemo, useEffect, useRef } from 'react';
import { terrainReady, loadTerrain } from '../pilot/rockyWorld';
import { Scope } from '../interior/Scope';
import { vertex, sky, ground, turbulence } from './weather';
import { slopes, sequence } from './terrain';
import type { Descent } from './descent';

// The droplets are enlarged to give the eye a depth cue in dense mist.
function Droplets({ model }: { model: Descent }) {
  const points = useMemo(() => {
    const random = sequence(419);
    const g = new BufferGeometry();
    g.setAttribute(
      'position',
      new Float32BufferAttribute(
        Float32Array.from({ length: 4600 * 3 }, () => random() * 2 - 1),
        3,
      ),
    );
    return g;
  }, []);
  const uniforms = useMemo(() => ({ height: { value: 76 }, time: { value: 0 }, pixels: { value: 1 } }), []);
  useEffect(() => () => points.dispose(), [points]);
  useFrame(({ gl }) => {
    Object.assign(uniforms.height, { value: model.height });
    Object.assign(uniforms.time, { value: model.seconds });
    const h = model.room ? 640 : (gl.xr.getCamera().cameras[0]?.viewport?.w ?? gl.domElement.height);
    Object.assign(uniforms.pixels, { value: h * 0.5 });
  });
  return (
    <points name="Venus droplets" geometry={points} frustumCulled={false}>
      <shaderMaterial
        transparent
        depthWrite={false}
        uniforms={uniforms}
        vertexShader={`
 uniform float height,time,pixels;
 varying float alpha;
 void main(){
  float key=fract(position.y*188.);
  vec3 point=mod(position+vec3(time*.034,time*(.13+.12*key),0.)+1.,2.)-1.;
  vec4 mv=modelViewMatrix*vec4(point*.022,1.);
  float distanceToEye=length(mv.xyz)/length(modelMatrix[0].xyz)/.022;
  alpha=(.14+.48*key)*smoothstep(.08,.33,distanceToEye)*(1.-smoothstep(.56,.96,distanceToEye))*smoothstep(44.,48.,height)*(1.-smoothstep(65.,70.,height));
  gl_Position=projectionMatrix*mv;
  gl_PointSize=clamp(.0019*pixels*(.39+key)/max(.05,distanceToEye),1.,13.);
 }`}
        fragmentShader={`
 varying float alpha;
 void main(){
  float d=length((gl_PointCoord-.5)*vec2(1.4,.86));
  gl_FragColor=vec4(1.,.92,.72,alpha*(1.-smoothstep(.06,.5,d)));
 }`}
      />
    </points>
  );
}
function Flight({ model, xr }: { model: Descent; xr: boolean }) {
  const land = useRef<Mesh>(null);
  const terrain = useMemo(() => slopes(), []);
  const uniforms = useMemo(
    () => ({ height: { value: 76 }, travel: { value: 0 }, tex: { value: turbulence() } }),
    [],
  );
  useEffect(() => {
    model.ready();
    return () => {
      terrain.dispose();
      uniforms.tex.value.dispose();
    };
  }, [terrain, model, uniforms]);
  useFrame((_, dt) => {
    model.tick(dt);
    const h = model.height;
    Object.assign(uniforms.height, { value: h });
    Object.assign(uniforms.travel, { value: model.seconds });
    if (land.current) {
      land.current.visible = h < 38;
      land.current.position.y = -h - 0.0017;
    }
  });
  const world = (
    <group name="Venus descent">
      <mesh renderOrder={-12} name="Venus cloud deck">
        <sphereGeometry args={[180, 48, 32]} />
        <shaderMaterial
          side={BackSide}
          depthWrite={false}
          depthTest={false}
          vertexShader={vertex}
          fragmentShader={sky}
          uniforms={uniforms}
        />
      </mesh>
      <Droplets model={model} />
      {model.balloon && <Balloon model={model} xr={xr} />}
      {model.heat && <Heat model={model} />}
      <mesh geometry={terrain} ref={land} name="Venera landscape">
        <shaderMaterial
          vertexShader={vertex}
          defines={{ GROUND: 1 }}
          fragmentShader={ground}
          uniforms={uniforms}
        />
      </mesh>
    </group>
  );
  if (!xr) return world;
  return model.room ? (
    <Scope name="Venus probe window" fov={67} pitch={-0.29}>
      {world}
    </Scope>
  ) : (
    <group scale={1000}>{world}</group>
  );
}
export function Venus({ model, xr = false }: { model: Descent; xr?: boolean }) {
  const [ready, set] = useState(() => terrainReady('venus'));
  useEffect(() => {
    if (!ready) void loadTerrain('venus').then(() => set(true));
  }, [ready]);
  return ready ? <Flight model={model} xr={xr} /> : null;
}
export function VenusLayer({ model }: { model: Descent }) {
  const scene = useMemo(() => new Scene(), []);
  const camera = useMemo(() => new PerspectiveCamera(65, 1, 0.00005, 300), []);
  useFrame(({ gl, size, scene: orbit, camera: orbitCamera }) => {
    // This pass owns the canvas even before the terrain commits.
    if (!model.loaded) {
      gl.setRenderTarget(null);
      gl.render(orbit, orbitCamera);
      return;
    }
    Object.assign(camera, { aspect: size.width / size.height, zoom: model.zoom });
    camera.rotation.set(model.pitch, model.target, 0, 'YXZ');
    camera.updateProjectionMatrix();
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(scene, camera);
  }, 10);
  return createPortal(<Venus model={model} />, scene);
}
