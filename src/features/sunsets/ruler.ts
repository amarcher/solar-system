import { CanvasTexture } from 'three';
import type { Sunsets } from './model';

// The same transparent strip follows the panorama's azimuth coordinates on
// the web, the curved room screen and the inside of the full VR sphere.
export function sunsetRuler(view: Sunsets, compact: boolean) {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 320;
  const ctx = canvas.getContext('2d')!;
  const x = (month: number) => (view.stops[month] + 0.5) * canvas.width;
  const left = x(12),
    right = x(6),
    center = (left + right) / 2;
  const font = compact ? 66 : 32;
  const y = compact ? 140 : 205;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff9e7';
  ctx.shadowColor = '#281728';
  ctx.shadowBlur = font * 0.32;
  ctx.shadowOffsetY = 2;
  ctx.font = '600 ' + font + 'px sans-serif';
  ctx.fillText('Dec 21', left, y);
  ctx.fillText('Jun 21', right, y);
  ctx.font = '500 ' + Math.round(font * 1.24) + 'px sans-serif';
  const label = view.separation!.toFixed(1) + '°';
  ctx.fillText(label, center, y);
  const gap = ctx.measureText(label).width / 2 + font * 0.55;
  ctx.strokeStyle = '#fff4d5';
  ctx.lineWidth = compact ? 4 : 2;
  ctx.beginPath();
  for (const [pos, sign] of [
    [left, 1],
    [right, -1],
  ]) {
    ctx.moveTo(pos + sign * font * 2.1, y);
    ctx.lineTo(center - sign * gap, y);
    ctx.moveTo(pos, y + font * 0.9);
    ctx.lineTo(pos, 318);
  }
  ctx.stroke();
  return new CanvasTexture(canvas);
}
