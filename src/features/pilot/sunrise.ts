import { DataTexture, LinearFilter, MathUtils, RedFormat, Vector3 } from 'three';
import { east, tycho } from './tycho';
import { tychoArrival } from './tychoFlight';

export const sunriseDuration = 42;
export type DawnLight = {
  shadowGain?: number;
  sky?: ReturnType<typeof import('./tychoSky').tychoSky>;
  angle: number;
  direction: Vector3;
};
export function sunriseAim() {
  // Look a little north of east to leave room for the receding shadows.
  const aim = tychoArrival(6);
  return { ...aim, yaw: -1.49, pitch: -0.165, zoom: 0.6, sunrise: { seconds: 0 } };
}
export function advanceSunrise(clock: { seconds: number }, delta: number) {
  clock.seconds = MathUtils.clamp(clock.seconds + delta, 0, sunriseDuration);
  return solarElevation(clock.seconds);
}
export function solarElevation(seconds: number) {
  // Slow near first light (about 5.8 degrees), then reveal the full basin.
  const t = MathUtils.clamp(seconds / sunriseDuration, 0, 1);
  return 3.5 + 10 * t + 8 * t * t;
}
export function morningSun(angle: number, rotation: number, out: Vector3) {
  const rad = MathUtils.degToRad(angle);
  return out
    .copy(east)
    .multiplyScalar(Math.cos(rad))
    .addScaledVector(tycho, Math.sin(rad))
    .applyAxisAngle(pole, rotation);
}
const pole = new Vector3(0, 1, 0);
function map(bytes: Uint8Array, width: number, height: number) {
  const texture = new DataTexture(bytes, width, height, RedFormat);
  texture.minFilter = texture.magFilter = LinearFilter;
  texture.needsUpdate = true;
  return texture;
}
let pending: Promise<void> | undefined;
export let horizons: { rim: DataTexture; floor: DataTexture } | undefined;
export function loadHorizons() {
  return (pending ??= fetch('/terrain/tycho-east.bin')
    .then(async (response) => {
      if (!response.ok || !response.body) throw Error('Sunrise unavailable');
      const bytes = new Uint8Array(
        await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(),
      );
      const split = 1024 * 1024;
      if (bytes.length !== split + 2048 * 3584) throw Error('Incomplete horizons');
      horizons = {
        rim: map(bytes.subarray(0, split), 1024, 1024),
        floor: map(bytes.subarray(split), 2048, 3584),
      };
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}
