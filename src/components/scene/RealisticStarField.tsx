import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, ShaderMaterial } from 'three';
import { loadStarCatalog, type StarCatalog } from '../../data/stars';
import { equatorialToCartesian, starAppearance } from '../../astronomy/celestialCoordinates';

function colorTempToRGB(temp: number): [number, number, number] {
  const t = temp / 100;
  let r: number, g: number, b: number;

  if (t <= 66) {
    r = 255;
    g = 99.4708025861 * Math.log(t) - 161.1195681661;
    b = t <= 19 ? 0 : 138.5177312231 * Math.log(t - 10) - 305.0447927307;
  } else {
    r = 329.698727446 * Math.pow(t - 60, -0.1332047592);
    g = 288.1221695283 * Math.pow(t - 60, -0.0755148492);
    b = 255;
  }

  return [
    Math.max(0, Math.min(255, r)) / 255,
    Math.max(0, Math.min(255, g)) / 255,
    Math.max(0, Math.min(255, b)) / 255,
  ];
}

interface RealisticStarFieldProps {
  dimRef?: React.RefObject<number>;
  horizon?: boolean;
  sizeScale?: number;
  system?: boolean;
}

const vertexShader = /* glsl */ `
  attribute float size;
  attribute float brightness;
  uniform float uPixelRatio;
  uniform bool uSystem;
  varying float vSpan;
  varying float vFalloff;
  varying vec3 vColor;
  varying float vBrightness;
  varying float vAltitude;
  void main() {
    vColor = color;
    vBrightness = brightness;
    vec3 worldDirection = mat3(modelMatrix) * position;
    vAltitude = normalize(worldDirection).y;
    gl_Position = projectionMatrix * vec4(mat3(viewMatrix) * worldDirection, 1.0);
    gl_Position.z = gl_Position.w;
    // Cover several fragments even for faint points at device ratio 1.
    // A tightly clipped one-pixel sprite vanishes between pixel centres.
    // Give faint stars a minimum width in drawing-buffer pixels before
    // the wide lens magnifies them. Keep 3.5 sigma on each side.
    float width = (.16 + .38*brightness) * uPixelRatio;
    float variance = width*width + .20;
    vSpan = uSystem ? ceil((4. + size * 2.) * uPixelRatio) : ceil(7. * sqrt(variance));
    // Half the Gaussian exponent for a radius in units of half a sprite.
    vFalloff = -.0625 * vSpan * vSpan / variance;
    gl_PointSize = vSpan;
  }
`;

const fragmentShader = /* glsl */ `
  uniform float uOpacity;
  uniform float uPixelRatio;
  uniform bool uHorizon;
  uniform bool uSystem;
  varying float vSpan;
  varying float vFalloff;
  varying vec3 vColor;
  varying float vBrightness;
  varying float vAltitude;
  void main() {
    if (uHorizon && vAltitude < 0.0) discard;
    float radius = length(gl_PointCoord - 0.5) * 2.0;
    if (radius >= 1.0) discard;
    if (uSystem) {
      float r = .5 * radius * vSpan / uPixelRatio;
      float sigma = .39 + .61*vBrightness;
      float core = exp(-.5*r*r/(sigma*sigma));
      float halo = exp(-.065*r*r) * (1.-smoothstep(.62,1.,radius));
      float flux = vBrightness * (.16 + 1.25*vBrightness);
      vec3 energy = (core*mix(vColor,vec3(1.),.32) + halo*.105*flux*vColor)*flux;
      gl_FragColor = vec4(energy*uOpacity, 1.);
    } else {
      float flux = vBrightness * vBrightness * (.64 + 1.3 * vBrightness);
      vec3 tint = mix(vColor, vec3(1.), .27);
      // Additive blending multiplies RGB by alpha. Split the light
      // between them so the star also fades at its edges in passthrough.
      float light = sqrt(flux) * exp(vFalloff * radius * radius);
      gl_FragColor = vec4(tint * light, min(1., light) * uOpacity);
    }
    #include <colorspace_fragment>
  }
`;

export function RealisticStarField({ sizeScale = 1, dimRef, horizon = false, system = false }: RealisticStarFieldProps = {}) {
  const [catalog, setCatalog] = useState<StarCatalog | null>(null);
  const material = useRef<ShaderMaterial>(null);
  const uniforms = useMemo(() => ({ uSystem: { value: system }, uOpacity: { value: 0.9 }, uPixelRatio: { value: 1 }, uHorizon: { value: horizon } }), [horizon, system]);

  useEffect(() => {
    let active = true;
    loadStarCatalog().then((value) => { if (active) setCatalog(value); }).catch(() => {});
    return () => { active = false; };
  }, []);

  useFrame(({ gl }) => {
    if (!material.current) return;
    material.current.uniforms.uOpacity.value = 0.9 * (1 - (dimRef?.current ?? 0));
    material.current.uniforms.uPixelRatio.value = gl.getPixelRatio() * sizeScale;
  });

  const geometry = useMemo(() => {
    if (!catalog) return null;
    const positions = new Float32Array(catalog.stars.length * 3);
    const colors = new Float32Array(catalog.stars.length * 3);
    const sizes = new Float32Array(catalog.stars.length);
    const brightness = new Float32Array(catalog.stars.length);
    const color = new Color();
    catalog.stars.forEach(([ra, dec, mag, temperature], index) => {
      positions.set(equatorialToCartesian(ra, dec, 200), index * 3);
      color.setRGB(...colorTempToRGB(temperature)).convertSRGBToLinear().toArray(colors, index * 3);
      const appearance = starAppearance(mag);
      sizes[index] = appearance.size;
      brightness[index] = appearance.brightness;
    });
    // Keep the attributes attached until disposal. Removing them as child
    // elements first prevents Three from releasing the four GPU buffers.
    const stars = new BufferGeometry();
    stars.setAttribute('position', new BufferAttribute(positions, 3));
    stars.setAttribute('color', new BufferAttribute(colors, 3));
    stars.setAttribute('size', new BufferAttribute(sizes, 1));
    stars.setAttribute('brightness', new BufferAttribute(brightness, 1));
    return stars;
  }, [catalog]);
  useEffect(() => () => geometry?.dispose(), [geometry]);

  if (!geometry) return null;
  return (
    <points geometry={geometry} frustumCulled={false} renderOrder={-90} raycast={() => {}}>
      <shaderMaterial ref={material} uniforms={uniforms} vertexShader={vertexShader} fragmentShader={fragmentShader}
        vertexColors transparent depthWrite={false} blending={AdditiveBlending} toneMapped={false} />
    </points>
  );
}
