import { useEffect, useState } from 'react';
import { stormScale } from './stormScale';

// Wong et al. 2021, grs19opal-d12, June 26 2019. Grid nodes run
// west to east, south to north. See scripts/assets/jupiter_wind.py.
export const windSource = 'https://archive.stsci.edu/hlsp/grs-wfc3/';
export const gridWidth = 201,
  gridHeight = 141;
export const center = { x: 310 - 286.8374, y: 40 - 22.94196 };
export const quantum = 1.1e-6; // degrees per second
export type Winds = 'off' | 'flow' | 'still';

export function windRequest(message: string, comparing: boolean): Winds | undefined {
  const text = message
    .toLowerCase()
    .replace(/[.,!?]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:could|can|would) (?:you|we|i) /, '')
    .replace(/^please /, '');
  if (
    /^(?:show(?: me| us)?|see|trace|animate) (?:the )?(?:wind(?:s| trails)?|airflow) (?:in|on|around|of) (?:the |jupiter['’]s )?(?:great )?red spot$/.test(
      text,
    ) ||
    /^(?:show(?: me| us)? )?how (?:the )?great red spot (?:spins|rotates)$/.test(text)
  )
    return 'flow';
  if (!comparing) return;
  if (/^(?:show(?: me| us)?|play|resume|trace|animate) (?:the )?wind(?:s| trails)?$/.test(text))
    return 'flow';
  if (/^(?:pause|freeze) (?:the )?wind(?:s| trails)?$/.test(text)) return 'still';
  if (/^(?:stop|hide|remove) (?:the )?wind(?:s| trails)?$/.test(text)) return 'off';
}

let pending: Promise<Uint8Array> | undefined;
function load() {
  return (pending ??= fetch('/scenes/grs-wfc3-2019.bin')
    .then(async (response) => {
      if (!response.ok) throw Error('Wind field unavailable');
      const grid = new Uint8Array(await response.arrayBuffer());
      if (grid.length !== gridWidth * gridHeight * 2) throw Error('Incomplete wind field');
      return grid;
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    }));
}

export function useWindGrid(enabled: boolean) {
  const [grid, set] = useState<Uint8Array | null>();
  useEffect(() => {
    if (!enabled) return;
    let live = true;
    load().then(
      (data) => {
        if (live) set(data);
      },
      () => {
        if (live) set(null);
      },
    );
    return () => {
      live = false;
    };
  }, [enabled]);
  return enabled ? grid : undefined;
}

export function windBrief(state: Winds, grid?: Uint8Array | null, reduced = false) {
  if (state === 'off') return ' Offer “show the winds”.';
  if (!grid)
    return grid === null
      ? ' Wind measurements unavailable.'
      : ' Loading the wind field. Wait for confirmation.';
  return (
    ' ' +
    (reduced
      ? 'Still wind paths. Reduced motion is on.'
      : state === 'flow'
        ? 'Wind trails moving. Offer “pause winds”.'
        : 'Wind trails held. Offer “resume winds”.') +
    ' Illustrative paths through a fixed wind field derived from Hubble cloud tracking on June 26, 2019. Five hours per second during playback. Follow the bright tips. The fast rim circulates counterclockwise with a slower center. Wind flows west above the oval and east below. The smoothed peak along the ring was about 134 metres per second. This is a historical illustration, not a current forecast. Offer “hide winds”. Source: Wong et al. 2021 ' +
    windSource
  );
}

// Bilinear sample at a displacement in degrees east and north of the
// published center. Align that center with the visible oval in the RGB map.
export function sampleWind(grid: Uint8Array, x: number, y: number, out: { x: number; y: number }) {
  const u = (x + center.x) * 4,
    v = (y + center.y) * 4;
  if (u < 0 || u >= gridWidth - 1 || v < 0 || v >= gridHeight - 1) {
    out.x = out.y = 0;
    return;
  }
  const i = Math.floor(u),
    j = Math.floor(v);
  const a = u - i,
    b = v - j;
  const p = (i + j * gridWidth) * 2,
    q = p + 2 * gridWidth;
  for (let k = 0; k < 2; k++) {
    const south = grid[p + k] * (1 - a) + grid[p + k + 2] * a;
    const north = grid[q + k] * (1 - a) + grid[q + k + 2] * a;
    const speed = (south * (1 - b) + north * b - 128) * quantum;
    if (k) out.y = speed;
    else out.x = speed;
  }
}

export const count = 1700,
  steps = 40,
  tail = 8;
const turn = 36000; // each path covers at most ten model hours

// Short, staggered trajectories avoid both frame-rate-dependent drift
// and extrapolating a single observation into a multi-day forecast.
export function windPaths(grid: Uint8Array) {
  const points = new Float32Array(count * (steps + 1) * 2);
  const velocity = { x: 0, y: 0 };
  let seed = 15502;
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const dt = turn / steps;
  let at = 0;
  for (let i = 0; i < count; i++) {
    let x = random() * 42 - 16,
      y = random() * 30 - 15;
    for (let j = 0; j <= steps; j++) {
      points[at++] = x;
      points[at++] = y;
      sampleWind(grid, x, y, velocity);
      sampleWind(grid, x + (velocity.x * dt) / 2, y + (velocity.y * dt) / 2, velocity);
      x += velocity.x * dt;
      y += velocity.y * dt;
    }
  }
  return points;
}

const opacity = ['#fff7d534', '#fff7d579', '#fffee5de'];
export function windPainter(grid: Uint8Array, canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext('2d')!;
  const { width, height } = canvas;
  const { mapWidth, mapHeight, stormX, diameter } = stormScale(width, height);
  const points = windPaths(grid);
  const px = mapWidth / 360,
    py = mapHeight / 180;
  const line = Math.max(1.25, diameter * 0.005);
  const segments = [0, 3, 6, 8];
  return (seconds: number) => {
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    // Batch a few gradients of taper and fade rather than creating
    // a gradient and a draw call per tracer on every browser frame.
    const layers = Array.from({ length: 8 }, () => [new Path2D(), new Path2D(), new Path2D()]);
    for (let i = 0; i < count; i++) {
      const duration = steps - tail - (i % 9);
      const t = ((seconds * 18000 * steps) / (turn * duration) + i * 0.61803398875) % 1;
      const age = t * duration;
      const offset = (i * (steps + 1) + Math.floor(age)) * 2;
      const f = age % 1;
      const fade = Math.min(1, t * 5, (1 - t) * 5, (15 - Math.abs(points[offset + 1])) * 0.45);
      const layer = layers[Math.floor(fade * 7.99)];
      if (!layer) continue;
      for (let band = 0; band < 3; band++) {
        const path = layer[band];
        for (let k = segments[band]; k <= segments[band + 1]; k++) {
          const p = offset + k * 2;
          const x = stormX + px * (points[p] * (1 - f) + points[p + 2] * f);
          const y = height / 2 - py * (points[p + 1] * (1 - f) + points[p + 3] * f);
          if (k === segments[band]) path.moveTo(x, y);
          else path.lineTo(x, y);
        }
      }
    }
    for (let fade = 0; fade < layers.length; fade++) {
      for (let band = 0; band < 3; band++) {
        ctx.globalAlpha = (fade + 1) / layers.length;
        ctx.strokeStyle = opacity[band];
        ctx.lineWidth = line * (0.5 + 0.23 * band);
        ctx.stroke(layers[fade][band]);
      }
    }
  };
}
