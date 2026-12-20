import { earthWaterGLSL } from './earthWater';
import { Vector3, type MeshStandardMaterial, type Texture } from 'three';

// Both photographic layers rotate with the planet. The light direction
// lives in world space so rotating the chart or the XR model cannot drag
// the night pattern across the continents. Read the map before masking it
// so mip selection remains continuous at sunrise.
const surface = `
  float facingEarth = saturate(dot(normal, normalize(vViewPosition)));
  float rimEarth = 1. - facingEarth;
  float dayEarth = smoothstep(-.14, .22, altitudeEarth);
  float twilightEarth = exp(-abs(altitudeEarth)*14.);
  vec3 blueAir = vec3(.036,.22,.59);
  vec3 airEarth = mix(blueAir, vec3(.68,.21,.046), twilightEarth);
  outgoingLight *= mix(vec3(.24,.35,.56), vec3(2.2), dayEarth);
  #ifdef USE_MAP
    vec3 groundNormal=normalize(earthPoint);
    vec3 surfaceSun=normalize(earthLocalSun);
    float shade=cloudShade(earthClouds,groundNormal,surfaceSun,.003,weatherShift)*cloudStrength;
    outgoingLight*=1.-.47*shade;
    vec3 incident=normalize(mat3(viewMatrix)*earthSun);
    outgoingLight+=seaLight(normal,incident,normalize(vViewPosition),groundNormal,texture2D(waterMask,vMapUv).r,diffuseColor.r)*(1.-.92*shade);
  #endif
  outgoingLight += airEarth * (.055 + dayEarth) * (.052 + .47*pow(rimEarth,2.) + 1.6*pow(rimEarth,5.));
  #ifdef USE_MAP
    float emission = texture2D(blackMarble, vMapUv, -.35).r;
    float night = 1. - smoothstep(-.28, -.035, altitudeEarth);
    outgoingLight += vec3(1.,.52,.19) * nightStrength * night *
      pow(emission,.73) * smoothstep(0.,.24,facingEarth);
  #endif
`;

// The cloud texture is a grayscale coverage image. Clear regions
// must not throw a uniform translucent black veil over the oceans.
const clouds = `
  float cover = sqrt(max(diffuseColor.r,0.));
  float cloudDay = smoothstep(-.18,.15,altitudeEarth);
  diffuseColor.a *= cover * mix(.45,.9,cloudDay);
  outgoingLight = mix(vec3(.012,.019,.037), vec3(.48,.59,.77), cloudDay) *
    (.24 + 1.34*max(0.,altitudeEarth)) * (.38+.62*cover);
  outgoingLight += vec3(.58,.19,.05) * exp(-abs(altitudeEarth)*14.);
`;

export function earthLight() {
  const uniforms = {
    earthSun: { value: new Vector3(0, 0, 1) },
    waterMask: { value: null as Texture | null },
    waterReady: { value: 0 },
    earthClouds: { value: null as Texture | null },
    cloudStrength: { value: 0 },
    weatherShift: { value: 0 },
    blackMarble: { value: null as Texture | null },
    nightStrength: { value: 0 },
  };
  function material(cloud: boolean) {
    return {
      customProgramCacheKey: () => (cloud ? 'earth-weather' : 'earth-lights'),
      onBeforeCompile(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
        Object.assign(shader.uniforms, uniforms);
        const varyings = 'varying vec3 earthPoint,earthLocalSun;\n';
        if (!cloud)
          shader.vertexShader =
            'uniform vec3 earthSun;\n' +
            varyings +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
          #include <begin_vertex>
          // SphereGeometry has Greenwich at +X and the north pole at +Y.
          vec3 s=normalize(earthSun*mat3(modelMatrix));
          earthLocalSun=vec3(s.x,-s.z,s.y);
          earthPoint=vec3(position.x,-position.z,position.y);
          `,
            );
        shader.fragmentShader =
          'uniform vec3 earthSun;\n' +
          (cloud
            ? ''
            : varyings +
              earthWaterGLSL +
              'uniform sampler2D blackMarble,earthClouds; uniform float nightStrength,cloudStrength,weatherShift;\n') +
          shader.fragmentShader.replace(
            '#include <opaque_fragment>',
            `
            float altitudeEarth = dot(inverseTransformDirection(normal,viewMatrix),earthSun);
            ${cloud ? clouds : surface}
            #include <opaque_fragment>
          `,
          );
      },
    };
  }
  function update(lights: Texture | null, water: Texture | null, cloudMap: Texture | null) {
    uniforms.waterMask.value = water;
    uniforms.waterReady.value = Number(!!water);
    uniforms.earthClouds.value = cloudMap;
    uniforms.cloudStrength.value = Number(!!cloudMap);
    uniforms.blackMarble.value = lights;
    uniforms.nightStrength.value = lights ? 2.6 : 0;
  }
  function align(surfaceAngle: number, cloudAngle: number) {
    uniforms.weatherShift.value = ((surfaceAngle - cloudAngle) / (2 * Math.PI)) % 1;
  }
  return { align, update, uniforms, surface: material(false), clouds: material(true) };
}
