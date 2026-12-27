import { iceSource, compareBrief, compareTime, contactBrief, contactSeconds, contactSource } from './contact';
import { RingSun, shadowCredit } from './ringSun';
import { RingRain, showRain } from './rain';
import { Breakup, breakupHint, showBreakup } from './breakup';
import { traceRequest, traceBrief, panBrief, showPan, daphnisRequest, photos, ringPhotos, type RingPhoto, plateReading, plateRequest, type WaveView, type PanPlate } from './pan';
import { advanceOpening, smoothOpening } from '../pilot/aperture';
import { ringFrames, saturnBands } from '../../data/ringBands';

// In the co-orbiting frame +z points into the gap, +x along the orbit.
// At this scale use linearized Kepler shear, outside the staged foreground encounter.
// Saturn mass rounded from https://ssd.jpl.nasa.gov/planets/phys_par.html
export const [edge, outer] = saturnBands['Encke Gap'];
export const angularRadius = Math.asin(ringFrames.saturn.radius / edge);
export const angularSpeed = Math.sqrt((6.6743e-11 * 5.68e26) / (edge * 1000) ** 3);
export const shear = -1.5 * angularSpeed;
export const edgeBrief =
  'At the inner edge of the Encke Gap, 133,423 km from Saturn’s center, facing inward at entry. The gap is about 322 km across. Pan helps keep it open. Each piece of ice orbits separately. This is an artistic reconstruction with a compressed horizon and 20× orbital drift. Descend to the ring plane to watch two pieces rebound. The approach compresses time and distance, blending the ring bands into an illustrative local ice field. ' + contactBrief;
export const edgeHint =
  'At Saturn, offer “trace ice near Pan” for a horseshoe turn, “show me the ring ice” to see the Encke Gap up close or “show me Pan” to compare ring wakes. ' +
  'Try “show me Daphnis’s waves in 3D” to change the Sun angle at the Keeler Gap. ' + breakupHint;
export const flyThroughRings = (message: string) =>
  /^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you) )?(?:fly|take|go) (?:me )?(?:into|through) saturn['’]s rings[.!?]?$/i.test(
    message.trim(),
  );
