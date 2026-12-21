import { bennuReport } from '../../data/bennu';

export function bennuCommand(message: string, related: boolean) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  return (
    /^(?:see|explore|visit|open|show (?:me|us)|take (?:me|us) to) (?:the )?(?:asteroid )?bennu(?: in 3d)?$/.test(
      text,
    ) ||
    (related && /^(?:see|explore|show (?:me|us)) (?:it|that|(?:the|that) (?:asteroid|model))$/.test(text))
  );
}

// NASA NTRS 20210025301, Table of Recon B/C targets. Bennu fixed,
// planetocentric, east positive. Aim at the Recon C site, not a contact fix.
export const nightingale = {
  pitch: (56.044 * Math.PI) / 180,
  yaw: -Math.PI / 2 - (42.051 * Math.PI) / 180,
  zoom: 21,
};
export function sampleRequest(text: string) {
  return /^(?:(?:hey )?stella,? )?(?:(?:can|could) (?:you|we) )?(?:please )?(?:find|locate|see|visit|show (?:me|us)|take (?:me|us) to) (?:the )?(?:nightingale(?: sample site)?|sampl(?:e|ing) site|where (?:they|osiris[- ]rex) (?:took|collected) the sample)[.!?]?$/i.test(
    text.trim(),
  );
}
export class Bennu {
  yaw = 0.6;
  pitch = 0.25;
  zoom = 1;
  light = 1;
  site: 'orbit' | 'approach' | 'nightingale' = 'orbit';
  private move?: { yaw: number; pitch: number; zoom: number; turn: number; elapsed: number; site: boolean };
  private readonly reduced = matchMedia('(prefers-reduced-motion: reduce)');
  paused = this.reduced.matches;
  status: 'loading' | 'preview' | 'coarse' | 'ready' | 'failed' = 'loading';
  private listeners = new Set<() => void>();
  subscribe = (listener: () => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };
  snapshot = () => this.site + this.status + this.paused + this.light + ':' + this.zoom.toFixed(1);
  changed() {
    this.listeners.forEach((fn) => fn());
  }
  aim(site: boolean) {
    this.paused = true;
    this.site = site ? 'approach' : 'orbit';
    const yaw = (site ? nightingale.yaw : 0.6) - this.yaw;
    this.move = {
      yaw: this.yaw,
      pitch: this.pitch,
      zoom: this.zoom,
      turn: Math.atan2(Math.sin(yaw), Math.cos(yaw)),
      elapsed: 0,
      site,
    };
    if (!site || this.status === 'ready') this.advance(0);
    this.changed();
  }
  tick(dt: number) {
    const step = Math.min(0.06, dt);
    // A requested close-up waits for the original Nightingale triangles.
    if (this.status === 'ready' || this.move?.site === false) this.advance(step);
    if (!this.paused) this.yaw += step * 0.095;
  }
  advance(dt: number) {
    const move = this.move;
    if (!move) return;
    move.elapsed += dt;
    const t = this.reduced.matches ? 1 : Math.min(1, move.elapsed / 1.85);
    const smooth = (v: number) => v * v * (3 - 2 * v);
    // Turn while wide. Ease in only once the target is near the center.
    const turn = smooth(move.site ? Math.min(1, t / 0.65) : Math.max(0, (t - 0.35) / 0.65));
    this.yaw = move.yaw + turn * move.turn;
    this.pitch = move.pitch + turn * ((move.site ? nightingale.pitch : 0.25) - move.pitch);
    const wide = Math.min(1, move.zoom);
    const from = move.site ? wide : move.zoom;
    const to = move.site ? nightingale.zoom : 1;
    const z = move.site ? Math.max(0, (t - 0.4) / 0.6) : Math.min(1, t / 0.65);
    this.zoom = from * (to / from) ** smooth(z);
    if (move.site && t < 0.4) this.zoom = move.zoom * (wide / move.zoom) ** smooth(t / 0.4);
    if (t === 1) {
      this.move = undefined;
      this.site = move.site ? 'nightingale' : 'orbit';
      this.changed();
    }
  }
  release() {
    if (!this.move && this.site === 'orbit') return;
    this.move = undefined;
    this.site = 'orbit';
    this.changed();
  }
  magnify(factor: number) {
    if (this.move) this.release();
    this.zoom = Math.max(0.7, Math.min(32, this.zoom * factor));
    if (this.zoom < 5) this.release();
  }
  tilt(delta: number) {
    this.release();
    this.pitch = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, this.pitch + delta));
  }
  command(message: string) {
    const text = message
      .trim()
      .toLowerCase()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '')
      .replace(/^please /, '');
    if (sampleRequest(message)) this.aim(true);
    else if (/^(pause|stop spinning|hold still)$/.test(text)) this.paused = true;
    else if (/^(play|resume|spin|start spinning)$/.test(text)) {
      this.release();
      this.paused = false;
    } else if (/^(zoom in|get closer|closer)$/.test(text)) this.magnify(1.6);
    else if (/^(zoom out|go wider|farther)$/.test(text)) this.magnify(1 / 1.6);
    else if (/^(?:move|change|switch) (?:the )?(?:light|sun|lighting)$/.test(text)) this.light *= -1;
    else if (/^(?:turn (?:it )?around|show me the other side)$/.test(text)) {
      this.release();
      this.yaw += Math.PI;
    } else if (/^(reset|recenter|show me the whole asteroid)$/.test(text)) {
      this.aim(false);
    } else return false;
    this.changed();
    return true;
  }
  brief() {
    if (this.status === 'loading') return 'Loading the OSIRIS-REx model of Bennu. Wait for confirmation.';
    if (this.status === 'preview' || this.status === 'coarse')
      return 'Bennu in low resolution from OSIRIS-REx laser measurements. ' +
        (this.status === 'preview' ? 'Surface detail is loading. ' : 'Surface detail is unavailable. ') +
        (this.paused ? 'Spin paused. ' : 'Spinning. ') +
        (this.light > 0 ? 'Light from the right. ' : 'Light from the left. ') +
        'Offer to change the light or turn the asteroid. Wait for full detail before describing Nightingale.';
    if (this.status === 'failed')
      return 'The Bennu shape model failed to load. The visitor can go back to the NASA article.';
    return (
      'Bennu 3D view. Simplified OSIRIS-REx laser altimeter measurements, OLA v21 PTM. Laser pulse return times gave distances to the rocks. Color, lighting and rotation are illustrative. The boulders and equatorial ridge are visible in the shape model. ' +
      (this.paused ? 'Spin paused. ' : 'Spinning. ') +
      (this.light > 0 ? 'Light from the right. ' : 'Light from the left. ') +
      this.zoom.toFixed(1) +
      '× magnification. ' +
      (this.site === 'nightingale'
        ? 'Nightingale centered. The brief ring marks the approximate sampling area at 56 degrees north. OSIRIS-REx touched down briefly to gather material. This is the reconnaissance target, not the exact contact point. '
        : this.site === 'approach'
          ? 'Turning toward Nightingale. Wait for arrival. '
          : 'Offer “show me the sample site” to visit Nightingale. ') +
      'Offer “change the light”, “zoom in”, “show me the other side” or “back to the story”. The model does not show chemistry. NASA ' +
      bennuReport.published +
      ' report: ' +
      bennuReport.excerpt
    );
  }
}
