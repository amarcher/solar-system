import { useEffect, useMemo } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import {
  Camera,
  Matrix3,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Vector4,
  Vector3,
  type WebGLRenderer,
  Vector2,
  type Texture,
  WebGLRenderTarget,
} from 'three';
import { jovianClouds } from '../features/pilot/jovianClouds';
import { cloudLayers, cloudUniforms } from '../features/pilot/cloudLayers';
import { ringFrame } from '../data/ringBands';
import { galileans, type Companion } from '../features/pilot/galileanSky';
import { moonSky } from './jovianSky';
import { usePlanetTexture, useRingTexture } from '../utils/textures';
import type { CloudFlight } from './cloudFlight';

// Bound the volume pass independently of headset resolution. Each eye
// supplies its own view and asymmetric projection. Only the atmosphere
// goes through the soft reconstruction, never the controller or dock.
function cloudPass(flight: CloudFlight, rings?: Texture) {
  const target = new WebGLRenderTarget(512, 512, { depthBuffer: false });
  const viewport = new Vector4();
  const camera = new Camera();
  const frame = ringFrame(flight.world);
  const uniforms = {
    aimedMoon: { value: -1 },
    discs: { value: flight.sky?.discs },
    sunlight: { value: flight.sky?.sunlight },
    longitudes: { value: flight.sky?.longitudes },
    ioMap: { value: null as Texture | null },
    europaMap: { value: null as Texture | null },
    ganymedeMap: { value: null as Texture | null },
    callistoMap: { value: null as Texture | null },
    ringBands: { value: rings },
    ringWindow: { value: frame && new Vector2(frame.inner, frame.outer).divideScalar(frame.radius) },
    eye: { value: flight.eye },
    sun: { value: flight.sun },
    skyFrame: { value: flight.frame },
    ...cloudUniforms(flight.world),
    seconds: { value: 0 },
    storm: { value: new Vector4(0, 0, 0, 0) },
    opacity: { value: 1 },
    localEye: { value: new Matrix4() },
    inverseLens: { value: new Matrix4() },
    radiance: { value: target.texture },
  };
  const shader = new ShaderMaterial({
    defines: rings
      ? { TRACKED: 1, [flight.world.toUpperCase()]: 1 }
      : flight.world === 'neptune'
        ? { TRACKED: 1, NEPTUNE: 1 }
        : { TRACKED: 1 },
    uniforms,
    depthTest: false,
    depthWrite: false,
    fragmentShader: flight.world === 'jupiter' ? jovianClouds : cloudLayers,
    vertexShader: `
      uniform mat4 localEye,inverseLens;
      varying vec3 point,offset;
      void main(){
        offset=localEye[3].xyz;
        vec4 ray=inverseLens*vec4(position.xy,0.,1.);
        point=offset+mat3(localEye)*ray.xyz;
        gl_Position=vec4(position.xy,0.,1.);
      }`,
  });
  const quad = new Mesh(new PlaneGeometry(2, 2), shader);
  quad.frustumCulled = false;
  const render: Mesh['onBeforeRender'] = function (this: Mesh, gl, _, eye) {
    const previous = gl.getRenderTarget();
    const xr = gl.xr.enabled;
    gl.getCurrentViewport(viewport);
    uniforms.inverseLens.value.copy(eye.projectionMatrixInverse);
    uniforms.localEye.value.copy(this.matrixWorld).invert().multiply(eye.matrixWorld);
    try {
      gl.xr.enabled = false;
      gl.setRenderTarget(target);
      gl.render(quad, camera);
    } finally {
      gl.setRenderTarget(previous);
      gl.xr.enabled = xr;
      gl.state.viewport(viewport);
    }
  };
  const pick = { inverse: new Matrix4(), ray: new Vector3() };
  const raycast: Mesh['raycast'] = function (this: Mesh, caster, hits) {
    if (!flight.sky) return;
    const inverse = pick.inverse.copy(this.matrixWorld).invert();
    const ray = pick.ray.copy(caster.ray.direction).transformDirection(inverse).applyMatrix3(flight.frame);
    const index = flight.sky.pick(flight.eye, ray);
    if (index < 0) return;
    // Put distant hits beyond local controls, even at moon scale.
    const distance = 20 * this.matrixWorld.getMaxScaleOnAxis();
    hits.push({ object: this, index, distance, point: caster.ray.at(distance, new Vector3()) });
  };
  return {
    raycast,
    render,
    uniforms,
    aim(index: number) {
      uniforms.aimedMoon.value = index;
    },
    // Check the actual cloud transmission at the selected moon, only on
    // press. Reuse the last rendered eye and its asymmetric projection.
    async visible(gl: WebGLRenderer, index: number) {
      if (!flight.sky) return false;
      const d = flight.sky.discs[index];
      const view = new Vector3(d.x, d.y, d.z)
        .applyMatrix3(flight.frame.clone().transpose())
        .transformDirection(uniforms.localEye.value.clone().invert());
      if (view.z >= 0) return false;
      view.applyMatrix4(uniforms.inverseLens.value.clone().invert());
      if (Math.abs(view.x) >= 1 || Math.abs(view.y) >= 1) return false;
      const x = Math.floor(((view.x + 1) * target.width) / 2);
      const y = Math.floor(((view.y + 1) * target.height) / 2);
      const pixel = new Uint8Array(4);
      try {
        await gl.readRenderTargetPixelsAsync(target, x, y, 1, 1, pixel);
        return pixel[3] > 32;
      } catch {
        return false;
      }
    },
    maps(io: Texture | null, europa: Texture | null, ganymede: Texture | null, callisto: Texture | null) {
      uniforms.ioMap.value = io;
      uniforms.europaMap.value = europa;
      uniforms.ganymedeMap.value = ganymede;
      uniforms.callistoMap.value = callisto;
    },
    dispose() {
      target.dispose();
      shader.dispose();
      quad.geometry.dispose();
      uniforms.field.value.dispose();
    },
  };
}

