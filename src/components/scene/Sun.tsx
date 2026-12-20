import { useFocusedSpace } from '../../sceneLayout/useFocusedSpace';
import { exploreGlobeScale } from '../../sceneLayout/systemFraming';
import { AdditiveBlending, BackSide } from 'three';
import { GlobeSizing, LabelLayout, leaderStyle } from './labelLayout';
import { useContext, useRef, useMemo } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import type { Mesh, ShaderMaterial } from 'three';
import { useLabelBelow } from './useLabelBelow';
import './SceneLabels.css';

const SUN_RADIUS = 2.0;

/* ── Sun surface shader ─────────────────────────────────────────────── */

const vertexShader = `
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  void main() {
    vPosition = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vViewDir = normalize(-mvPos.xyz);
    gl_Position = projectionMatrix * mvPos;
  }
`;

const fragmentShader = `
  uniform float uTime;
  varying vec3 vPosition;
  varying vec3 vNormal;
  varying vec3 vViewDir;

  /* ── Noise ─────────────────────────────────────────────────────────── */
  /* Sampled in 3D from the point on the sphere, not from the flat texture
     coordinates: a flat pattern wrapped round a ball leaves a seam where
     its two edges meet and pinches at the poles. */
  float hash(vec3 p) {
    return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453);
  }

  float noise(vec3 p) {
    vec3 i = floor(p);
    vec3 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash(i), hash(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 0.0)), hash(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash(i + vec3(0.0, 0.0, 1.0)), hash(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash(i + vec3(0.0, 1.0, 1.0)), hash(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float fbm(vec3 p) {
    float v = 0.0, a = 0.5;
    // rotate octaves for variety
    mat3 rot = mat3(0.8, 0.6, 0.0, -0.36, 0.48, 0.8, 0.48, -0.64, 0.6);
    for (int i = 0; i < 5; i++) {
      v += a * noise(p);
      p = rot * p * 2.0;
      a *= 0.5;
    }
    return v;
  }

  /* ── Domain warping — makes the pattern more organic ──────────────── */
  float warpedFbm(vec3 p, float t) {
    vec3 q = vec3(
      fbm(p + t * 0.12),
      fbm(p + vec3(5.2, 1.3, 7.1) - t * 0.08),
      fbm(p + vec3(2.6, 6.4, 3.9) + t * 0.05)
    );
    vec3 r = vec3(
      fbm(p + 4.0 * q + vec3(1.7, 9.2, 4.4) + t * 0.06),
      fbm(p + 4.0 * q + vec3(8.3, 2.8, 6.1) - t * 0.10),
      fbm(p + 4.0 * q + vec3(3.1, 5.7, 0.9) + t * 0.07)
    );
    return fbm(p + 4.0 * r);
  }

  void main() {
    vec3 dir = normalize(vPosition);
    float t = uTime;

    /* Primary surface pattern — domain-warped FBM */
    float n1 = warpedFbm(dir * 1.3, t);
    /* Secondary faster-moving detail layer */
    float n2 = fbm(dir * 3.0 + t * 0.2);

    /* Sunspot simulation — dark patches where noise dips low */
    float spotNoise = fbm(dir * 0.9 + vec3(11.0, 3.0, 7.0) + t * 0.03);
    float spots = smoothstep(0.25, 0.35, spotNoise);

    /* Sun color palette */
    vec3 core      = vec3(1.0, 0.45, 0.05);  // deep orange-red
    vec3 mid       = vec3(1.0, 0.72, 0.18);  // amber
    vec3 bright    = vec3(1.0, 0.92, 0.65);  // pale yellow
    vec3 spotColor = vec3(0.7, 0.3, 0.05);   // dark orange for spots

    vec3 color = mix(core, mid, n1);
    color = mix(color, bright, n2 * 0.4);
    color = mix(spotColor, color, spots);

    /* Limb darkening — Eddington approximation */
    float cosTheta = dot(vViewDir, vNormal);
    float limb = 0.4 + 0.6 * cosTheta;
    color *= limb;

    /* Slight emissive boost at granule edges */
    float granule = fbm(dir * 5.0 + t * 0.15);
    color += vec3(1.0, 0.85, 0.5) * smoothstep(0.55, 0.65, granule) * 0.15;

    gl_FragColor = vec4(color, 1.0);
  }
`;

/* ── Component ──────────────────────────────────────────────────────── */

