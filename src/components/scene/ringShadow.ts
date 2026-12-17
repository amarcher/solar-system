import { createContext } from 'react';
import { type RingFeature, ringFrame, ringFrames, bandRequest } from '../../data/ringBands';
import { Vector3, type MeshStandardMaterial, type Texture } from 'three';
import { planetRingOuterMultiplier } from '../../utils/planetExtent';

export function ringLight(id: string, texture: Texture) {
  const frame = ringFrame(id)!;
  return {
    ringBands: { value: texture },
    ringInner: { value: frame.inner / frame.radius },
    ringOuter: { value: planetRingOuterMultiplier(id) },
    ringSun: { value: new Vector3() },
  };
}
export type RingLight = ReturnType<typeof ringLight>;

// Work in planet radii so chart magnification and headset scaling cancel.
// Follow the ray toward the Sun to the equatorial plane. Alpha is the
// illustrated ring density, not a measurement of optical depth.
export function ringShadow(
  light: RingLight,
  base?: {
    onBeforeCompile: (shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) => void;
    customProgramCacheKey: () => string;
  },
) {
  return {
    customProgramCacheKey: () => (base?.customProgramCacheKey() ?? 'chart') + '-ring-shadow',
    onBeforeCompile(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
      base?.onBeforeCompile(shader);
      Object.assign(shader.uniforms, light);
      const surface = 'varying vec3 ringSurface, ringPole;\n';
      shader.vertexShader =
        surface +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
        #include <begin_vertex>
        ringSurface=normalize(mat3(modelMatrix)*position);
        ringPole=normalize(modelMatrix[1].xyz);
      `,
        );
      shader.fragmentShader =
        surface +
        `
        uniform sampler2D ringBands;
        uniform vec3 ringSun;
        uniform float ringInner, ringOuter;
        float ringVisibility(){
          vec3 p=normalize(ringSurface);
          float elevation=dot(ringSun,ringPole);
          float t=-dot(p,ringPole)*(elevation<0.?-1.:1.)/max(.001,abs(elevation));
          float u=(length(p+t*ringSun)-ringInner)/(ringOuter-ringInner);
          // Evaluate derivatives before masking. Filter unresolved gaps and
          // fade at equinox rather than dividing by a near-zero elevation.
          float footprint=max(fwidth(u),.002);
          float density=texture2D(ringBands,vec2(u,.5),0.35).a;
          float coverage=smoothstep(-footprint,footprint,u)*(1.-smoothstep(1.-footprint,1.+footprint,u));
          float day=smoothstep(.0,.085,dot(p,ringSun));
          float resolved=smoothstep(.001,.018,abs(elevation))*(1.-smoothstep(.5,2.,footprint));
          return 1.-.94*day*step(0.,t)*coverage*resolved*density;
        }
      ` +
        shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `
        #include <lights_fragment_end>
        float transmissionFromRings=ringVisibility();
        reflectedLight.directDiffuse*=transmissionFromRings;
        reflectedLight.directSpecular*=transmissionFromRings;
      `,
        );
    },
  };
}

export type RingMesh = import('three').Mesh<import('three').RingGeometry, import('three').ShaderMaterial>;

export type RingContact = { ring: RingMesh; feature: RingFeature };
export const RingPointer = createContext<{
  id: 'saturn' | 'uranus';
  press: (contact: RingContact) => void;
  move: (point: Vector3) => void;
  leave: () => void;
} | null>(null);

export function traceBand(ring: RingMesh, id: 'saturn' | 'uranus', band: RingFeature) {
  const u = ring.material.uniforms;
  u.cueRadius.value = band.center / ringFrames[id].radius;
  u.cueHalf.value = band.half / ringFrames[id].radius;
  ring.userData.cueUntil = performance.now() + 6500;
  ring.userData.band = band;
}

export const ringHint =
  'Offer “where is the ring shadow?” for a reading of the current model. Offer “point out the Cassini Division” at Saturn or “show the Epsilon ring” at Uranus. Wait for confirmation.';

export function ringAnswer(message: string, id: string | undefined, root: import('three').Object3D | null) {
  if (!root || (id !== 'saturn' && id !== 'uranus')) return;
  const q = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '');
  const follow =
    /^(?:what(?:'s| is) (?:this|that)(?: ring| gap| band)?|tell me (?:more )?about (?:this|that)(?: ring| gap| band)?|how (?:wide|far out) is (?:it|this|that)(?: ring| gap| band)?)$/.test(
      q,
    );
  const band = bandRequest(id, q);
  if (
    !follow &&
    !band &&
    !/^(?:where(?: is|'s| are) (?:the |that )?(?:ring shadows?|rings' shadow|shadow of the rings)|(?:do|can) (?:the )?rings (?:cast|make) (?:a shadow|shadows)|which (?:side|hemisphere) (?:is lit|is in shadow|has the ring shadow)|how high is the sun above the (?:rings|ring plane))$/.test(
      q,
    )
  )
    return;
  const axis = root.getObjectByName('planet-axis-' + id);
  const ring = axis?.getObjectByName('rings') as RingMesh | undefined;
  const ray = ring?.material.uniforms.ringSun?.value;
  if (!ring || !ray || ray.lengthSq() < 0.9) return 'Wait for the ring lighting to load.';
  if (follow) {
    const selected: RingFeature | undefined = ring.userData.band;
    if (!selected || performance.now() > ring.userData.cueUntil) return;
    const width =
      id === 'saturn'
        ? ' The radial span is about ' + (selected.high - selected.low).toLocaleString('en-US') + ' km.'
        : ' The display width is illustrative. Do not give it as the measured width.';
    return 'Stay here. ' + selected.description + width + ' Source ' + ringFrames[id].source;
  }
  if (band) {
    const frame = ringFrames[id];
    traceBand(ring, id, band);
    return (
      'Stay here. A temporary gold guide marks the ' +
      band.label +
      ' location. ' +
      band.description +
      ' The guide is widened for visibility. It may be hidden at this angle. Source ' +
      frame.source
    );
  }
  const sine = new Vector3(0, 0, -1).transformDirection(ring.matrixWorld).dot(ray);
  const degrees = (Math.asin(Math.min(1, Math.abs(sine))) * 180) / Math.PI;
  const direction = id === 'saturn' ? (sine > 0 ? 'southern' : 'northern') : 'opposite';
  const shadow =
    degrees < 1
      ? 'Sunlight runs almost along the rings, so their shadow is very thin and may disappear here.'
      : 'The rings cast a shadow on the ' +
        direction +
        ' side of the equator, away from the Sun. The planet also casts its own shadow across the rings.';
  return (
    'Stay here. In this model, sunlight meets the ring plane at ' +
    degrees.toFixed(1) +
    ' degrees. ' +
    shadow +
    ' The camera may hide either shadow. The bands and shadow strength are illustrative.'
  );
}
