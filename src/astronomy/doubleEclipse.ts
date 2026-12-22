import { comparePull, nextMeeting } from './jovianMeetings';
import { shadowPassages } from './jovianLight';

// This is a particular geometric event, never a prediction of the next
// eclipse. Leave both ends in sunlight and keep the same 15 min/s clock.
export const shadowStart = Date.parse('2027-07-14T18:30Z');
export const shadowEnd = Date.parse('2027-07-15T00:30Z');
export const shadowRate = 900;
export const shadowDuration = (shadowEnd - shadowStart) / (shadowRate * 1000);
export const shadowCursor = (time: number) => (time - shadowStart) / (shadowEnd - shadowStart);
export const shadowTime = (fraction: number) =>
  Math.round(shadowStart + Math.max(0, Math.min(1, fraction)) * (shadowEnd - shadowStart));

function sequence() {
  const alignment = nextMeeting('inner', shadowStart);
  const comparison = alignment && comparePull('inner', alignment);
  if (!comparison || comparison.opposition > shadowStart || alignment < shadowEnd)
    throw Error('Missing double eclipse');
  const passages = shadowPassages(comparison).filter((p) => p.start >= shadowStart && p.end <= shadowEnd);
  const europa = passages.find((p) => p.id === 'europa'),
    io = passages.find((p) => p.id === 'io');
  if (!europa || !io || io.start >= europa.end) throw Error('Missing overlap');
  return { comparison, lanes: [io, europa], both: Math.round((io.start + europa.end) / 2) };
}
let cached: ReturnType<typeof sequence> | undefined;
export function doubleEclipse() {
  return (cached ??= sequence());
}

export type ShadowLaunch = { instant?: number };
export function readDouble(search: string): ShadowLaunch | undefined {
  const params = new URLSearchParams(search);
  if (
    params.get('shadowPair') !== 'io-europa' ||
    params.getAll('shadowPair').length !== 1 ||
    params.has('meeting')
  )
    return;
  if (!params.has('instant')) return {};
  const raw = params.get('instant')!;
  if (params.getAll('instant').length !== 1 || !/^\d{13}$/.test(raw)) return;
  const instant = Number(raw);
  if (instant >= shadowStart && instant <= shadowEnd) return { instant };
}
export function doubleLink(time?: number) {
  return (
    '/planets/jupiter?shadowPair=io-europa' +
    (time === undefined ? '' : '&instant=' + shadowTime(shadowCursor(time)))
  );
}
export function doubleRequest(message: string) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replaceAll('’', "'");
  return /^(?:(?:please )?(?:play|replay|watch|open|show(?: me| us)?)|(?:can|could) (?:we (?:watch|see)|you (?:play|show (?:me|us)))) (?:a |the )?(?:jupiter's )?(?:double eclipse(?: (?:at|on) jupiter)?|io and europa in jupiter's shadow(?: together)?|two moons in jupiter's shadow(?: together)?)$/.test(
    text,
  );
}
export const shadowIntro =
  'Opening the July 14, 2027 double eclipse at Jupiter. This is a dated simulation. Europa enters first, then Io. Blue shows the projected shadow. Offer “pause when both are in shadow”.';
// Keep Stella up to date at shadow contacts without sending a message on every frame.
export function shadowStage(time: number) {
  const [io, europa] = doubleEclipse().lanes;
  if (time < europa.start) return 'Both moons are sunlit before the eclipses.';
  if (time < io.start) return 'Europa in Jupiter’s shadow. Io is still sunlit.';
  if (time <= europa.end) return 'Io and Europa in Jupiter’s shadow together.';
  if (time <= io.end) return 'Io in Jupiter’s shadow. Europa has emerged.';
  return 'Both moons have emerged.';
}
export function doubleBrief(time: number, paused: boolean) {
  return (
    'July 14–15, 2027 double eclipse at Jupiter, ' +
    (paused ? 'paused at ' + new Date(time).toISOString() : 'playing at 15 simulated minutes per second') +
    '. ' +
    shadowStage(time) +
    ' ' +
    'Europa (cyan) enters first, then Io (gold). Jupiter blocks the Sun for each moon separately. Neither moon eclipses the other. Europa emerges first. Bars indicate the estimated time each moon center spends in shadow. The display enlarges the moons and leaves faint fill light. Offer “pause when both are in shadow” or “replay the double eclipse”.'
  );
}
export function doubleCommand(
  message: string,
  time: number,
  paused: boolean,
  seek: (n: number) => void,
  play: (restart: boolean) => void,
) {
  const text = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replaceAll('’', "'");
  if (
    /^(?:pause|stop|freeze|show me|go to)(?: (?:at|on|when))? (?:the overlap|both(?: moons)?(?: are)? in (?:jupiter's )?shadow)$/.test(
      text,
    )
  ) {
    const { both } = doubleEclipse();
    seek(shadowCursor(both));
    return doubleBrief(both, true);
  }
  if (/^(?:pause|freeze|stop)(?: (?:it|the eclipse|the replay))?$/.test(text)) {
    seek(shadowCursor(time));
    return doubleBrief(time, true);
  }
  if (doubleRequest(text) || /^(?:replay|start over|play it again|replay the eclipse)$/.test(text)) {
    play(true);
    return doubleBrief(shadowStart, false);
  }
  if (/^(?:play|resume|continue)(?: (?:it|the eclipse|the replay))?$/.test(text)) {
    play(false);
    return doubleBrief(time >= shadowEnd ? shadowStart : time, false);
  }
  if (
    /^(?:which moons? (?:is|are) in (?:jupiter's )?shadow|what am i seeing|why (?:are they|is it) dark|what is happening|why a double eclipse)$/.test(
      text,
    )
  )
    return doubleBrief(time, paused);
}