export const enterEdge = (message: string) =>
  flyThroughRings(message) ||
  /^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:we|you) )?(?:show me|visit|explore|see|take me to|fly (?:me )?(?:to|through|into)|go (?:to|into)) (?:the )?(?:ring ice|ring particles|ice in (?:saturn['’]s|the) rings|saturn['’]s rings up close|encke gap up close|inside saturn['’]s rings)[.!?]?$/i.test(
    message.trim(),
  );

export class RingVisit {
  readonly sun = new RingSun();
  selectShadow(enabled = !this.sun.shadow) {
    this.sun.shadow = enabled;
    if (this.paused || this.reduced) this.sun.advance(0, true);
    this.change?.();
    return this.sun.status(this.paused);
  }
  approach = 1;
  flyIn() {
    if (this.reduced || this.diagram) return;
    this.sun.shadow = false;
    this.sun.advance(0, true);
    this.angle = 0.12;
    this.pitch = -0.11;
    this.contactTime = undefined;
    this.comparingBounce = false;
    this.target = this.height = 10;
    this.approach = 0;
    this.paused = false;
    this.change?.();
  }
  rain?: RingRain;
  openRain(visible = true) {
    this.approach = 1;
    this.study = undefined;
    this.plate=undefined;
    this.pan = false;
    this.rain = new RingRain();
    this.rain.visible = visible;
    this.change?.();
  }
  setPaths(visible: boolean) {
    if (!this.rain) return;
    this.rain.visible = visible;
    this.change?.();
  }
  study?: Breakup;
  get diagram(): RingVisit | Breakup | RingRain | WaveView | undefined {
    return this.waves ?? this.rain ?? this.study ?? (this.pan ? this : undefined);
  }
  openStudy() {
    this.rain = undefined;
    this.plate=undefined;
    this.pan = false;
    this.approach = 1;
    this.study = new Breakup(this.paused, () => this.change?.());
    this.change?.();
  }
  plate?:PanPlate;
  finishPhoto(plate: PanPlate, status: 'ready' | 'failed') {
    if (this.plate !== plate || plate.status !== 'loading') return;
    plate.status = status;
    this.change?.();
  }
  get waves() {
    return this.plate?.waves;
  }
  exploreWaves(high = false) {
    if (!this.pan) this.setPan(true);
    if (!this.plate || this.plate.photo === 'pan') this.photograph(true, 'shadows');
    if (!this.plate) return;
    this.plate.waves ??= { tilt: 0.78, yaw: 0.22, zoom: 1, high };
    this.plate.waves.high = high;
    this.plate.notes = false;
    this.change?.();
  }
  leavePlate() {
    if (!this.plate?.waves) return this.photograph(false);
    this.plate.waves = undefined;
    this.plate.notes = false;
    this.change?.();
  }
  get waveAction() {
    return this.waves?.high ? 'Lower the Sun' : 'Raise the Sun';
  }
  get showingPhoto() {
    if (this.waves) return false;
    return this.plate?.status === 'ready' || !!this.plate?.retained;
  }
  adjacentPhoto(step: number) {
    const index = photos.indexOf(this.plate?.photo ?? 'pan');
    return photos[(index + step + photos.length) % photos.length];
  }
  turnPhoto(step: number) {
    this.photograph(true, this.adjacentPhoto(step));
  }
  photograph(open=true, photo: RingPhoto = 'pan') {
    if(!this.pan)return;
    this.plate=open ? {photo,retained:this.showingPhoto,status:'loading',close:false,notes:false}:undefined;
    this.change?.();
  }
  magnifyPan(close=!this.plate?.close){
    if(this.plate?.status!=='ready'||this.plate.close===close)return;
    this.plate.close=close;
    this.change?.();
  }
  pan = false;
  tabletop = false;
  gravity = true;
  strength = 1;
  panTime = 0;
  traceStart?: number;
  get tracing() {
    return this.pan && this.traceStart !== undefined;
  }
  trace(enable = true) {
    if (enable && (!this.pan || this.plate)) this.setPan(true);
    this.traceStart = enable ? this.panTime - (this.paused ? 9 : 0) : undefined;
    this.change?.();
  }
  tilt = 0.75;
  yaw = -0.12;
  zoom = 1;

  setPan(open: boolean) {
    this.rain = undefined;
    this.approach = 1;
    this.study = undefined;
    this.plate=undefined;
    this.traceStart = undefined;
    this.pan = open;
    this.change?.();
  }
  togglePull(enabled = !this.gravity) {
    this.gravity = enabled;
    this.change?.();
  }
  angle = 0.12;
  pitch = -0.11;
  height = 10;
  target = 10;
  contactTime?: number;
  comparingBounce = false;
  private resumeDrift = false;
  // Freeze only the encounter. Remember whether a subsequent journey
  // chapter should move, even across repeated before/after comparisons.
  inspectEncounter(side: -1 | 0 | 1) {
    if (this.diagram || this.approach < 1) return;
    if (!this.paused) this.resumeDrift = true;
    this.paused = true;
    if (side !== 0) this.comparingBounce = true;
    this.target = 0;
    this.contactTime = side * compareTime;
    this.change?.();
    return this.contactStatus.trim();
  }
  leaveEncounter() {
    if (this.resumeDrift && !this.reduced) this.paused = false;
    this.resumeDrift = false;
    this.contactTime = undefined;
    this.comparingBounce = false;
  }
  get bounceLabel() {
    return this.comparingBounce ? 'Hide elastic bounce' : 'Compare with an elastic bounce';
  }
  compareBounce(enabled = !this.comparingBounce) {
    if (this.diagram || this.approach < 1) return;
    this.comparingBounce = enabled;
    if (enabled) {
      this.target = 0;
      this.contactTime = this.paused ? compareTime : -1.5 - this.height / 3;
    }
    this.change?.();
  }
  // The screen lens continues where descent ends. Keep the headset
  // projection untouched and leave room for both comparison paths.
  lens = 1;
  private lensTarget = 1;
  private get canMagnify() {
    return this.display === 'screen' && !this.diagram && this.approach === 1 &&
      this.target === 0 && this.height === 0 && !this.comparingBounce;
  }
  frameIce(delta: number, scale: number) {
    if (this.canMagnify && (delta < 0 || this.lensTarget > 1)) {
      this.lensTarget = Math.max(1, Math.min(3, this.lensTarget * scale));
      return;
    }
    this.adjustHeight(delta);
  }
  adjustHeight(delta: number) {
    const old = this.target;
    this.target = Math.min(24, Math.max(0, old + delta));
    if (old === this.target) return;
    if (this.target > 0) this.comparingBounce = false;
    if (this.target === 0 && (this.contactTime === undefined || this.contactTime > 12))
      this.startEncounter();
    if ([old, this.target].some(h => h === 0 || h === 10)) this.change?.();
  }
  private startEncounter() {
    this.contactTime = -contactSeconds - (this.paused || this.reduced ? 0 : this.height / 3);
  }
  get contactStatus() {
    if (this.contactTime === undefined) return '';
    const phase = this.contactTime === 0 ? 'At contact' : this.contactTime < 0 ? 'Closing in' : this.contactTime < 12 ? 'Separating' : 'Encounter over';
    const held = this.comparingBounce && this.paused && Math.abs(this.contactTime) === compareTime;
    if (this.paused && this.contactTime === 0)
      return ' Paused at contact. Say “two seconds before impact” or “two seconds after impact”.';
    if (held && this.contactTime < 0)
      return ' Paused two seconds before contact. Gold measures the gap along the line of impact. Say “pause at contact” or “two seconds after impact”.';
    if (held)
      return ' Paused two seconds after contact. ' + compareBrief + ' Say “two seconds before impact” or “hide the comparison”.';
    return ' ' + phase + '. Say “replay the collision”, “pause at contact” or “compare the bounces”.' +
      (this.comparingBounce ? ' Comparison enabled. ' + compareBrief + ' Say “hide the comparison” to remove it.' : '');
  }
  seconds = 0;
  paused = false;
  private textured = false;
  private reveal = 1;
  private waited = 0;
  private fallback = false;
  // Includes the procedural fallback when the maps are unavailable.
  get hasSurface() {
    return this.textured;
  }
  get ready() {
    return this.approach === 1 && this.textured && this.reveal === 1;
  }
  get opening() {
    return smoothOpening(this.reveal);
  }
  fromShore() {
    this.reveal = 0;
  }
  rendered(fallback = false) {
    if (this.textured && this.fallback === fallback) return;
    this.fallback = fallback;
    this.textured = true;
    if (!this.ready) return;
    queueMicrotask(() => this.change?.());
  }
  brief() {
    if (this.rain) return '[Ring rain] ' + this.rain.brief() + (this.paused ? ' Paused.' : ' Moving.');
    if (this.study) return this.study.brief();
    if(this.plate){
      if (this.waves) return plateReading(this.plate) + ' Offer “' + this.waveAction + '”, “look along the rings”, “look from above” or “back to the photograph”.';
      const { photo, status } = this.plate;
      const next = photo === 'pan' ? 'show me Daphnis' : photo === 'daphnis' ? 'show me the wave shadows' : 'show me Daphnis’s waves in 3D';
      if (status === 'failed') return plateReading(this.plate);
      return plateReading(this.plate) + ' ' + ringPhotos[photo].credit +
        (status === 'ready' ? '. Offer “' + next + '” or “zoom in”.' : '. Wait for the photograph before describing it.');
    }
    if (this.pan)
      return (
        (this.tracing ? traceBrief + ' Offer “replay the ice paths” or “back to the wakes”.' : panBrief + ' Offer “trace ice near Pan”.') +
        (this.gravity ? ' Pan’s gravity on.' : ' Pan’s gravity off. The dim moon marks its position.') +
        (this.paused ? ' Ice paused.' : ' Ice moving.') +
        ' The luminous grains are motion guides. Select Pan to switch its gravity off or on. Offer “show me Cassini’s photograph of Pan”. Offer “turn off Pan’s gravity”, “turn it back on”, “pause” or “resume”.' +
        (this.tracing ? ' Back returns to Pan’s wakes.' : this.tabletop
          ? ' This is a tabletop model. Back returns to Saturn.'
          : ' Back returns to the ring ice.')
      );
    if (this.approach < 1)
      return (
        'Approaching the inner edge of the Encke Gap in Saturn’s A ring. The flight compresses distance and time. ' +
        (this.paused
          ? 'Approach paused. Say resume.'
          : 'Say pause to hold the approach or skip approach to reach the ice now.') +
        ' Wait for arrival before describing the local ice.'
      );
    if (!this.ready) return 'Loading the Encke Gap. Wait for confirmation.';
    return (
      edgeBrief + ' ' + this.sun.status(this.paused) + ' Offer “' + this.sun.label + '”. ' + shadowCredit +
      (this.fallback ? ' The fallback cloud bands are an artist’s approximation while the map is unavailable.' : '') +
      (this.target === 0 ? ' Ring plane selected.' : ' Above the ring selected.') + this.contactStatus +
      (this.canMagnify ? ' Say “zoom in” to inspect the ice or “zoom out” to restore the wide view.' : '') +
      (this.paused ? ' Drift paused.' : ' Drift playing.') +
      (this.reduced ? '' : ' Say “replay approach” to see the flight again.') +
      ' Offer “show me Pan”, “descend”, “rise”, “pause”, “resume” or “back to Saturn”.'
    );
  }
  change?: () => void;
  readonly reduced: boolean;
  private readonly display: 'screen' | 'headset';
  constructor(reduced: boolean, display: 'screen' | 'headset' = 'headset') {
    this.display = display;
    this.reduced = reduced;
    this.paused = reduced;
  }
  advance(dt: number, reduced: boolean) {
    if (!this.textured) {
      this.waited += dt;
      if (this.waited > 2) this.rendered(true);
    }
    if (this.reveal < 1 && this.textured) {
      this.reveal = reduced ? 1 : advanceOpening(this.reveal, dt);
      if (this.ready) queueMicrotask(() => this.change?.());
    }
    const step = Math.min(0.06, Math.max(0, dt));
    if (this.approach < 1) {
      if (reduced) this.approach = 1;
      else if (!this.paused && this.textured) this.approach = Math.min(1, this.approach + step / 6.5);
      if (this.approach === 1) queueMicrotask(() => this.change?.());
    }
    if (this.study) {
      this.study.advance(step);
      return;
    }
    if (!this.diagram && this.approach === 1 && this.sun.moving && (!this.paused || reduced)) {
      this.sun.advance(step, reduced);
      if (!this.sun.moving) queueMicrotask(() => this.change?.());
    }
    if (!this.paused) {
      if (this.rain) this.rain.seconds += step;
      this.seconds += step;
      if (!this.diagram && this.contactTime !== undefined && this.contactTime < 90) {
        const before = this.contactTime;
        this.contactTime += step;
        if (this.comparingBounce && before < compareTime && this.contactTime >= compareTime) {
          this.contactTime = compareTime;
          this.resumeDrift = true;
          this.paused = true;
          queueMicrotask(() => this.change?.());
        } else if ((before < 0 && this.contactTime >= 0) || (before < 12 && this.contactTime >= 12))
          queueMicrotask(() => this.change?.());
      }
      if (this.pan) this.panTime += step;
    }
    if (!this.canMagnify) this.lensTarget = 1;
    const immediate = reduced || this.diagram || this.comparingBounce || this.approach < 1;
    this.lens += (this.lensTarget - this.lens) * (immediate ? 1 : 1 - Math.exp(-step * 13));
    if (Math.abs(this.lens - this.lensTarget) < .001) this.lens = this.lensTarget;
    this.strength += (Number(this.gravity) - this.strength) * (reduced ? 1 : 1 - Math.exp(-step * 8));
    if (Math.abs(this.strength - Number(this.gravity)) < 0.001) this.strength = Number(this.gravity);
    this.height +=
      Math.sign(this.target - this.height) *
      Math.min(Math.abs(this.target - this.height), reduced ? Infinity : step * 3);
  }
  command(message: string, back: () => void): string | undefined {
    const q = message
      .toLowerCase()
      .trim()
      .replace(/[.!?]+$/, '')
      .replace(/^(?:stella,? |please )/, '');
    if (traceRequest(q)) {
      this.trace();
      return this.brief();
    }
    const photo = daphnisRequest(q) ?? (this.pan && plateRequest(q) ? 'pan' : undefined);
    if (photo === 'waves') {
      this.exploreWaves();
      return this.brief();
    }
    if (photo) {
      if (this.waves) this.leavePlate();
      if (!this.pan) this.setPan(true);
      if (this.plate?.photo !== photo || this.plate.status === 'failed') this.photograph(true, photo);
      else if (q === 'find daphnis') this.magnifyPan(true);
      return this.brief();
    }
    if(this.plate) {
      if (this.plate.photo !== 'pan' && /^(raise|lower) (?:the )?sun$/.test(q)) {
        this.exploreWaves(q.startsWith('raise'));
        return this.brief();
      }
      if (this.waves) {
        if (/^(?:go )?back(?: to (?:the )?(?:photo(?:graph)?|image|picture))?$/.test(q)) this.leavePlate();
        else if (/^look (along the rings|from above)$/.test(q)) {
          this.waves.tilt = q.endsWith('above') ? 1.5 : .17;
          this.waves.yaw = .22;
        } else if (/^zoom (in|out)$/.test(q)) {
          this.waves.zoom = Math.max(.65, Math.min(3, this.waves.zoom * (q.endsWith('in') ? 1.5 : 1/1.5)));
        } else if (/^(?:what|where|why|how|is |are )/.test(q)) return this.brief();
        else if (!/^(?:go )?back to (?:the model|pan|pan[’']s wakes|the wakes|(?:the )?(?:ring ice|ice|rings|saturn|orbit))$/.test(q)) return;
        else {
          this.leavePlate();
          return this.command(q, back);
        }
        return this.brief();
      }
      if(/^(?:go )?back to (?:the )?(?:ring ice|ice|rings|saturn|orbit)$/.test(q)){
        this.photograph(false);
        return this.command(q,back);
      }
      if (/^(?:next|previous) (?:photo|image|picture)$/.test(q)) this.turnPhoto(q.startsWith('next') ? 1 : -1);
      else if(/^(?:go )?back(?: to (?:the model|pan|pan[’']s wakes|the wakes))?$/.test(q))this.photograph(false);
      else if(/^(?:find pan|show me pan up close)$/.test(q) && this.plate.photo !== 'pan') this.photograph();
      else if(/^(?:zoom in|closer|find pan|show me pan up close)$/.test(q))this.magnifyPan(true);
      else if(/^(?:zoom out|whole photo|show both views)$/.test(q))this.magnifyPan(false);
      else if(!/^(?:what|where|why|how|is |are )/.test(q))return;
      return this.brief();
    }
    if (showRain(q)) {
      if (this.rain) this.setPaths(true);
      else this.openRain();
      return this.brief();
    }
    if (this.rain && !showPan(q) && !showBreakup(q)) {
      if (/^(?:show|trace|hide|turn off|turn on) (?:the )?(?:magnetic |rain )?paths$/.test(q))
        this.setPaths(!/^(hide|turn off)/.test(q));
      else if (/^(pause|resume|play)$/.test(q)) {
        this.paused = q === 'pause';
        this.change?.();
      } else if (/^(?:go )?back(?: to (?:the )?(?:saturn|ring ice|ice|model|orbit))?$/.test(q)) {
        if (this.tabletop || /saturn|model|orbit/.test(q)) {
          this.rain = undefined;
          back();
          return 'Returning to Saturn.';
        }
        this.setPan(false);
        return 'Returning to the ring ice.';
      } else if (!/^(what|where|why|how|is |are )/.test(q)) return;
      return this.brief();
    }
    if (showBreakup(q)) {
      if (!this.study) this.openStudy();
      else if (q.startsWith('replay')) this.study.replay();
      return this.brief();
    }
    if (this.study && !showPan(q)) {
      if (this.study.paired && /^(?:go )?back$/.test(q)) {
        this.study.showBoth(false);
        return this.study.brief();
      }
      if (/^(?:go )?back(?: to (?:the )?(?:ice|ring ice|rings))?$/.test(q)) {
        if (this.tabletop) back();
        else this.setPan(false);
        return this.tabletop ? 'Returning to Saturn.' : 'Returning to the nearby ice.';
      }
      if (/^(?:go )?back to (?:saturn|orbit|the model)$/.test(q)) {
        this.approach = 1;
        this.study = undefined;
        back();
        return 'Returning to Saturn.';
      }
      return this.study.command(q);
    }
    if (this.tracing) {
      if (/^(?:replay|restart)(?: (?:the )?(?:ice )?(?:paths|encounter))?$/.test(q)) {
        this.paused = false;
        this.trace();
        return this.brief();
      }
      if (/^(?:(?:go )?back(?: to (?:the |pan['’]s )?wakes)?|hide (?:the )?(?:ice )?paths)$/.test(q)) {
        this.trace(false);
        return this.brief();
      }
      if (/^(?:why|what|how|which|where)\b.*\b(?:blue|gold|grains?|horseshoe|pan|paths?)\b/.test(q)) return this.brief();
    }
    if (showPan(q)) {
      this.setPan(true);
      return this.brief();
    }
    if (this.pan) {
      if (/^(?:go )?back(?: to (?:the )?(?:ice|ring ice|rings))?$/.test(q)) {
        if (this.tabletop) back();
        else this.setPan(false);
        return this.tabletop ? 'Returning to Saturn.' : 'Returning to the nearby ice.';
      }
      const match =
        /^(?:turn|switch) (?:it (?:back )?)?(on|off)(?: (?:pan['’]s |the )?(?:gravity|pull))?$|^(?:turn|switch) (?:pan['’]s |the )?(?:gravity|pull) (?:back )?(on|off)$/.exec(
          q,
        );
      if (match) {
        this.togglePull((match[1] ?? match[2]) === 'on');
        return this.brief();
      }
      if (/^(?:pause|play|resume)$/.test(q)) {
        this.paused = q === 'pause';
        this.change?.();
        return this.brief();
      }
      if (/^(?:go )?back to (?:saturn|orbit|the model)$/.test(q)) {
        this.pan = false;
        back();
        return 'Returning to Saturn.';
      }
      if (
        /^(?:what (?:makes |causes |is (?:this|pan)|are (?:these|those)|happens)|why (?:is |are |do |does )|where (?:are we|is pan)|how (?:wide|big|fast)|is (?:this|pan)|are (?:these|those))/.test(
          q,
        )
      )
        return this.brief();
      return;
    }
    if (/^(?:go )?back(?: to (?:saturn|orbit|the model))?$/.test(q)) {
      back();
      return 'Returning to the previous orbital view.';
    }
    if (/^(?:replay|restart|repeat) (?:the )?(?:ring )?approach$/.test(q)) {
      if (this.reduced) return 'The approach is disabled with reduced motion.';
      this.flyIn();
      return this.brief();
    }
    if (this.approach < 1) {
      if (/^(?:skip (?:the )?approach|skip to (?:the )?ice)$/.test(q)) {
        this.approach = 1;
        this.change?.();
        return this.brief();
      }
      if (/^(?:pause|resume|play|stop)$/.test(q)) {
        this.paused = q === 'pause' || q === 'stop';
        this.change?.();
        return this.brief();
      }
      if (enterEdge(q) || /^(what|where|how|are we)/.test(q)) return this.brief();
    }
    const request=q.replace(/^(?:(?:can|could|would) (?:you|we) )?(?:please )?/,'');
    const shadow=/^(?:enter|show(?: me)?|go into|take me (?:in|into)|fly (?:me )?into|move into) (?:the |saturn['’]s )?(?:shadow|eclipse)$/.test(request);
    const sunlight=/^(?:restore (?:the )?sunlight|(?:go |take me )?back (?:in|into|to) (?:the )?sunlight|leave (?:the |saturn['’]s )?shadow)$/.test(request);
    if (shadow || sunlight) {
      if (this.approach < 1) return 'Wait for the ice or say “skip approach” before changing the light.';
      return this.selectShadow(shadow) + ' ' + shadowCredit;
    }
    if(/^(?:why (?:did (?:the ice|it) (?:go|turn) dark|is (?:the ice|it) (?:so )?dark)|where (?:is|did) the sun(?: go)?|what causes (?:this|the) (?:shadow|eclipse))$/.test(q))
      return this.sun.status(this.paused)+' As the ice orbits, Saturn can come between it and the Sun. That cuts off direct sunlight. '+shadowCredit;
    if (!this.diagram && /^(?:why (?:is the ice|are (?:the|those) pieces) (?:blue|so blue)|are (?:the|those) (?:cracks|fractures|chips) real|what (?:are|is) (?:the|those|that) (?:white lines|cracks|ice made of))$/.test(request))
      return 'Saturn’s rings contain ice, rock and dust. We imagined these chips and the cracks inside them. The blue tint helps you see through the frost. The cracks are there before the pieces touch. ' + iceSource;
    if (this.canMagnify && /^(?:zoom in(?: on (?:the )?ice)?|zoom out|reset (?:the )?lens)$/.test(request)) {
      this.lensTarget = request.startsWith('zoom in') ? Math.min(3, this.lensTarget * 1.8) : 1;
      return this.lensTarget === 1 ? 'Restoring the wide view in the ring plane.' :
        'Magnifying the ice. Look for pale fractures under the frost. The cracks are illustrated.';
    }
    if (/^(?:what happened|why did they bounce|do (?:they|the (?:ice|particles|rings)) collide|how (?:do|did) they collide)$/.test(request))
      return contactBrief + ' ' + contactSource + this.contactStatus;
    const sample = /^(?:(?:show me|pause|go to|take me to) )?(?:two|2) seconds (before|after) (?:the )?(?:contact|impact|collision)$/.exec(request);
    if (sample) return this.inspectEncounter(sample[1] === 'before' ? -1 : 1);
    if (!this.diagram && /^(?:compare (?:the )?(?:two )?(?:bounces|collisions)|show(?: me)? (?:a |an |the )?(?:perfectly )?elastic (?:bounce|collision)|what if (?:the ice|they) bounced perfectly)$/.test(request)) {
      if (this.approach < 1) return 'Wait for arrival or say “skip approach” first.';
      this.compareBounce(true);
      return (this.paused ? 'Paused two seconds after contact. ' : 'Watch for a pause two seconds after contact. ') + compareBrief;
    }
    if (this.comparingBounce && !this.diagram && /^(?:hide|remove) (?:the )?(?:comparison|elastic bounce|blue outlines)$/.test(request)) {
      this.compareBounce(false);
      return 'Comparison hidden.' + (this.paused ? ' Say “resume” to keep watching.' : '');
    }
    if (!this.diagram && /^(?:what do the blue outlines mean|where did the energy go)$/.test(request))
      return compareBrief + ' ' + contactSource;
    const hold = /^(?:pause|freeze|stop) at (?:the )?(?:contact|impact|collision)$/.test(request);
    const replay = /^(?:watch|show(?: me)?|replay|see|play) (?:a |the )?(?:ring |ice )?(?:collision|impact|ice collide|pieces collide)(?: again)?$/.test(request);
    if (hold || replay || /^(?:go down|descend|take me closer|go closer|go down to the ice)$/.test(q)) {
      if (this.approach < 1) return 'Wait for arrival or say “skip approach” first.';
      if (hold) {
        this.inspectEncounter(0);
        return 'Paused at contact. ' + contactBrief;
      } else {
        if (replay) this.paused = false;
        if (replay || this.target !== 0 || this.contactTime === undefined) this.startEncounter();
      }
      this.target = 0;
      this.change?.();
      return ('Moving to the ring plane beside the ice.' +
        (this.paused ? ' Paused. Say resume to watch.' : ' Look toward Saturn to see the collision.')) + ' ' + contactBrief;
    }
    if (/^(?:rise|go up|pull up|rise above the rings)$/.test(q)) {
      this.comparingBounce = false;
      this.target = 10;
      this.change?.();
      return 'Rising above the edge of the ring.';
    }
    if (/^(pause|resume|play)$/.test(q)) {
      this.resumeDrift = false;
      this.paused = q === 'pause';
      this.change?.();
      return this.paused ? 'Ring motion paused.' : 'Ring motion playing.';
    }
    if (
      enterEdge(q) ||
      /^(?:where are we|what am i looking at|what is this|how wide is the gap|what are (?:these|the rings) made of|is this real)$/.test(
        q,
      )
    )
      return this.ready ? edgeBrief+' '+this.sun.status(this.paused) : 'The ring view is still loading.';
  }
}

// Approximate field of irregular ice on the dense side only. Keep the
// near edge clear of the visitor for the entire descent and drift.
export function particles(count: number, seed: number, near: number, far: number, maxRadius: number) {
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  const result = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    const size = maxRadius * (0.12 + 0.88 * random() ** 3);
    const depth = near + (far - near) * random() ** 1.5;
    const span = Math.min(160, depth * 1.6 + 8);
    result.set(
      [(random() - 0.5) * span * 2, (random() + random() - 1) * (4 - size), -depth - size * 1.45, size],
      i * 4,
    );
  }
  return result;
}
