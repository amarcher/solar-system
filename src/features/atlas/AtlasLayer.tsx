import { romanOrion } from './romanOrion';
import { abell } from './abell';
import { galaxyShader, useGalaxyDetails } from './GalaxyDetails';
import { createPortal, useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { Scene, MathUtils, TextureLoader, SRGBColorSpace, type ShaderMaterial } from 'three';
import { MilkyWay } from '../../components/scene/CelestialLayers';
import { ConstellationLines } from '../../components/scene/ConstellationLines';
import { RealisticStarField } from '../../components/scene/RealisticStarField';
import { mosaicGeometry, orionPair, romanUv } from './mosaics';

import type { Atlas } from './targets';

function Mosaic({ atlas }: { atlas: Atlas }) {
  const image = atlas.plate.image!;
  const material = useRef<ShaderMaterial>(null);
  const state = useSyncExternalStore(atlas.subscribe, atlas.snapshot);
  const requested = state === 'loading';
  const details = useGalaxyDetails(image, state === 'photo');
  useEffect(() => {
    const mat = material.current!;
    return () => {
      mat.uniforms.image.value?.dispose();
      mat.uniforms.image.value = null;
      mat.uniforms.infrared.value?.dispose();
      mat.uniforms.infrared.value = null;
    };
  }, [atlas]);
  useEffect(() => {
    if (!requested) return;
    const mat = material.current!;
    if (mat.uniforms.image.value) {
      atlas.setExposure('photo');
      return;
    }
    let cancelled = false;
    const loader = new TextureLoader();
    const sources = image === orionPair ? [image.src, romanOrion.src] : [image.src];
    Promise.allSettled(sources.map(src => loader.loadAsync(src))).then(results => {
      const textures = results.flatMap(r => r.status === 'fulfilled' ? [r.value] : []);
      if (cancelled || atlas.snapshot() !== 'loading' || textures.length !== sources.length) {
        textures.forEach(texture => texture.dispose());
        if (!cancelled && atlas.snapshot() === 'loading') atlas.setExposure('error');
        return;
      }
      textures.forEach(texture => { texture.colorSpace = SRGBColorSpace; });
      mat.uniforms.image.value = textures[0];
      mat.uniforms.infrared.value = textures[1] ?? null;
      atlas.setExposure('photo');
    });
    return () => {
      cancelled = true;
    };
  }, [atlas, requested, image]);
  useFrame(() => {
    const mat = material.current!;
    mat.uniforms.split.value = atlas.split();
    mat.uniforms.strength.value = MathUtils.smoothstep(atlas.mix, 0.27, 0.8);
    // Keep Roman's incomplete outer rows masked through the camera roll.
    // Release the radial blend only once the footprint fills the screen.
    mat.uniforms.feather.value =
      1 - MathUtils.smoothstep(atlas.mix, image.telescope === 'Roman' ? 0.964 : 0.87, 1);
    mat.visible = !!mat.uniforms.image.value && mat.uniforms.strength.value > 0;
  }, 9);
  const uniforms = useMemo(
    () => ({
      ...details,
      inset: { value: image === romanOrion ? .1 : image.telescope === 'Roman' && image !== abell ? 0.07 : 0 },
      image: { value: null },
      infrared: { value: null }, split: { value: .5 },
      strength: { value: 0 },
      feather: { value: 1 },
    }),
    [image,details],
  );
  const geometry = useMemo(() => mosaicGeometry(image), [image]);
  return (
    <mesh geometry={geometry} renderOrder={1000}>
      <shaderMaterial
        uniforms={uniforms}
        vertexShader={`
      varying vec2 coords, clipX;
      void main(){
        coords=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        clipX = gl_Position.xw;
      }`}
        fragmentShader={`
      ${details ? galaxyShader : ''}
      uniform sampler2D image;
      ${image === orionPair ? romanUv + 'uniform sampler2D infrared; uniform float split;' : ''}
      uniform float strength, feather, inset;
      varying vec2 coords, clipX;
      void main(){
        float edge=smoothstep(.24,.5,distance(coords,vec2(.5)));
        vec2 margin=min(coords,1.-coords);
        float coverage=smoothstep(inset-.023,inset,min(margin.x,margin.y));
        vec3 sampleColor=texture2D(image,coords).rgb;
        ${image === orionPair ? `
        vec3 other = texture2D(infrared,romanUv(coords)).rgb;
        if (.5+.5*clipX.x/clipX.y > split) sampleColor = other;` : ''}
        ${details ? 'sampleColor=cluster(sampleColor,coords);' : ''}
        gl_FragColor=vec4(sampleColor,coverage*strength*(1.-edge*feather));
        #include <colorspace_fragment>
      }`}
        ref={material}
        depthTest={false}
        depthWrite={false}
        transparent
        toneMapped={false}
      />
    </mesh>
  );
}

// Render last on the existing WebGL canvas. Its main camera and the
// ongoing flight keep their state while the reader looks at the chart.
export function AtlasLayer({ atlas }: { atlas: Atlas }) {
  useSyncExternalStore(atlas.subscribe, atlas.snapshot);
  const local = useMemo(() => new Scene(), []);
  const reduced = useMemo(() => matchMedia('(prefers-reduced-motion: reduce)'), []);
  useFrame(({ gl, size }) => {
    const eye = (atlas.previous ?? atlas).camera(size.width / size.height, performance.now(), reduced.matches);
    gl.setRenderTarget(null);
    gl.clear();
    gl.render(local, eye);
  }, 10);
  return createPortal(
    <>
      {atlas.previous && <Mosaic key={atlas.previous.field.id} atlas={atlas.previous} />}
      {atlas.plate.image && <Mosaic key={atlas.field.id} atlas={atlas} />}
      <MilkyWay opacity={0.54} />
      <ConstellationLines showNames={false} />
      <RealisticStarField sizeScale={1.95} />
    </>,
    local,
  );
}
