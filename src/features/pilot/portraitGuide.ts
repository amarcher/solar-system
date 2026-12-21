import { beats, type ResonantMoon } from './resonance';
import { lineupMoons } from './tideLayout';

export const portraitHint =
  'Turn a colored track to move all three moons. A tap on a track sets the time. A tap on a moon follows it. On “show me their real sizes” the moons become spheres at their relative mean diameters for ten seconds, then the equal-size stretch comparison returns. Ask “Which one is Europa?” or “Which moon goes around fastest?” to briefly light its colored track without changing the clock. “Follow the blue one” selects Europa. “Show me one lap of stretching” lights the tracks with each moon’s own stretch over one counted lap.';

function normalize(message: string) {
  return message
    .toLowerCase()
    .replace(/[.,?!]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:could|can|would) (?:you|we) /, '')
    .replace(/^please /, '');
}

export function stretchLapRequest(message: string) {
  const text = normalize(message);
  return /^(?:show(?: me| us)?|play|watch|replay) (?:one|a|the) (?:full )?(?:lap|orbit|cycle) of (?:tidal )?(?:stretching|flexing)$/.test(
    text,
  );
}

// JPL mean radii in kilometres. https://ssd.jpl.nasa.gov/sats/phys_par/
export const meanRadius = { io: 1821.49, europa: 1560.80, ganymede: 2631.20 } as const;

