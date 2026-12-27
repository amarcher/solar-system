import { gm } from './moonGravity';
import { pullPairs, type PullPair } from './pullGuide';
import { MathUtils } from 'three';
import { beats, meanEccentricity, tideDrop, conjunctionStrength, displayEccentricity, resonant, type ResonantMoon } from './resonance';

const names = { io: 'Io', europa: 'Europa', ganymede: 'Ganymede' };
// JPL JUP365 mean semimajor axes (km), https://ssd.jpl.nasa.gov/sats/elem/
// Use the displayed longitudes but remove orbit compression and artistic
// eccentricity. The same two masses cancel in F(theta) / F(pi).
const meanRadius = { io: 421800, europa: 671100, ganymede: 1070400 };
export const pullBrief =
  'Ask “How much does Jupiter’s tide really change on Io?” to compare the illustration with a JPL mean orbit. ' +
  'Ask “How hard are Io and Europa pulling on each other?” for a live comparison, or in the resonance overview say “show me the strongest pull between Io and Ganymede”. ' +
  'Ask “Which moon raises the strongest tide on Io?” to compare the other two with Jupiter at this angle. Compare tidal gradients only. Do not infer bulge heights or heating rates. ' +
  'In the overview or a tidal close-up, offer “show me Europa’s tide on Io” to isolate the magnified field or “show me Jupiter’s tide on Io” to restore it. ' +
  'For a two-stop experiment, ask “How strong is Europa’s tide on Io?” at opposition and again after “align Io and Europa”. ';

function separationSquared(a: ResonantMoon, b: ResonantMoon, angle: number) {
  const r = meanRadius[a],
    s = meanRadius[b];
  return r * r + s * s - 2 * r * s * Math.cos(angle);
}

// Reverse the ordered pair at the same separation. The common 2 / d³
// cancels for gradients per unit length, even while the moons move.
export function reciprocalGradient(a: ResonantMoon, b: ResonantMoon, arrows = true) {
  const [heavy, light] = gm[a] > gm[b] ? [a, b] : [b, a];
  const ratio = Number((gm[heavy] / gm[light]).toFixed(2));
  return names[heavy] + ' raises a tidal gradient on ' + names[light] +
    ' about ' + ratio + ' times as strong as the one ' + names[light] + ' raises on ' +
    names[heavy] + '. The two moons pull on each other with equal force, but the more massive moon creates a steeper change in gravity across the other. Compare tidal acceleration per kilometer along their line of centers, not actual deformation or heat.' + (arrows ? ' Each arrow field is scaled separately.' : '');
}

const trio: ResonantMoon[] = ['io', 'europa', 'ganymede'];

