import {
  singingBrief,
  singingFrame,
  singingHome,
  singingRegion,
  singingSource,
  singingTiles,
} from './singing';
import type { NewsItem } from '../../voice/news';

export const source = 'https://www.jpl.nasa.gov/images/pia26807-curiositys-panorama-of-mishe-mokwa-butte/';
export const marsReport: NewsItem = {
  title: 'Curiosity’s view across Valle Grande',
  link: 'https://www.nasa.gov/solar-system/planets/mars/nasas-mars-rovers-close-out-year-of-records-new-science/',
  published: '2026-12-08',
  excerpt:
    'Curiosity photographed Mishe Mokwa on May 29, 2025. The rover’s team combined 29 Mastcam frames into this panorama. Look past the layered rocks to the right for Cordillera across Valle Grande.',
};
export const marsBrief =
  'Curiosity’s Mars panorama, NASA/JPL-Caltech/MSSS PIA26807. A real 29-frame Mastcam mosaic from sol 4554, May 29, 2025. NASA published the rover panorama story on December 8, 2026. The colors approximate Earth daylight. Mishe Mokwa is a butte about 200 meters tall. Valle Grande separates it from Cordillera on the right. Offer “show me the layers”, “show me the valley”, “find Cordillera”, “zoom in” or “back to the story”. The photo has fixed edges and a single viewpoint.';

