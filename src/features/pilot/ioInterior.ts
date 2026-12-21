import { Vector3, type MeshStandardMaterial } from 'three';
import { solveElliptic } from '../../astronomy/keplerOrbit';
import { displayEccentricity } from './resonance';

export const ioInteriorSource = 'https://science.nasa.gov/photojournal/ios-interior-artists-concept/';
export const ioInteriorNote =
  'Juno measurements suggest a mostly solid mantle with pockets of melt. A shallow global magma ocean appears unlikely. The cut, layer sizes and glowing seams are illustrative. The gold seams brighten as Io changes shape. They do not measure temperature or predict eruptions.';
export const ioInteriorHint = 'Offer “Show me inside Io” for an illustrated cross section.';
export const flexHint = 'The two copper arcs on Io’s track show where the illustrated tide changes fastest. Select a diamond or say “show me the next flex peak”. The glow traces changing tides, not temperature.';
export const ioInteriorBrief =
  '[Inside Io] Europa and Ganymede help keep Io’s orbit oval. Jupiter’s changing tide flexes the rock. Internal friction converts some of that work to heat. Watch the gold seams brighten while the shape changes. On circular tracks they stay steady because this model isolates the effect of changing distance. The orange center represents the core. Say “compare circular orbits”, “restore eccentric orbits” or “close the cutaway”. ' +
  ioInteriorNote + ' ' + flexHint;
export function ioInteriorRequest(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:could|would|can) (?:you|we) )?(?:please )?/, '');
  if (
    /^(?:see|look|show(?: me| us)?|go|take me) inside io$|^(?:open|show(?: me)?|reveal) (?:the )?(?:io|io['’]s) (?:cutaway|interior)$/.test(
      q,
    )
  )
    return 'open';
  if (/^(?:close|hide) (?:the |io['’]s )?(?:cutaway|interior)$|^show (?:me )?io['’]s exterior$/.test(q))
    return 'close';
  if (
    /^(?:what (?:is|are) (?:the |those |these )?(?:gold |glowing )?(?:seams|lines|cracks)|why (?:is it glowing|does io heat up)|what['’]s inside io|does io have a magma ocean)$/.test(
      q,
    )
  )
    return 'explain';
}

// Squared rate of change of the staged r^-3 forcing, scaled against
// the oval orbit. A visual cue only, not a material or thermal model.
export function flexActivity(mean: number, e: number) {
  return flexAtAnomaly(solveElliptic(mean, e), e);
}
export function flexAtAnomaly(E:number, e:number) {
  const rate = ((e / displayEccentricity('io')) * Math.sin(E)) / (1 - e * Math.cos(E)) ** 5;
  return Math.min(1, rate * rate);
}
export function ioSlice() {
  const normalA = new Vector3(),
    normalB = new Vector3();
  const activity = { value: 0 };
  const oval = { value: 1 };
  return {
    normalA,
    normalB,
    activity, oval,
    update(mean: number, e: number) {
      oval.value = e / displayEccentricity('io');
      activity.value = flexActivity(mean, e);
    },
    cut(shader: Parameters<MeshStandardMaterial['onBeforeCompile']>[0]) {
      shader.uniforms.wallA = { value: normalA };
      shader.uniforms.wallB = { value: normalB };
      shader.vertexShader =
        'varying vec3 crust;\n' +
        shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncrust=position;');
      shader.fragmentShader =
        'uniform vec3 wallA,wallB;varying vec3 crust;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          '#include <clipping_planes_fragment>\nif(dot(crust,wallA)>0. && dot(crust,wallB)>0.)discard;',
        );
    },
  };
}
