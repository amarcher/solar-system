import { voyagerReport } from '../../data/voyager';
export function voyagerRequest(message: string, related: boolean) {
  const s = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '')
    .replace(/^(?:can|could|would) (?:we|you) /, '')
    .replace(/^please /, '');
  return (
    /^(?:show (?:me|us)|see|explore|open|visit|take (?:me|us) to) (?:the )?voyager(?: 1| one)?(?: signal| light.day| in 3d)?$/.test(
      s,
    ) ||
    /^(?:send|transmit) (?:a |the )?(?:signal|message|ping) to voyager(?: 1| one)?$/.test(s) ||
    (related && /^(?:show (?:me|us) (?:that|it|the signal)|send a signal)$/.test(s))
  );
}
export function progress(hours: number) {
  return 1 - Math.abs(hours - 24) / 24;
}
export class Signal {
  hours = 0;
  paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  status: 'loading' | 'ready' | 'failed' = 'loading';
  inspect = false;
  yaw = 0;
  pitch = 0;
  zoom = 1;
  clock: HTMLTimeElement | null = null;
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  snapshot = () =>
    this.status + this.paused + this.inspect + this.phase() + (this.paused ? Math.floor(this.hours) : '');
  phase() {
    return this.hours === 48
      ? 'home'
      : this.hours === 24
        ? 'arrival'
        : this.hours < 24
          ? 'outbound'
          : 'reply';
  }
  changed() {
    if (this.clock) {
      const tall = innerHeight > innerWidth * 1.14;
      this.clock.dataset.reply = String(this.hours > 24);
      this.clock.textContent =
        (this.hours > 24 ? (tall ? '↓ ' : '← ') : '') +
        Math.floor(this.hours).toString().padStart(2, '0') +
        ':' +
        Math.floor((this.hours * 60) % 60)
          .toString()
          .padStart(2, '0') +
        ' h' +
        (this.hours <= 24 ? (tall ? ' ↑' : ' →') : '');
    }
    this.listeners.forEach((fn) => fn());
  }
  advance(dt: number) {
    if (this.paused || this.inspect || this.status !== 'ready') return;
    this.hours = Math.min(48, this.hours + Math.min(0.1, dt) * 3);
    if (this.hours === 48) this.paused = true;
    this.changed();
  }
  seek(hours: number) {
    this.inspect = false;
    this.paused = true;
    this.hours = Math.max(0, Math.min(48, hours));
    this.changed();
  }
  play(run: boolean) {
    this.inspect = false;
    if (run && this.hours === 48) this.hours = 0;
    this.paused = !run;
    this.changed();
  }
  toggleInspect() {
    this.inspect = !this.inspect;
    this.changed();
  }
  command(message: string, headset = false) {
    const s = message
      .toLowerCase()
      .trim()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:hey )?stella,? /, '')
      .replace(/^(?:can|could) (?:we|you) /, '')
      .replace(/^please /, '');
    if (/^(?:pause|stop|hold)(?: the signal)?$/.test(s)) this.play(false);
    else if (/^(?:play|resume|continue)(?: the signal)?$/.test(s)) this.play(true);
    else if (
      /^(?:send (?:the |a )?(?:message|signal|ping)(?: again)?|replay(?: the signal)?|start over)$/.test(s)
    ) {
      this.hours = 0;
      this.play(true);
    } else if (
      /^(?:show (?:me|us) (?:the )?(?:arrival|signal arrival)|skip to voyager|jump to (?:24 hours|voyager))$/.test(
        s,
      )
    )
      this.seek(24);
    else if (/^(?:show (?:me|us) (?:the )?reply|send (?:the |a )?reply)$/.test(s)) {
      this.hours = 24;
      this.play(true);
    } else if (/^(?:inspect (?:it|voyager(?: 1| one)?)|zoom in|get closer)$/.test(s)) {
      if (!this.inspect) this.toggleInspect();
    } else if (/^(?:zoom out|show (?:me|us) the signal)$/.test(s)) {
      if (this.inspect) this.toggleInspect();
    } else return;
    return this.brief(headset);
  }
  brief(headset = false) {
    return (
      '[Voyager 1] ' +
      voyagerReport.excerpt +
      ' NASA release ' +
      voyagerReport.published +
      ' ' +
      voyagerReport.link +
      ' Illustrated round trip at the milestone distance. Enlarged bodies, symbolic light pulse, immediate reply assumed. No live telemetry. Model ' +
      this.status +
      '. ' +
      (this.inspect
        ? headset
          ? 'Inspecting the NASA spacecraft. Hold and move one controller to rotate, two to change size. Say “zoom out” to see the signal.'
          : 'Inspecting the NASA spacecraft model. Drag to rotate, pinch to zoom. Say “zoom out” to see the signal.'
        : (this.paused ? 'Held' : 'Playing') +
          ' at ' +
          this.hours.toFixed(1) +
          ' hours. ' +
          this.phase() +
          '. Offer “show me the arrival”, “send a reply”, “inspect Voyager” or “replay”.')
    );
  }
}