export type Pose = { x: number; y: number; zoom: number };
export type Motion = 'tracks' | 'home' | 'layers' | 'valley' | 'cordillera' | 'in' | 'out' | 'left' | 'right';
export class Panorama {
  readonly singing: boolean;
  readonly id: 'curiosity' | 'perseverance';
  constructor(id: Panorama['id'] = 'curiosity') {
    this.id = id;
    this.singing = id === 'perseverance';
  }
  get nativeWidth() {
    return this.singing ? 22895 : 15033;
  }
  get height() {
    return this.singing ? (4769 * width) / 22895 : height;
  }
  get tiles() {
    return this.singing ? singingTiles : tiles;
  }
  get source() {
    return this.singing ? singingSource : source;
  }
  get brief() {
    return this.singing ? singingBrief : marsBrief;
  }
  get home() {
    return this.singing ? singingHome : home;
  }
  frame(p: Pose, aspect: number) {
    return this.singing ? singingFrame(p, aspect) : frame(p, aspect);
  }
  destination(action: Motion, p: Pose, aspect: number): Pose {
    if (!this.singing) return destination(action, p, aspect);
    if (action === 'home') return singingHome;
    if (action === 'tracks') return { x: aspect < 0.8 ? 141 : 150, y: aspect < 0.8 ? 154 : 164, zoom: 1.75 };
    if (action === 'layers') return { x: 714, y: 156, zoom: 2.15 };
    if (action === 'left' || action === 'right')
      return { ...p, x: p.x + singingFrame(p, aspect).w * (action === 'left' ? -0.68 : 0.68) };
    return { ...p, zoom: p.zoom * (action === 'in' ? 1.8 : action === 'out' ? 1 / 1.8 : 1) };
  }
  private note = 'Waiting for the photograph.';
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.note;
  ready = false;
  report(p: Pose, failed: boolean) {
    this.ready = !failed;
    const place = this.singing
      ? singingRegion(p)
      : p.x < 460
        ? 'the rocky plain left of Mishe Mokwa'
        : p.x < 865
          ? p.y < 159
            ? 'the layered slopes of Mishe Mokwa'
            : 'the foreground below Mishe Mokwa'
          : p.y > 188
            ? 'the foreground of Valle Grande'
            : p.x < 1200
              ? 'Valle Grande'
              : 'the right side toward Cordillera';
    const note = failed
      ? 'Some of the panorama failed to load. Do not assume details are visible.'
      : 'View centered on ' + place + '. ' + (p.zoom > 1.5 ? 'Zoomed in.' : 'Wide view.');
    if (note === this.note) return;
    this.note = note;
    this.listeners.forEach((listener) => listener());
  }
  private handler?: (action: Motion) => void;
  bind(handler: (action: Motion) => void) {
    this.handler = handler;
    return () => {
      if (this.handler === handler) this.handler = undefined;
    };
  }
  move(action: Motion) {
    this.handler?.(action);
  }
}
export function marsCommand(
  message: string,
  story: boolean,
  open: boolean,
  singing = false,
): Motion | undefined {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella[, ]+/, '')
    .replace(/^(?:(?:can|could) (?:we|you) )?(?:please )?/, '');
  const target = text.match(
    /^(?:show (?:me|us)|open|see|explore|find|take me to|look at) (?:the )?(.+)$/,
  )?.[1];
  if (
    target &&
    /^(?:curiosity(?:'s)? (?:mars )?(?:view|panorama|photo|image)|mars (?:rover )?panorama|mishe mokwa(?: butte)?)$/.test(
      target,
    )
  )
    return 'home';
  if (story && target && /^(?:panorama|photo|image|picture|rover view)$/.test(target)) return 'home';
  if (!open) return;
  if (singing && target && /^(?:(?:perseverance's|rover) )?(?:wheel |tire )?tracks$/.test(target))
    return 'tracks';
  if (target && /^(?:rock )?layers$/.test(target)) return 'layers';
  if (!singing && (target === 'valle grande' || target === 'valley')) return 'valley';
  if (!singing && target === 'cordillera') return 'cordillera';
  if (/^(?:zoom in|get closer|go closer)$/.test(text)) return 'in';
  if (/^(?:zoom out|go wider|pull back)$/.test(text)) return 'out';
  if (/^(?:reset|recenter|center it)$/.test(text)) return 'home';
  return text.match(/^(?:pan|look|move) (left|right)$/)?.[1] as 'left' | 'right' | undefined;
}

// Display units correspond to a 1450-wide proof of the 15033 × 3195
// mosaic. Leave the stepped unphotographed edges outside the viewport.
// Smooth ramps anticipate each tile edge as the window approaches it.
export const width = 1450,
  height = (3195 * width) / 15033;
export const home: Pose = { x: 614, y: 0, zoom: 1 };
const clamp = (x: number, min: number, max: number) => Math.min(max, Math.max(min, x));
const ramp = (x: number, a: number, b: number) => clamp((x - a) / (b - a), 0, 1);
export function frame(p: Pose, aspect: number) {
  const zoom = clamp(p.zoom, 1, 9);
  const h = Math.min(144, 222 / aspect) / zoom,
    w = h * aspect;
  const x = clamp(p.x, 29 + w / 2, 1419 - w / 2);
  const l = x - w / 2,
    r = x + w / 2;
  const top = Math.max(51 - 34 * ramp(l, 425, 485), 17 + 45 * ramp(r, 725, 768), 88 * ramp(r, 777, 880));
  const bottom = 230 + 13 * ramp(l, 464, 512) + 19 * ramp(l, 900, 960);
  return { x, y: clamp(p.y, top + h / 2, bottom - h / 2), zoom, w, h };
}
export function destination(action: Motion, p: Pose, aspect: number): Pose {
  switch (action) {
    case 'tracks':
    case 'home':
      return home;
    case 'valley':
      return { x: 1074, y: 154, zoom: 1.2 };
    case 'cordillera':
      return { x: 1314, y: 129, zoom: 1.95 };
    case 'layers':
      return { x: 675, y: 79, zoom: 3.4 };
    case 'left':
    case 'right':
      return { ...p, x: p.x + frame(p, aspect).w * (action === 'left' ? -0.68 : 0.68) };
    default:
      return { ...p, zoom: p.zoom * (action === 'in' ? 1.8 : 1 / 1.8) };
  }
}

export const tiles = Array.from({ length: 36 }, (_, i) => {
  const x = (i % 12) * 1280,
    y = Math.floor(i / 12) * 1080;
  return { x, y, r: Math.min(15033, x + 1280), b: Math.min(3195, y + 1080) };
});
