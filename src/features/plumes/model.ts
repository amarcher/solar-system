import { plumeEvidence } from '../../voice/enceladusStory';
import { photoRequest, PlumePhoto, type Exposure } from './photos';
import { MathUtils } from 'three';
import { escapeSpeed, period } from './flight';

export const title = 'Enceladus plumes';
export const hint =
  'Offer “show me the plumes of Enceladus”, then “show the tiger stripes” or “compare the grains”.';
const speed = Math.round(escapeSpeed);
export const science =
  'Cassini found jets of water vapor and ice above four fractures near the south pole. Some ice falls back like snow. Some escapes and helps supply Saturn’s E ring. The jets give us a way to sample a salty ocean beneath the ice.';
export const compareNote =
  'Gold launches at 145 m/s and falls back. Blue launches at 310 m/s and escapes the moon in this model. Escape speed here is about ' +
  speed +
  ' m/s. The paths ignore gas drag, rotation and Saturn’s gravity.';
export const limits =
  'Artist’s reconstruction. Selected source locations follow Cassini’s survey. Jet directions, brightness, grain sizes and speeds are illustrative. Surface relief is inferred artistically from the mosaic.';
export const route = '/planets/saturn/moons/enceladus';
export type View = 'limb' | 'pole' | 'pass';
const presets = {
  limb: { yaw: -0.43, pitch: 0.2, zoom: 1 },
  pole: { yaw: 0, pitch: 1.53, zoom: 4.8 },
  pass: { yaw: 0, pitch: 0.037, zoom: 1 },
};
const shadowAim = { yaw: -0.186, pitch: 0.062, zoom: 2.18 };
const shadows =
  'From Enceladus the rings line up almost edge-on. The Sun shines from above the ring plane in this south-up view, so the rings block light across a much wider strip of Saturn. Look below the fine ring line on the sunlit crescent. The lighting and ring opacity are illustrated.';
const clean = (m: string) =>
  m
    .toLowerCase()
    .trim()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:(?:could|would|can) (?:you|we|i) )?(?:please )?/, '');