function directTide(text: string, focus?: string) {
  const ranking = /^(?:which|what) moon (?:raises the (?:strongest|biggest|largest) tides? on|stretches) (io|europa|ganymede|this moon|it)(?: the most)?$/.exec(text);
  const pair =
    /^how strong (?:is|are) (io|europa|ganymede)['’]s (?:direct )?(?:tides?|tidal (?:pull|force|effect)) on (io|europa|ganymede|this moon|it)$/.exec(text) ??
    /^how much does (io|europa|ganymede) stretch (io|europa|ganymede|this moon|it)$/.exec(text);
  const target = ranking?.[1] ?? pair?.[2];
  if (!target) return;
  const world = resonant(target) ? target : focus;
  if (!world || !resonant(world) || pair?.[1] === world) return;
  return { world, source: pair && resonant(pair[1]) ? pair[1] : undefined };
}

function compareTides(
  world: ResonantMoon,
  source: ResonantMoon | undefined,
  gap: (a: ResonantMoon, b: ResonantMoon) => number,
) {
  const [first, second] = trio
    .filter((id) => id !== world)
    .map((id) => ({
      id,
      strength: gm[id] / separationSquared(world, id, gap(world, id)) ** 1.5,
    }))
    .sort((a, b) => b.strength - a.strength);
  const nearTie = first.strength / second.strength < 1.01;
  const selected = source === second.id ? second : first;
  const ratio = gm.jupiter / meanRadius[world] ** 3 / selected.strength;
  const times = Number(ratio.toPrecision(2)).toLocaleString('en-US');
  const ranking = nearTie
    ? names[first.id] + ' and ' + names[second.id] + ' were nearly tied.'
    : names[first.id] + ' raised a stronger direct tide than ' + names[second.id] + '.';
  return (
    'On ' + names[world] + ' at that angle, ' + (source ? '' : ranking + ' ') +
    'Jupiter’s tide was about ' + times + ' times as strong as ' + names[selected.id] + '’s. ' +
    'The moons’ nudges keep real orbits oval so Jupiter flexes them each lap. ' +
    'Estimate using circular orbits at JPL mean distances.'
  );
}

// Normalize to this pair at conjunction. Keep phase and distances
// identical to the numerical answer, independent of rendered moon sizes.
export function relativePull(a: ResonantMoon, b: ResonantMoon, angle: number) {
  return (meanRadius[a] - meanRadius[b]) ** 2 / separationSquared(a, b, angle);
}

// Within one pair GM cancels. Relative force scales as 1/d² and the
// leading direct tidal gradient as 1/d³.
export function relativeTide(a: ResonantMoon, b: ResonantMoon, angle: number) {
  return relativePull(a,b,angle) ** 1.5;
}

function distanceKm(squared: number) {
  return (Math.round(Math.sqrt(squared) / 1000) * 1000).toLocaleString('en-US') + ' km';
}

function pull(a: ResonantMoon, b: ResonantMoon, angle: number) {
  const distance = separationSquared(a, b, angle);
  const ratio = (meanRadius[a] + meanRadius[b]) ** 2 / distance;
  const comparison = ratio < 1.005
    ? 'Their pull is about the same as the minimum. At their closest it is about ' +
      Number((1 / relativePull(a, b, Math.PI)).toFixed(1)) + ' times as strong.'
    : 'They pull on each other about ' + Number(ratio.toFixed(ratio < 2 ? 2 : 1)) +
      ' times as strongly as when they are on opposite sides of Jupiter.';
  return names[a] + ' and ' + names[b] + ' were about ' + distanceKm(distance) + ' apart when you asked. ' +
    comparison + ' The two forces are equal and opposite. This estimate uses the angle in the model and circular orbits at JPL mean distances.';
}

const neighbors = [
  ['io', 'europa'],
  ['europa', 'ganymede'],
] as const;

function sample() {
  return { x: 0, z: 0, e: 0, phase: -1 };
}

// Sample the local orbital plane, before perspective, screen projection
// and the common tilt. No React updates or voice traffic on animation frames.
export class MoonReading {
  private positions = { io: sample(), europa: sample(), ganymede: sample() };

  record(id: ResonantMoon, x: number, z: number, e: number, phase: number) {
    const p = this.positions[id];
    p.x = x;
    p.z = z;
    p.e = e;
    p.phase = phase;
  }

  answer(
    message: string,
    focus: string | undefined,
    phase: number,
    motion: 'forward' | 'paused' | 'being dragged' | 'in rewind',
    next: string,
    viewpoint: 'orbit' | 'surface' | 'moonrise',
    shown?: PullPair,
    meeting?: PullPair,
    changingIo = false,
  ) {
    const text = message
      .toLowerCase()
      .replace(/[.,?!]/g, ' ')
      .trim()
      .replace(/\s+/g, ' ')
      .replace(/^(?:hey )?stella /, '')
      .replace(/^(?:can|could) you tell (?:me|us) /, '')
      .replace(/ (?:right now|now|at the moment|in this model)$/, '');
    const pairInView = shown ?? meeting;
    const selected = pairInView && viewpoint === 'orbit' ? pullPairs[pairInView] : undefined;
    const why = meeting && /^(?:why (?:does (?:this|that) (?:alignment|conjunction|meeting) matter|is (?:this|that) (?:alignment|conjunction|meeting) important)|what (?:happens|is happening) (?:at|during) (?:this|that) (?:alignment|conjunction))$/.test(text);
    const askAcceleration = selected && /^(?:how (?:much|fast) (?:are they accelerating|do they accelerate)(?: (?:toward|towards) each other)?|what (?:is their acceleration|are their accelerations))$/.test(text);
    const askPull = selected && /^(?:how (?:hard|strongly|much) (?:are|do) they (?:pull|pulling|tug|tugging) on (?:each other|one another)|how strong is (?:their (?:gravitational )?pull|the (?:gravity|attraction|pull) between them))$/.test(text);
    const askGap = selected && /^(?:how (?:many degrees |far )apart are they|are they (?:aligned|lined up|lining up))$/.test(text);
    const tide =
      /^(?:is|which way is) (io|europa|ganymede|it|this moon) (?:stretching|flexing|relaxing|moving|moving (?:inward|outward)|(?:moving|getting) (?:closer(?: to jupiter)?|farther away(?: from jupiter)?)|stretching or relaxing|at its (?:closest(?: to jupiter)?|farthest(?: from jupiter)?))$/.exec(
        text,
      );
    const pair =
      /^are (io|europa|ganymede) and (io|europa|ganymede) (?:aligned|lining up|lined up|in conjunction)$/.exec(
        text,
      ) ??
      /^(?:how far apart are|how many degrees apart are) (io|europa|ganymede) and (io|europa|ganymede)$/.exec(
        text,
      );
    const gravity =
      /^(?:how (?:hard|strongly|much) (?:are|do) (io|europa|ganymede) and (io|europa|ganymede) (?:pull|pulling|tug|tugging) on (?:each other|one another))$/.exec(
        text,
      ) ??
      /^(?:how strong is|what is|what’s|what's) (?:the )?(?:gravity|pull|gravitational pull|attraction|gravitational attraction) between (io|europa|ganymede) and (io|europa|ganymede)$/.exec(
        text,
      ) ??
      /^how (?:hard|strongly|much) (?:does|is) (io|europa|ganymede) (?:pull|pulling|tug|tugging) on (io|europa|ganymede)$/.exec(
        text,
      );
    const overview =
      /^(?:(?:which|what) (?:two )?(?:moons|pair) (?:are|is) (?:aligned|lining up|lined up|in conjunction|closest to alignment)|are (?:any|the) moons (?:aligned|lining up|lined up)|what does the gold line mean)$/.test(
        text,
      );
    const future =
      /^(?:(?:which|what) (?:two )?(?:moons|pair) (?:will )?(?:line up|align|lines up) next|when is the next (?:alignment|conjunction)|how long (?:until|till) the next (?:alignment|conjunction))$/.test(
        text,
      );
    const compare = /^(?:which (?:of (?:the |these )?(?:three )?)?moons? (?:are|is) (?:stretching(?: more)?|flexing|relaxing|stretching and which are relaxing)|how are (?:the |these )?(?:three )?moons flexing)$/.test(text);
    const variation = /^how much does jupiter['’]s (?:tide|tidal pull) (?:really )?change on (io|europa|ganymede|this moon|it)(?: (?:in real life|over one orbit))?$/.exec(text);
    const jupiter = variation ?? /^how strong (?:is|are) jupiter['’]s (?:tides?|tidal (?:pull|force|effect)) on (io|europa|ganymede|this moon|it)$/.exec(text);
    const subject = jupiter && (resonant(jupiter[1]) ? jupiter[1] : focus);
    if (jupiter && (!subject || !resonant(subject))) return;
    const direct = directTide(text, focus);
    // A moonrise supplies mean longitudes only. Don't infer instantaneous
    // strain, a scheduled conjunction or a visible marker from those.
    if (viewpoint === 'moonrise' && !pair && !gravity && !direct) return;
    if (!why && !askAcceleration && !askPull && !askGap && !compare && !tide && !pair && !overview && !future && !gravity && !direct && !jupiter) return;
    const body = tide && (resonant(tide[1]) ? tide[1] : focus);
    if (tide && (!body || !resonant(body))) return;
    if ((pair && pair[1] === pair[2]) || (gravity && gravity[1] === gravity[2])) return;
    if (Object.values(this.positions).some((p) => p.phase !== phase))
      return 'The three moons are still being placed. Ask again once they appear.';
    const angle = (id: ResonantMoon) => Math.atan2(-this.positions[id].z, this.positions[id].x);
    const gap = (a: ResonantMoon, b: ResonantMoon) => {
      const delta = angle(a) - angle(b);
      return Math.abs(Math.atan2(Math.sin(delta), Math.cos(delta)));
    };
    if (askAcceleration && selected) {
      const [a, b] = selected;
      const d2 = separationSquared(a, b, gap(a, b));
      // Convert km/s² to mm/s². The display radius never enters the estimate.
      const amount = (source: ResonantMoon) => Number((gm[source] * 1e6 / d2).toPrecision(2));
      return 'From their mutual pull alone, ' + names[a] + ' accelerates toward ' + names[b] +
        ' at about ' + amount(b) + ' millimeters per second squared. ' +
        names[b] + ' accelerates toward ' + names[a] + ' at about ' + amount(a) +
        ' millimeters per second squared. This estimate uses their angle when you asked and JPL mean orbital radii.';
    }
    if (why && meeting) {
      const [inner, outer] = pullPairs[meeting];
      const ratio = relativePull(inner, outer, gap(inner, outer)) / relativePull(inner, outer, Math.PI);
      return names[inner] + ' and ' + names[outer] + ' line up on the same side of Jupiter. ' +
        'Their mutual pull here is about ' + Number(ratio.toFixed(1)) +
        ' times as strong as on opposite sides. Jupiter still does most of the stretching. ' +
        compareTides(inner, outer, gap);
    }
    if (subject && resonant(subject)) {
      // Recover the Kepler radius from the rendered true anomaly. Using
      // the compressed 3D radius here would disagree with the arrows.
      const e = this.positions[subject].e;
      const illustrated = displayEccentricity(subject);
      if (e !== 0 && e !== illustrated)
        return 'The orbits are changing shape. Ask again when the comparison settles.';
      if (variation)
        return 'From nearest to farthest, Jupiter’s tidal pull on ' + names[subject] +
          ' drops by about ' + tideDrop(meanEccentricity[subject]) + ' using JPL’s rounded mean orbit.' +
          (e === 0 ? ' It stays constant on the comparison circle.' :
            ' We exaggerate the oval so you can see it. Here the drop is ' + tideDrop(e) + '.') +
          ' These percentages describe the change in gravity across the moon, not how much rock moves or heat is made.';
      const anomaly = angle(subject) - beats[subject].peri;
      const radius = (1 - e * e) / (1 + e * Math.cos(anomaly));
      const percent = Math.round(100 * ((1 - illustrated) / radius) ** 3);
      const when = e === 0 ? 'It stays steady on this circle.' :
        Math.abs(Math.sin(anomaly)) < 1e-5 ? (Math.cos(anomaly) > 0 ? 'This is the nearest point.' : 'This is the farthest point.') :
        (Math.sin(anomaly) > 0 ? 'It weakens on the way out.' : 'It grows stronger on approach.');
      return 'When you asked, Jupiter’s tide on ' + names[subject] + ' was about ' + percent +
        '% of its maximum on this moon’s illustrated oval orbit. ' + when +
        ' This compares the tidal gradient at different distances. The orbit is exaggerated. This percentage does not measure heating.';
    }
    if (selected && askPull) return pull(selected[0], selected[1], gap(selected[0], selected[1]));
    if (changingIo && (compare || body === 'io')) {
      const e = this.positions.io.e;
      const fraction = Math.round(100 * e / displayEccentricity('io'));
      return 'Io’s orbit was at about ' + fraction + '% of its original illustrated eccentricity. ' +
        'For that orbit, Jupiter’s tidal gradient drops by ' + tideDrop(e) +
        ' from nearest to farthest. The smaller the drop, the less the bulge changes. ' +
        'Europa and Ganymede keep their original tracks in this experiment.';
    }
    if (compare) {
      if (trio.every(id=>this.positions[id].e === 0))
        return 'All three shapes stay steady on circular orbits in this model.';
      if (trio.some(id=>this.positions[id].e !== displayEccentricity(id)))
        return 'The orbits are changing shape. Ask again when the comparison settles.';
      const changes = trio.map(id=>{
        const anomaly = angle(id) - beats[id].peri;
        const state = Math.abs(Math.sin(anomaly)) < 1e-5
          ? Math.cos(anomaly)>0 ? 'at maximum stretch' : 'at minimum stretch'
          : Math.sin(anomaly)<0 ? 'stretching more' : 'relaxing';
        return names[id] + ' was ' + state;
      });
      const at = motion === 'forward' ? 'When you asked' : 'The model was ' + motion + '. On forward playback at that point';
      return at + ', ' + changes[0] + ', ' + changes[1] + ' and ' + changes[2] + '. Each moon has its own exaggerated scale.';
    }
    if (direct) return compareTides(direct.world, direct.source, gap);
    if (gravity && resonant(gravity[1]) && resonant(gravity[2]))
      return pull(gravity[1], gravity[2], gap(gravity[1], gravity[2]));
    const separation = (a: ResonantMoon, b: ResonantMoon) => {
      const degrees = MathUtils.radToDeg(gap(a, b));
      const value =
        degrees < 1e-5
          ? 'aligned'
          : degrees < 1
            ? 'less than 1° apart'
            : 'about ' + Math.round(degrees) + '° apart';
      return names[a] + ' and ' + names[b] + ' were ' + value + ' as seen from Jupiter’s center.';
    };
    const prefix = 'In the model when you asked, ';
    if (selected && askGap) {
      const [a,b] = selected;
      return prefix + separation(a,b) + ' At that angle on circles with JPL mean orbit radii, their centers would be about ' +
        distanceKm(separationSquared(a,b,gap(a,b))) + ' apart.';
    }
    if (body && resonant(body)) {
      const name = names[body];
      const e = this.positions[body].e;
      if (e === 0)
        return (
          prefix +
          name +
          ' was on a circle. Its distance from Jupiter and its tidal stretch stay steady in this comparison.'
        );
      if (e !== displayEccentricity(body))
        return (
          prefix +
          name +
          ' was changing orbit shapes. Wait for the comparison to settle to judge its stretch.'
        );
      const anomaly = angle(body) - beats[body].peri;
      if (Math.abs(Math.sin(anomaly)) < 1e-5)
        return (
          prefix +
          name +
          (Math.cos(anomaly) > 0
            ? ' was closest to Jupiter, at maximum stretch.'
            : ' was farthest from Jupiter, at minimum stretch.')
        );
      const inward = Math.sin(anomaly) < 0;
      const effect = inward ? 'toward Jupiter and stretches more' : 'away from Jupiter and relaxes';
      if (motion !== 'forward')
        return prefix + name + ' was ' + motion + '. On forward playback here it moves ' + effect + '.';
      return (
        prefix +
        name +
        (inward
          ? ' was moving closer to Jupiter and stretching more.'
          : ' was moving away from Jupiter and relaxing.')
      );
    }
    if (future) return next;
    if (pair && resonant(pair[1]) && resonant(pair[2])) return prefix + separation(pair[1], pair[2]);
    const [a, b] = gap('io', 'europa') <= gap('europa', 'ganymede') ? neighbors[0] : neighbors[1];
    if (viewpoint === 'surface') {
      const pair = gap('io', 'ganymede') < 0.03 ? separation('io', 'ganymede') : separation(a, b);
      return prefix + pair + ' Ask “Which moons are up?” to check the view from here.';
    }
    if (gap('io', 'ganymede') < 0.03)
      return (
        prefix +
        separation('io', 'ganymede') +
        ' The gold links only connect neighbors, so this pair gets no link.'
      );
    const link =
      conjunctionStrength(gap(a, b)) > 0.001
        ? ' Gold marks a close alignment of neighboring orbits.'
        : ' Neither neighboring pair was close enough for a gold link.';
    return prefix + separation(a, b) + link;
  }
}
