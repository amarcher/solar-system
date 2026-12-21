import { odysseySpots, type OdysseyFocus } from './odyssey';

type Point = { x: number; y: number };
type Frame = Point & { zoom: number };
export type ImageView<K extends string> = K | 'full' | (Frame & { animate?: boolean });
export type OdysseyView = ImageView<OdysseyFocus>;
export type Size = { width: number; height: number; aspect?: number; subjectWidth?: number };

export function fitImage({ width, height, subjectWidth = 1, aspect = 3021 / 1515 }: Size) {
  const w = Math.min(width / subjectWidth, height * aspect);
  return { width: w, height: w / aspect };
}

// Coordinates are fractions of the photograph, never the letterboxed stage.
export function frame(view: OdysseyView, size: Size): Frame {
  return imageFrame(view, size, odysseySpots);
}

export function imageFrame<K extends string>(view: ImageView<K>, size: Size, spots: Record<K, Point>): Frame {
  if (view === 'full') return { x: 0.5, y: 0.5, zoom: 1 };
  const fit = fitImage(size);
  const target = typeof view === 'string' ? spots[view as K] : view;
  const zoom =
    typeof view === 'string'
      ? Math.min(6, Math.max(3, (1.7 * size.height) / fit.height))
      : Math.min(8, Math.max(1, view.zoom));
  const bound = (value: number, visible: number) => {
    const margin = Math.min(0.5, visible / 2);
    return Math.max(margin, Math.min(1 - margin, value));
  };
  return {
    x: bound(target.x, size.width / (fit.width * zoom)),
    y: bound(target.y, size.height / (fit.height * zoom)),
    zoom,
  };
}

export function gesture(points: Point[]) {
  const [a, b] = points;
  return b
    ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, span: Math.max(1, Math.hypot(b.x - a.x, b.y - a.y)) }
    : { ...a, span: 1 };
}

// Keep the pixel originally under the fingers under the moving midpoint.
export function manipulate(start: Frame, size: Size, from: Point, to: Point, factor: number) {
  const zoom = Math.max(1, Math.min(8, start.zoom * factor));
  const fit = fitImage(size);
  return frame(
    {
      x: start.x + (from.x / start.zoom - to.x / zoom) / fit.width,
      y: start.y + (from.y / start.zoom - to.y / zoom) / fit.height,
      zoom,
    },
    size,
  );
}