interface SunMeshProps {
  room?: import('../../sceneLayout/background').Background;
  overview?: boolean;
  onClick?: () => void;
  showLabel?: boolean;
  paused?: boolean;
}

export function SunMesh({ room, overview, onClick, showLabel = true, paused = false }: SunMeshProps) {
  const space = useFocusedSpace();
  const padding = useRef<Mesh>(null);
  const meshRef = useRef<Mesh>(null);
  const matRef = useRef<ShaderMaterial>(null);

  const surfaceUniforms = useMemo(() => ({
    uTime: { value: 0 },
  }), []);

  // Clear the surface plus a little of the bloom glow.
  const chart = useContext(GlobeSizing);
  const labels = useContext(LabelLayout);
  const side = labels.get('sun');
  const leader = labels.leaders.get('sun');
  const labelRef = useLabelBelow(SUN_RADIUS * 1.08, { side });

  useFrame(({ camera, size }, delta) => {
    if (padding.current) padding.current.scale.setScalar(
      Math.max(1e-6, space.background.padding('sun', Math.min(size.width, size.height))),
    );
    meshRef.current?.parent?.scale.setScalar(overview ? exploreGlobeScale(camera.position.length(), true) : (room ?? space.background).scale('sun'));
    if (paused) return;
    if (matRef.current) matRef.current.uniforms.uTime.value += delta;
    if (meshRef.current) meshRef.current.rotation.y += delta * 0.05;
  });

  return (
    <group
      onClick={onClick && ((event) => { event.stopPropagation(); onClick(); })}
      onPointerOver={() => { document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { document.body.style.cursor = ''; }}
    >
      {/* A faint solar corona at chart scale. Back faces keep planets and
          the solar disk in front. Its size follows the true angular limb. */}
      {chart && <mesh raycast={()=>{}}>
        <sphereGeometry args={[SUN_RADIUS*3.5,48,32]}/>
        <shaderMaterial
          side={BackSide} blending={AdditiveBlending} transparent depthWrite={false}
          vertexShader={coronaVertex} fragmentShader={coronaFragment}
        />
      </mesh>}
      {onClick && !showLabel && <mesh visible={false} ref={padding} userData={{planetHitArea:true,overview:true}}>
        <sphereGeometry args={[1,16,12]} />
        <meshBasicMaterial />
      </mesh>}
      <mesh ref={meshRef} userData={{destination:{kind:'sun',id:'sun',name:'Sun'}}}>
        <sphereGeometry args={[SUN_RADIUS, 64, 64]} />
        <shaderMaterial
          ref={matRef}
          vertexShader={vertexShader}
          fragmentShader={fragmentShader}
          uniforms={surfaceUniforms}
        />
      </mesh>

      {showLabel && (side !== 'hidden' || chart) && (
        <group ref={labelRef}>
          <Html center style={{ pointerEvents: 'none' }}>
            <button
              type="button"
              className={`scene-label scene-label--sun scene-label--${leader ? 'leader' : side ?? 'below'}`}
              style={leaderStyle(leader)}
              aria-label="Explore the Sun"
              onClick={(e) => { e.stopPropagation(); onClick?.(); }}
            >
              Sun
            </button>
          </Html>
        </group>
      )}
    </group>
  );
}

// Impact parameter of each viewing ray in photosphere radii. Calculate
// from centre and ray rather than interpolated normals on the proxy sphere.
const coronaVertex=`
varying vec3 ray;
varying vec3 center;
void main(){
  center=modelViewMatrix[3].xyz/length(modelViewMatrix[0].xyz)/${SUN_RADIUS.toFixed(1)};
  vec4 v=modelViewMatrix*vec4(position,1.);
  ray=v.xyz;
  gl_Position=projectionMatrix*v;
}`;
const coronaFragment=`
varying vec3 ray;
varying vec3 center;
void main(){
  vec3 direction=normalize(ray);
  vec3 limb=direction*dot(center,direction)-center;
  float h=max(0.,length(limb)-1.);
  float a=atan(limb.y,limb.x+1.e-6);
  float rays=.78+.13*cos(7.*a+sin(4.*a))+.09*cos(19.*a+sin(7.*a));
  float density=.62*exp(-10.*h)+.28*exp(-2.8*h)*rays+.065*exp(-1.45*h);
  float fade=smoothstep(4.,8.,length(center))*(1.-smoothstep(1.7,2.45,h));
  gl_FragColor=vec4(vec3(1.,.56,.17)*density*fade,1.);
}`;