export function CloudFlightView({
  flight,
  onMoon,
  lightning,
  sound,
}: {
  flight: CloudFlight;
  onMoon: (id: Companion, visible: Promise<boolean>) => void;
  lightning?: import('../features/pilot/lightning').JovianLightning;
  sound?: import('../features/pilot/cloudSound').CloudSound;
}) {
  const renderer = useThree((state) => state.gl);
  const rings = useRingTexture(flight.world);
  const io = usePlanetTexture(flight.sky ? 'io' : '', { maxWidth: 1024 });
  const europa = usePlanetTexture(flight.sky ? 'europa' : '', { maxWidth: 1024 });
  const ganymede = usePlanetTexture(flight.sky ? 'ganymede' : '', { maxWidth: 1024 });
  const callisto = usePlanetTexture(flight.sky ? 'callisto' : '', { maxWidth: 1024 });
  const pass = useMemo(() => cloudPass(flight, rings), [flight, rings]);
  useEffect(() => {
    pass.maps(io, europa, ganymede, callisto);
  }, [pass, io, europa, ganymede, callisto]);
  useEffect(() => () => pass.dispose(), [pass]);
  const head = useMemo(() => ({ rotation: new Matrix3(), pose: new Matrix4() }), []);
  useFrame(({ gl, camera }, dt) => {
    flight.advance(gl.xr.getSession()?.visibilityState === 'visible' ? dt : 0);
    Object.assign(pass.uniforms.seconds, { value: flight.seconds });
    if (!lightning) pass.uniforms.storm.value.setW(0);
    if (sound || lightning) {
      head.rotation
        .setFromMatrix4(head.pose.makeRotationFromQuaternion(camera.quaternion))
        .premultiply(flight.frame);
      lightning?.sample(pass.uniforms.storm.value, flight.eye, head.rotation, flight.seconds, flight.paused);
      sound?.render(
        gl.xr.getSession()?.visibilityState !== 'visible',
        flight.world,
        flight.eye,
        flight.seconds,
        pass.uniforms.field.value.image.data as Uint8Array,
        head.rotation,
        flight.moving,
      );
    }
  });
  return (
    <mesh
      name={flight.name + ' cloud flight'}
      position={flight.anchor}
      raycast={pass.raycast}
      onPointerMove={(e) => {
        e.stopPropagation();
        pass.aim(e.index ?? -1);
      }}
      onPointerOut={() => pass.aim(-1)}
      onPointerDown={(e) => {
        e.stopPropagation();
        if (e.index != null) onMoon(galileans[e.index], pass.visible(renderer, e.index));
      }}
      frustumCulled={false}
      renderOrder={-120}
      onBeforeRender={pass.render}
    >
      <planeGeometry args={[2, 2]} />
      <shaderMaterial
        uniforms={pass.uniforms}
        depthTest={false}
        depthWrite={false}
        vertexShader="varying vec2 screen; void main(){screen=uv;gl_Position=vec4(position.xy,0.,1.);}"
        fragmentShader={`
        varying vec2 screen;
        uniform sampler2D radiance;
        ${flight.sky ? moonSky : ''}
        void main(){
          vec2 d=vec2(.65)/vec2(textureSize(radiance,0));
          vec3 col=texture2D(radiance,screen).rgb*.28;
          col+=.18*(texture2D(radiance,screen+d).rgb+texture2D(radiance,screen-d).rgb
                 +texture2D(radiance,screen+vec2(d.x,-d.y)).rgb+texture2D(radiance,screen+vec2(-d.x,d.y)).rgb);
          ${flight.sky ? 'col=paintMoons(col,screen,texture2D(radiance,screen).a);' : ''}
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }
      `}
      />
    </mesh>
  );
}
