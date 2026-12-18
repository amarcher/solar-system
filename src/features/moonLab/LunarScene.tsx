import { vertex, beams, glow } from '../../components/scene/SolarLight';
import { useLayoutEffect, useMemo, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { DirectionalLight, Group, MathUtils, Matrix4, Quaternion, Mesh, ShaderMaterial, PerspectiveCamera, Vector3 } from 'three';
import { getHorizontalPosition } from '../../astronomy/AstronomyService';
import { observerBasis, skyAim } from './site';
import { getPlanetById } from '../../data/planets';
import { SunMesh } from '../../components/scene/Sun';
import { useAstronomy } from '../../astronomy/useAstronomy';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import { getMoonPosition, getPlanetPosition } from '../../utils/planetPositions';
import { advanceMoonFrame, skyBlend, type MoonFrame } from './scene';

const earthRadius = getPlanetById('earth')!.visualRadius;
const north = new Vector3(0, 1, 0);
const smooth = MathUtils.smootherstep;
// Camera and lighting only. All bodies, lunar ephemeris, textures and stars
// come from the running Orrery. Read after planets (-3) and moons (-2).
export default function LunarScene({ frame }: { frame: React.RefObject<MoonFrame | null> }) {
  const { timeRef, engineReady, mode, observer } = useAstronomy();
  const camera = useThree(state => state.camera) as PerspectiveCamera;
  const reduced = useReducedMotion();
  const aim = useRef({ revision: -1, observer, azimuth: 0, altitude: 0 });
  const gaze = useRef({ yaw: 0, pitch: 0 });
  const previousBank = useRef(0);
  const light = useRef<DirectionalLight>(null);
  const sun = useRef<Group>(null);
  const rays = useRef<Mesh>(null);
  const beamMaterial = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ elapsed: { value: 0 }, opacity: { value: 0 } }), []);
  const scratch = useMemo(() => ({
    localFrame: new Matrix4(), zenith: new Vector3(), heading: new Vector3(), point: new Vector3(),
    turn: new Quaternion(), approach: new Quaternion(), axis: new Vector3(), facing: new Vector3(), across: new Vector3(), lunar: new Vector3(),
    target: new Vector3(), normal: new Vector3(), up: new Vector3(), basis: new Matrix4(), rotation: new Quaternion(), right: new Vector3(),
  }), []);
  useLayoutEffect(() => {
    const fov = camera.fov;
    return () => { Object.assign(camera, { fov }); camera.updateProjectionMatrix(); };
  }, [camera]);
  useFrame((_, delta) => {
    const state = frame.current;
    if (!state || !engineReady) return;
    const touring = state.tour;
    const stage = state.shot < .5 ? 0 : state.shot < 1.55 ? 1 : 2;
    advanceMoonFrame(state, delta);
    timeRef.current = state.time;
    if (touring) {
      const next = !state.tour ? 3 : state.shot < .5 ? 0 : state.shot < 1.55 ? 1 : 2;
      if (next !== stage) state.onStage(next);
    }
  }, -5);
  useFrame(({size}, delta) => {
    const state = frame.current;
    if (!state || !engineReady) return;
    const veil = state.veil.current;
    if (veil) {
      const opacity = mode === 'sky' ? 0 : smooth(state.landing,.78,.95);
      veil.style.setProperty('opacity',String(opacity));
      veil.style.setProperty('transition',mode === 'sky' && !reduced ? 'opacity .35s ease-out' : 'none');
    }
    if (mode === 'sky') {
      // Aim once on entry or explicit recenter. No time dependency here:
      // the observer stays put while SkyScene advances past this heading.
      const look = aim.current;
      if (look.revision !== state.aimRevision || look.observer !== observer) {
        const hor = getHorizontalPosition('moon', new Date(state.time), observer);
        look.revision = state.aimRevision;
        look.observer = observer;
        Object.assign(look, skyAim(state.riseAzimuth ?? hor.azimuth, hor.altitude));
        gaze.current = { yaw: 0, pitch: 0 };
      }
      const alpha = reduced ? 1 : 1 - Math.exp(-18 * delta);
      gaze.current.yaw += (state.pan.yaw - gaze.current.yaw) * alpha;
      gaze.current.pitch += (state.pan.pitch - gaze.current.pitch) * alpha;
      camera.position.set(0,0,0);
      camera.rotation.set(MathUtils.clamp(look.altitude + gaze.current.pitch, -.1, 1.56),
        gaze.current.yaw - look.azimuth, 0, 'YXZ');
      const fov = size.width < size.height ? 88 : 76;
      if (camera.fov !== fov) { Object.assign(camera, { fov }); camera.updateProjectionMatrix(); }
      camera.updateMatrixWorld();
      return;
    }
    const earth = getPlanetPosition('earth'), moon = getMoonPosition('moon'), origin = getPlanetPosition('sun');
    if (!state || !engineReady || !earth || !moon || !origin || !light.current || !sun.current || !rays.current) return;
    const { axis, facing, across, lunar, target, normal, up, basis, right, rotation } = scratch;
    axis.subVectors(origin, earth).normalize();
    facing.crossVectors(axis, north).normalize();
    lunar.subVectors(moon, earth).normalize();
    normal.copy(north).addScaledVector(lunar, -north.dot(lunar)).normalize();
    const pull = smooth(state.shot,0,1);
    const descend = MathUtils.clamp(state.shot-1,0,1);
    const portrait = size.width / size.height;
    const fit = Math.min(1, portrait);
    // Open the lens enough to see along the plane of the solar system.
    // The camera stays above the lunar orbit even at its lowest wide angle.
    const distance = MathUtils.lerp(1.21/fit, Math.max(2.52, 2.63/portrait),pull);
    const tilt = MathUtils.lerp(1.09,.78,pull);
    const pan = .42*pull*(1-smooth(descend,0,.58));
    // A date scrub across last quarter crosses atan2's branch cut. Carry
    // the current turn until the flight ends to avoid a mid-flight flip.
    let bank = Math.atan2(-lunar.dot(axis), -lunar.dot(facing));
    if (descend > 0 && descend < 1) {
      const turn = 2 * Math.PI;
      bank += turn * Math.round((previousBank.current - bank) / turn);
    }
    previousBank.current = bank;
    const yaw = .56*(1-pull) + bank * MathUtils.smoothstep(descend,0,.82);
    across.copy(axis).applyAxisAngle(north,yaw);
    facing.crossVectors(across,north).normalize();
    // Interpolate in log distance so apparent size changes evenly. Round the
    // limb as we approach the surface instead of diving at the end.
    const fall = MathUtils.smoothstep(descend,0,1);
    const sky = skyBlend(state.shot);
    const height = distance * Math.pow(.349/distance,fall);
    camera.position.copy(north).multiplyScalar(Math.cos(tilt))
      .addScaledVector(facing,Math.sin(tilt)).lerp(normal, smooth(descend,0,.52))
      .normalize()
      .multiplyScalar(height).add(earth).addScaledVector(axis,pan);
    // Acquire the moving Moon before the orbit opens into the sky.
    target.copy(earth).addScaledVector(axis, pan)
      .lerp(moon, MathUtils.smoothstep(descend,.04,.56));
    up.copy(facing).negate().lerp(north,smooth(descend,.4,.85));
    camera.quaternion.setFromRotationMatrix(basis.lookAt(camera.position,target,up));
    camera.rotateX(-.105 * sky);

    // Orbit about Earth's center in space. At the limb, turn about the
    // local vertical and look up or down, as with a tripod on the ground.
    const view = gaze.current;
    const alpha = reduced ? 1 : 1 - Math.exp(-delta * 18);
    const offset = state.pan.yaw - view.yaw;
    view.yaw += Math.atan2(Math.sin(offset), Math.cos(offset)) * alpha;
    view.pitch += (state.pan.pitch - view.pitch) * alpha;
    right.set(1,0,0).applyQuaternion(camera.quaternion);
    rotation.setFromAxisAngle(right, view.pitch);
    camera.quaternion.premultiply(rotation);
    rotation.setFromAxisAngle(right, view.pitch * (1-sky));
    camera.position.sub(earth).applyQuaternion(rotation);
    up.copy(north).lerp(normal,sky).normalize();
    rotation.setFromAxisAngle(up, view.yaw);
    camera.quaternion.premultiply(rotation);
    camera.position.applyQuaternion(rotation).add(earth);
    const { localFrame, zenith, heading, point, turn, approach } = scratch;
    const landing = state.landing;
    const date = new Date(state.time);
    observerBasis(date, observer, localFrame);
    zenith.setFromMatrixColumn(localFrame, 1);
    // Fly a great-circle arc around the globe first, including for sites
    // on the far side. Update the endpoint every frame as Earth rotates.
    if (landing > 0) {
      const radial = across.subVectors(camera.position, earth);
      const start = radial.length();
      radial.normalize();
      turn.setFromUnitVectors(radial, zenith);
      radial.applyQuaternion(approach.identity().slerp(turn,smooth(landing,0,.63)));
      const height = MathUtils.lerp(start, earthRadius + .005, smooth(landing,.08,.96));
      camera.position.copy(earth).addScaledVector(radial,height);
      const hor = getHorizontalPosition('moon', date, observer);
      const aim = skyAim(state.riseAzimuth ?? hor.azimuth,hor.altitude);
      heading.set(Math.sin(aim.azimuth),0,-Math.cos(aim.azimuth)).transformDirection(localFrame);
      // Approach looking straight down, with the rising direction up-screen.
      // Tilt through the horizon into the local sky just above the site.
      const tilt = (Math.PI/2 + aim.altitude) * smooth(landing,.62,.99);
      target.copy(zenith).multiplyScalar(-Math.cos(tilt)).addScaledVector(heading,Math.sin(tilt));
      up.copy(heading).multiplyScalar(Math.cos(tilt)).addScaledVector(zenith,Math.sin(tilt));
      rotation.setFromRotationMatrix(basis.lookAt(earth,point.copy(earth).add(target),up));
      camera.quaternion.premultiply(approach).slerp(rotation,smooth(landing,.2,.65));
    }
    const fov = MathUtils.lerp(MathUtils.lerp(MathUtils.lerp(50,72,pull), MathUtils.lerp(64,51,fit),fall),
      portrait < 1 ? 88 : 76, smooth(landing,.65,1));
    if (fov !== camera.fov) { Object.assign(camera, { fov }); camera.updateProjectionMatrix(); }
    camera.updateMatrixWorld();

    const pin = state.marker.current;
    if (pin) {
      const anchor = point.copy(earth).addScaledVector(zenith,earthRadius);
      const behind = across.subVectors(camera.position,anchor).dot(zenith) < 0;
      const visible = state.shot < 1.15 && landing < .72 && across.dot(heading.setFromMatrixColumn(camera.matrixWorld,2)) > 0;
      pin.style.setProperty('visibility',visible ? 'visible' : 'hidden');
      if (visible) {
        anchor.project(camera);
        pin.style.setProperty('left', (anchor.x+1)*50 + '%');
        pin.style.setProperty('top', (1-anchor.y)*50 + '%');
        pin.style.setProperty('opacity',String(1-smooth(landing,.56,.72)));
        pin.toggleAttribute('data-behind',behind);
        pin.toggleAttribute('data-lower',anchor.y < across.copy(earth).project(camera).y);
      }
    }

    // Retain the solar bearing but compress the distance for the wide shot.
    // Parallel light avoids false phase shifts from the compressed spacing.
    light.current.position.copy(earth).addScaledVector(axis,10);
    light.current.target.position.copy(earth);
    light.current.target.updateMatrixWorld();
    const retreat = Math.max(smooth(descend, .12, .9), smooth(landing,.2,.6));
    sun.current.position.copy(earth).addScaledVector(axis, 1.62 * Math.pow(30, retreat));
    // Avoid filling the frame with the enlarged Sun on the near side.
    const sunDistance = camera.position.distanceTo(sun.current.position);
    sun.current.scale.setScalar(Math.min(.2 * Math.pow(5, retreat), .082 * sunDistance));
    const cue = state.sunCue.current;
    if (cue) {
      // In camera space the transverse vector still points toward the Sun
      // behind the viewer, whereas projecting a negative depth flips it.
      const local = across.copy(sun.current.position).applyMatrix4(camera.matrixWorldInverse);
      const half = Math.tan(MathUtils.degToRad(fov/2));
      const edge = Math.max(Math.abs(local.x)/portrait, Math.abs(local.y));
      const visible = smooth((edge + local.z * half) / sunDistance, .02, .16)
        * smooth(edge / sunDistance, .02, .10);
      cue.style.setProperty('opacity', String(visible));
      if (visible > 0) {
        const scale = Math.min((size.width/2-30)/Math.abs(local.x), (size.height/2-78)/Math.abs(local.y));
        cue.style.setProperty('transform', `translate(${local.x * scale}px,${-local.y * scale}px) rotate(${Math.atan2(-local.y,local.x)}rad)`);
      }
    }
    // Keep the disk circular near the edge of the wide lens. The glow
    // plane and the photosphere share a camera-aligned local frame.
    sun.current.quaternion.copy(camera.quaternion);
    sun.current.scale.z *= .32;
    // Center the beam on the solar disk. Keep its width in the image plane
    // so perspective cannot stretch the near edge below the Sun.
    rays.current.position.copy(sun.current.position).addScaledVector(axis,-1.3);
    normal.setFromMatrixColumn(camera.matrixWorld,2);
    up.crossVectors(normal,axis).normalize();
    normal.crossVectors(axis,up).normalize();
    rays.current.quaternion.setFromRotationMatrix(basis.makeBasis(axis,up,normal));
    const shader = beamMaterial.current;
    if (!shader) return;
    shader.uniforms.opacity.value = smooth(pull,.5,1)*(1-smooth(descend,0,.12))*(1-smooth(landing,0,.25));
    if (!reduced) shader.uniforms.elapsed.value += delta;
    rays.current.visible = shader.uniforms.opacity.value > .01;
  }, -1);
  if (mode === 'sky') return null;
  return <>
    <ambientLight intensity={.18} color="#aaccff" />
    <directionalLight ref={light} color="#fff6e7" intensity={9} />
    <group ref={sun}>
      <SunMesh showLabel={false} paused={reduced}/>
      <mesh>
        <planeGeometry args={[12,12]} />
        <shaderMaterial vertexShader={vertex} fragmentShader={glow} transparent depthWrite={false}/>
      </mesh>
    </group>
    <mesh ref={rays}>
      <planeGeometry args={[2.6,.8]}/>
      <shaderMaterial ref={beamMaterial} uniforms={uniforms} vertexShader={vertex} fragmentShader={beams} transparent depthWrite={false}/>
    </mesh>
  </>;
}
