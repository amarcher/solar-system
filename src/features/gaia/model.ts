export const gaiaOffer = 'Offer “show me the star dance” for our interactive model of 64 Gaia stars.';
export const gaiaNotes =
  'ESA/Gaia/DPAC · DR3. A selection near the south ecliptic pole. Star colors and brightness are illustrated. Motions are enlarged 45,000 times. Straight drift uses catalog proper motion. The annual loops model a circular Earth orbit.';
export const modes = ['Both motions', 'Parallax only', 'Proper motion only'] as const;
export function gaiaRequest(message: string) {
  return /^(?:hey )?(?:stella,? )?(?:(?:can|could|would) (?:you|we) |please )?(?:show(?: me| us)?|play|open|see|watch|explore) (?:the )?(?:stars? (?:dance|dancing)|dancing stars|gaia(?:['’]s)? (?:stars|star dance|star field|model)|stellar parallax)[.!?]?$/i.test(
    message.trim(),
  );
}

export class StarDance {
  time = 0;
  playing: boolean;
  mode = 0;
  notes = false;
  solo = false;
  readonly reduced: boolean;
  constructor(reduced: boolean) {
    this.reduced = reduced;
    this.playing = !reduced;
    if (reduced) this.time = 2;
  }
  private listeners = new Set<() => void>();
  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };
  get month() {
    return Math.round(this.time * 12);
  }
  timeline = () => this.month;
  snapshot = () => [this.playing ? 0 : this.time, this.playing, this.mode, this.solo, this.notes].join('/');
  changed() {
    this.listeners.forEach((fn) => fn());
  }
  tick(dt: number) {
    if (!this.playing) return;
    const previous = this.month;
    this.time = Math.min(6, this.time + Math.min(dt, 0.1) / 5);
    if (this.time === 6) this.playing = false;
    if (!this.playing || this.month !== previous) this.changed();
  }
  seek(time: number) {
    this.time = Math.max(0, Math.min(6, time));
    this.playing = false;
    this.changed();
  }
  toggle() {
    if (this.time === 6) this.time = 0;
    this.playing = !this.playing;
    this.changed();
  }
  choose(mode: number) {
    this.mode = mode;
    this.changed();
  }
  focus(solo = !this.solo) {
    this.solo = solo;
    this.changed();
  }
  brief() {
    return (
      '[Gaia star dance] ' +
      modes[this.mode] +
      '. ' +
      (this.solo
        ? 'One highlighted star, Gaia DR3 4758877919212831104, parallax 77.326 milliarcseconds, about 42 light-years away.'
        : '64 stars. Offer “follow one star”.') +
      (this.playing
        ? ' Playing 2014 to 2020.'
        : ' Paused at model year ' + (2014 + this.time).toFixed(2) + '.') +
      ' ' +
      gaiaNotes +
      ' A separate model inspired by NASA’s 22 December 2026 feature. No sound or footage from the original video. Offer “show just parallax”, “show proper motion” or “show both”.'
    );
  }
  command(message: string, back: () => void) {
    const q = message
      .toLowerCase()
      .trim()
      .replace(/[.!?,]/g, '')
      .replace(/^(?:hey )?stella /, '')
      .replace(/^(?:can|could|would) (?:we|you) /, '')
      .replace(/^please /, '');
    if (/^(?:go )?back$/.test(q)) {
      back();
      return 'Leaving the Gaia model.';
    }
    if (/^(?:pause|stop|hold)(?: the (?:stars|dance))?$/.test(q)) this.seek(this.time);
    else if (/^(?:play|resume|continue)$/.test(q)) {
      if (!this.playing) this.toggle();
    } else if (/^(?:replay|start over|restart)$/.test(q)) {
      this.seek(0);
      this.toggle();
    } else if (/^(?:follow|isolate|show(?: me)?) (?:just )?(?:one|a single|the bright) star$/.test(q))
      this.focus(true);
    else if (/^(?:show(?: me)? )?(?:all (?:the )?stars|whole field)$/.test(q)) this.focus(false);
    else if (/^(?:show(?: me)? )?(?:just |only )?(?:the )?(?:annual |stellar )?parallax(?: only)?$/.test(q))
      this.choose(1);
    else if (/^(?:show(?: me)? )?(?:just |only )?(?:the )?(?:proper motion|drift)(?: only)?$/.test(q))
      this.choose(2);
    else if (/^(?:show(?: me)? |combine )?both(?: motions)?$/.test(q)) this.choose(0);
    else if (/^(?:go to|show|jump to) (201[4-9]|2020)$/.test(q)) this.seek(Number(q.slice(-4)) - 2014);
    else if (q === 'next year' || q === 'previous year') this.seek(this.time + (q === 'next year' ? 1 : -1));
    else if (/^(?:why (?:the loops|do (?:they|the stars) (?:loop|wobble))|what is parallax)$/.test(q))
      return 'As Earth orbits the Sun, our viewpoint changes. A nearby star appears to trace a larger loop against distant stars. The star itself does not orbit Earth. Offer “show just parallax”.';
    else return;
    return this.brief();
  }
}