export function plumeRequest(m: string, local = false) {
  const q = clean(m);
  if (photoRequest(q, false)) return true;
  if (
    /^(?:fly (?:through|over)|visit|explore|open|see|watch|show(?: me| us)?|take (?:me|us) to) (?:the )?(?:(?:ice |water )?(?:plumes|jets|geysers|tiger stripes) (?:on|of|at|from) enceladus|enceladus(?:['’]s?)? (?:ice |water )?(?:plumes|jets|geysers|tiger stripes))$/.test(
      q,
    )
  )
    return true;
  return (
    local &&
    /^(?:fly (?:through|over)|see|visit|explore|show(?: me| us)?) (?:the )?(?:plumes|geysers|jets|tiger stripes)$/.test(
      q,
    )
  );
}
export class Plumes {
  private listeners = new Set<() => void>();
  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  };
  snapshot = () =>
    [
      this.photo?.exposure,
      this.photo?.ready,
      this.photo && this.photo.zoom > 1,
      this.photoFailed,
      this.view,
      this.paused,
      this.compare,
      !!this.beforeShadow,
      this.notes,
      this.mapped,
      this.immersive,
      this.crossing === 1,
    ].join('/');
  changed = () => this.listeners.forEach((f) => f());
  pick?: (x: number, y: number) => 'ice' | 'saturn' | undefined;
  bindPicker(pick: NonNullable<Plumes['pick']>) {
    this.pick = pick;
    return () => {
      this.pick = undefined;
    };
  }
  photo?: PlumePhoto;
  photoFailed = false;
  photograph(exposure: Exposure = 'limb') {
    this.photo = new PlumePhoto(exposure);
    this.photoFailed = false;
    this.notes = false;
    this.changed();
  }
  finishPhoto(photo: PlumePhoto, ok: boolean) {
    if (photo !== this.photo) return;
    if (ok) photo.ready = true;
    else {
      this.photo = undefined;
      this.photoFailed = true;
      this.notes = true;
    }
    this.changed();
  }
  leavePhoto() {
    if (!this.photo) return false;
    this.photo = undefined;
    this.notes = false;
    this.changed();
    return true;
  }
  view: View = 'limb';
  pitch = presets.limb.pitch;
  target = presets.limb.yaw;
  zoom = 1;
  paused: boolean;
  notes = false;
  mapped = false;
  compare = false;
  immersive = true;
  reduced: boolean;
  time = 0;
  testTime = 0;
  crossing = 0;
  blend = 0;
  private moving?: typeof shadowAim;
  private beforeShadow?: typeof shadowAim;
  private headset: boolean;
  constructor(reduced: boolean, immersive = true, headset = false) {
    this.headset = headset;
    this.reduced = reduced;
    this.paused = reduced;
    this.immersive = immersive;
  }
  ready(value: boolean) {
    this.mapped = value;
    this.changed();
  }
  setImmersive(value: boolean) {
    if (value === this.immersive) return;
    this.immersive = value;
    if (!value && this.view === 'pass') {
      this.go('limb');
      this.blend = 0;
    }
    this.changed();
  }
  go(view: View) {
    if (view === 'pass' && !this.immersive) return;
    this.photo = undefined;
    this.photoFailed = false;
    this.view = view;
    if (view === 'pass') {
      this.crossing = 0;
      this.paused = false;
    }
    if (view !== 'limb') this.compare = false;
    this.beforeShadow = undefined;
    this.moving = presets[view];
    if (this.reduced) this.advance(0);
    this.changed();
  }
  get inspectingShadow() {
    return !!this.beforeShadow && !this.photo;
  }
  inspectShadow(close = this.inspectingShadow) {
    if (this.headset || this.photo || this.view !== 'pass') return;
    if (close) {
      if (!this.beforeShadow) return;
      this.moving = this.beforeShadow;
      this.beforeShadow = undefined;
    } else {
      this.beforeShadow ??= this.moving ?? { yaw: this.target, pitch: this.pitch, zoom: this.zoom };
      this.moving = shadowAim;
    }
    if (this.reduced) this.advance(0);
    this.changed();
  }
  drag(yaw: number, pitch = this.pitch) {
    if (this.photo)
      return this.photo.crop(this.photo.zoom, (yaw - this.target) / 1.85, (pitch - this.pitch) / 2.3);
    this.moving = undefined;
    this.target = yaw;
    this.pitch = MathUtils.clamp(pitch, this.view === 'pass' ? -1.4 : -0.22, 1.57);
  }
  magnify(zoom: number) {
    if (this.photo) {
      this.photo.crop((this.photo.zoom * zoom) / this.zoom);
      this.changed();
      return;
    }
    if (this.view === 'pass') this.moving = undefined;
    this.zoom = MathUtils.clamp(zoom, 0.72, this.immersive ? 5 : 1.65);
  }
  toggle() {
    this.compare = !this.compare;
    if (this.compare) this.testTime = 0;
    this.go('limb');
  }
  advance(dt: number) {
    if (this.photo) return;
    const step = Math.min(0.06, dt);
    const mix = this.reduced ? 1 : 1 - Math.exp(-4.6 * step);
    if (this.moving) {
      const aim = this.moving;
      const delta = Math.atan2(Math.sin(aim.yaw - this.target), Math.cos(aim.yaw - this.target));
      this.target += delta * mix;
      this.pitch += (aim.pitch - this.pitch) * mix;
      const zoom = this.compare ? 0.745 : this.immersive ? aim.zoom : Math.min(1.64, aim.zoom);
      this.zoom += (zoom - this.zoom) * mix;
      if (Math.abs(delta) + Math.abs(aim.pitch - this.pitch) + Math.abs(zoom - this.zoom) < 0.001) {
        this.target = aim.yaw;
        this.pitch = aim.pitch;
        this.zoom = zoom;
        this.moving = undefined;
      }
    }
    const end = Number(this.view === 'pass');
    this.blend += (end - this.blend) * mix;
    if (Math.abs(end - this.blend) < 0.0001) this.blend = end;
    if (this.paused) return;
    this.time += step;
    if (this.compare) this.testTime = (this.testTime + step * 240) % period;
    if (this.view === 'pass' && this.blend > 0.995 && this.crossing < 1) {
      this.crossing = Math.min(1, this.crossing + step / 32);
      if (this.crossing === 1) this.changed();
    }
  }
  tap() {
    if (this.photo) {
      this.photo.crop(this.photo.zoom > 1 ? 1 : this.photo.source.zoom);
      this.changed();
      return;
    }
    this.go(this.view === 'limb' ? 'pole' : 'limb');
  }
  pause() {
    this.paused = !this.paused;
    this.changed();
  }
  get note() {
    if (this.photo) return this.photo.source.note;
    if (this.photoFailed) return 'Cassini photograph unavailable. The plume model is still here.';
    return this.compare
      ? compareNote
      : this.view === 'pass'
        ? 'The camera crosses the south pole above the fractures. At the pole, Saturn’s center is near the horizon. The rings appear nearly edge-on. Staged sunlight casts their shadows across Saturn’s clouds.'
        : science;
  }
  brief() {
    if (this.photo) {
      if (!this.photo.ready) return '[Enceladus plumes] Loading a Cassini observation. Wait to describe it.';
      const source = this.photo.source;
      return (
        '[Enceladus plumes] Cassini ' +
        source.id +
        '. ' +
        source.note +
        (this.photo.zoom > 1 ? ' Cropped detail.' : ' Full frame.') +
        ' The two views are separate observations. Offer “next photo”, “zoom in”, “full image” or “back to the model”.'
      );
    }
    return (
      '[Enceladus plumes] ' +
      (this.mapped ? 'Cassini polar mosaic. ' : 'Using the globe while the polar map is unavailable. ') +
      {
        limb: 'Across the limb.',
        pole: 'Looking down on four tiger stripes.',
        pass:
          this.crossing === 1 ? 'At the end of the pass. Offer “replay flyover”.' : 'South polar flyover.',
      }[this.view] +
      ' ' +
      (this.paused ? 'Paused. ' : 'In motion. ') +
      'Jets use accelerated time. Comparison markers show 240 times real time. ' +
      (this.view === 'pass'
        ? this.beforeShadow
          ? 'Ring shadow detail selected. Offer “back to the wide view”. '
          : 'Offer “show me the ring shadows”. '
        : '') +
      this.note +
      ' ' +
      limits +
      ' Say “show me what Cassini saw”, “show the tiger stripes”, “compare the grains”, “show the whole moon” or “go back”. ' +
      (this.immersive ? 'Offer “fly through the plumes”.' : 'Go to space is required only for the flyover.')
    );
  }
  command(message: string, back: () => void) {
    const q = clean(message);
    if (this.photo?.exposure === 'limb' && this.photo.ready) {
      const evidence = plumeEvidence(q);
      if (evidence) return evidence;
    }
    const exposure = photoRequest(q, true);
    if (exposure) {
      this.photograph(exposure);
      return this.brief();
    }
    if (this.photo) {
      if (/^(?:next|previous|other)(?: photo| image| picture)?$/.test(q)) this.photograph(this.photo.other);
      else if (/^(?:zoom in|get closer|look closer|show (?:me )?the detail)$/.test(q)) {
        this.photo.crop(this.photo.source.zoom);
        this.changed();
      } else if (/^(?:zoom out|(?:show (?:me )?)?(?:the )?full (?:image|frame|photo))$/.test(q)) {
        this.photo.crop(1);
        this.changed();
      } else if (
        /^(?:(?:go )?back|(?:go )?back to (?:the )?(?:plume )?model|show (?:me )?the model)$/.test(q)
      )
        this.leavePhoto();
      else if (/^(?:what|why|how|is |does |where|can |tell me)/.test(q))
        return this.brief() + ' Answer in place.';
      else if (!/^(?:fly |show |compare |visit |back to |go back to )/.test(q)) return;
      else return this.modelCommand(q, back);
      return this.brief();
    }
    return this.modelCommand(q, back);
  }
  private modelCommand(q: string, back: () => void) {
    if (this.view === 'pass') {
      if (
        /^(?:show(?: me| us)?|look at|zoom in on|focus on|find) (?:the )?(?:saturn['’]s )?ring shadows?$/.test(
          q,
        )
      ) {
        this.inspectShadow(false);
        return (
          (this.headset
            ? 'Turn toward Saturn. '
            : 'Ring shadow detail selected. Tap Saturn again to return. ') + shadows
        );
      }
      if (
        /^(?:where|why|what|how) .*(?:ring shadows?|dark (?:lines|bands|stripes)|rings? (?:so |look |nearly )?(?:thin|narrow|edge.on)|rings? (?:cast|make) .*shadows?|saturn['’]s rings?)$/.test(
          q,
        )
      )
        return 'Answer in place. ' + shadows;
      if (
        this.beforeShadow &&
        /^(?:back|go back|zoom out|(?:go )?back to (?:the )?(?:flyover|wide view|plumes))$/.test(q)
      ) {
        this.inspectShadow(true);
        return 'Previous flyover framing restored. ' + this.brief();
      }
    }
    if (
      /^(?:fly (?:through|over)|enter|start|replay) (?:the )?(?:enceladus(?:['’]s?)? )?(?:ice |water )?(?:flyover|jets|plumes|geysers|fractures|tiger stripes)(?: (?:on|of|at|from) enceladus)?$/.test(
        q,
      )
    ) {
      if (!this.immersive) return 'Choose Go to space first for the flyover. Stay with the tabletop model.';
      this.go('pass');
    } else if (
      /^(?:show(?: me| us)?|visit|find|see|focus on|go to) (?:the )?(?:enceladus(?:['’]s?)? )?(?:south pole|fractures|tiger stripes)(?: (?:on|of|at|from) enceladus)?$/.test(
        q,
      )
    )
      this.go('pole');
    else if (
      /^(?:compare|trace|follow|show(?: me| us)?|launch) (?:the |two )?(?:ice )?(?:grains|particles|paths|trajectories)$/.test(
        q,
      )
    ) {
      if (!this.compare) this.toggle();
      else this.testTime = 0;
    } else if (/^(?:hide|clear) (?:the )?(?:grains|paths|comparison)$/.test(q)) {
      if (this.compare) this.toggle();
    } else if (
      /^(?:show(?: me| us)?|see|back to) (?:the )?(?:whole moon|limb|plumes|orbit)$/.test(q) ||
      plumeRequest(q)
    )
      this.go('limb');
    else if (/^(?:pause|resume|play)$/.test(q)) {
      this.paused = q === 'pause';
      this.changed();
    } else if (/^(?:go )?back(?: to (?:enceladus|saturn|the model))?$/.test(q)) {
      back();
      return 'Leaving the plume model.';
    } else if (/^(?:what|why|how|is |does |where|can |tell me)/.test(q))
      return this.brief() + ' Answer in place. ' + science;
    else return;
    return this.brief();
  }
}