export function sizeRequest(message: string) {
  return /^(?:show(?: me| us)?|compare|see) (?:their|the|these moons[’']?) (?:real|actual|relative|true) sizes?(?: please)?$|^(?:show(?: me| us)?|see) (?:them|these moons|the moons) (?:to scale|at (?:their )?(?:real|actual|relative) sizes?)$/.test(normalize(message));
}

const names = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede' };
const colors = { io: 'gold', europa: 'blue', ganymede: 'violet' };
const targets: Record<string, ResonantMoon> = {
  io: 'io',
  gold: 'io',
  golden: 'io',
  yellow: 'io',
  europa: 'europa',
  blue: 'europa',
  cyan: 'europa',
  middle: 'europa',
  ganymede: 'ganymede',
  violet: 'ganymede',
  purple: 'ganymede',
};
type Options = {
  cinema?: boolean;
  count: (moon: ResonantMoon) => number;
  follow: (moon: ResonantMoon) => void;
};

// The pointer lives on the same clock as the three portraits. Its lifetime
// uses elapsed wall time so it can fade even in a paused shared view.
export class PortraitGuide {
  hover?: ResonantMoon;
  pointAt(id?: ResonantMoon) {
    this.hover = id;
  }
  private cue?: { id: ResonantMoon; until: number };

  private sizeStart?: number;

  // A visual cue, independent of orbital phase and simulation speed.
  sizeMix(reduced: boolean) {
    if (this.sizeStart === undefined) return 0;
    const age = performance.now() - this.sizeStart;
    if (age >= 10000) return 0;
    if (reduced) return 1;
    const t = Math.min(1, age / 600, (10000 - age) / 600);
    return t * t * (3 - 2 * t);
  }

  clear() {
    this.hover = undefined;
    this.sizeStart = undefined;
    this.cue = undefined;
  }

  strength(id: ResonantMoon, reduced: boolean, stretch = 0) {
    if (!this.cue) return stretch;
    const left = this.cue.until - performance.now();
    if (left <= 0) {
      this.cue = undefined;
      return stretch;
    }
    // Fade the other tracks back to their normal contrast while pointing.
    const amount = reduced ? 1 : Math.min(1, left / 650, (5000 - left) / 160);
    return stretch * (1 - amount) + (this.cue.id === id ? amount : 0);
  }

  answer(question: string, { cinema, count, follow }: Options) {
    const text = normalize(question);
    if (/^(?:how (?:do|can) (?:i|we) (?:turn|move|drag) (?:the |these )?(?:dots|tracks|moons)|what (?:do|are) (?:the |these )?(?:bright |colored )?(?:arcs|tracks)(?: mean| showing)?)$/.test(text))
      return cinema ? 'Leave cinema to see the orbital clocks.' :
        'Turn the violet track around Ganymede. The bright arcs show how far each moon has traveled since you started dragging. A full circle means one orbit or more. Try a quarter turn on circular orbits. Io goes all the way around while Europa goes halfway. Turn back to undo it.';
    if (sizeRequest(text)) {
      this.sizeStart = performance.now();
      return 'Showing relative sizes for ten seconds. Ganymede is about 1.7 times as wide as Europa. The spheres use JPL mean radii. The rings show orbital timing. The stretching view returns automatically.';
    }
    if (/^(?:are (?:they|these moons|the moons) (?:really )?the same size|are (?:these|those) their (?:real|actual) sizes|is this to scale)$/.test(text)) {
      if (this.sizeMix(true)) return 'The spheres show relative mean diameters. The rings show orbital timing only.';
      return 'We show all three at equal size to compare timing. Ganymede is largest, then Io, then Europa. Say “show me their real sizes” to compare them.';
    }
    if (/^(?:is (?:the |this |that )?(?:stretching|flexing) real|do (?:they|the moons|these moons) really (?:stretch|flex)(?: (?:that|this) much)?)$/.test(text))
      return 'Jupiter really does stretch these moons. The model magnifies each bulge separately so you can see when it changes. Use the timing to compare them.';
    const select = (moon: ResonantMoon) => {
      this.clear();
      follow(moon);
      return 'Following ' + names[moon] + '. Go back to compare all three again.';
    };
    if (/^(?:follow|focus on) (?:that one|it|the highlighted (?:one|moon))$/.test(text)) {
      if (!this.cue || cinema || this.cue.until <= performance.now())
        return 'Which moon? Say “follow Io”, “follow Europa” or “follow Ganymede”.';
      return select(this.cue.id);
    }
    const choice =
      /^(which (?:one|moon|dot) is|where is|what is|which moon has|point out|highlight|identify|follow|focus on) (?:the )?([a-z]+)(?: (?:one|moon|dot|track|ring))?$/.exec(
        text,
      );
    let id: ResonantMoon | undefined;
    if (choice && Object.hasOwn(targets, choice[2])) {
      id = targets[choice[2]];
      if (choice[1] === 'which moon has' && !text.endsWith(' dot')) return;
      if (choice[1] === 'follow' || choice[1] === 'focus on') {
        return select(id);
      }
    } else {
      const size = /^which (?:one|moon|of them) is (?:really )?(?:the )?(biggest|largest|smallest)$/.exec(text);
      if (size) id = size[1] === 'smallest' ? 'europa' : 'ganymede';
      const pace =
        /^which (?:one|moon|dot) (?:moves|orbits|goes around|goes around jupiter) (?:the )?(fastest|slowest)$/.exec(
          text,
        );
      if (pace) id = pace[1] === 'fastest' ? 'io' : 'ganymede';
      const laps =
        /^which (?:one|moon) (?:has gone around|has orbited|went around) (once|twice|three times|four times)(?: so far)?$/.exec(
          text,
        );
      if (laps) {
        const n = ['once', 'twice', 'three times', 'four times'].indexOf(laps[1]) + 1;
        if (count('io') < 0) return 'No count is running. Say “play one lap” to count from here.';
        id = lineupMoons.find((moon) => count(moon) === n);
        if (!id) return 'None had exactly that many completed orbits when you asked.';
      }
    }
    if (!id) return;
    const turns = beats[id].turns;
    const total = count(id);
    if (!cinema) this.cue = { id, until: performance.now() + 5000 };
    const point = cinema ? '' : 'The ' + colors[id] + ' track is highlighted for a few seconds. ';
    const held =
      total < 0
        ? ''
        : 'When you asked, ' +
          names[id] +
          ' had completed ' +
          total +
          ' orbit' +
          (total === 1 ? '' : 's') +
          ' in this count. ';
    return (
      names[id] +
      '. ' +
      point +
      held +
      (turns === 1
        ? 'One Ganymede orbit sets the length of the count.'
        : 'In this model ' + names[id] + ' makes ' + turns + ' orbits for every one by Ganymede.')
    );
  }
}
