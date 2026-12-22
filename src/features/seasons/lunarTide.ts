// Center-to-center distance as an integer percentage of the mean.
// https://science.nasa.gov/moon/by-the-numbers/
// https://oceanservice.noaa.gov/education/tutorial_tides/tides02_cause.html
export const tideLabel = 'Explore lunar tides';
export const tideCredit =
  'Artist’s model. The cyan envelope magnifies the Moon’s stretching effect on both sides of Earth. Distance is compressed. Earth spins at an illustrative rate in a Moon-facing frame. The model omits solar tides and ocean dynamics.';
export const meanDistanceKm = 384400;
export const lunarGradient = (percent: number) => (100 / percent) ** 3;
export function tideReading(percent: number) {
  const distance = ((meanDistanceKm / 100) * percent).toLocaleString('en-US');
  return distance + ' km · ' + Number(lunarGradient(percent).toPrecision(3)) + '× lunar tidal strength';
}
export const tideLesson =
  'At half the average distance, the Moon pulls four times as hard on Earth’s center. The difference in pull across Earth grows about eightfold. Local tidal heights depend on ocean depth and the shape of the coast.';
export function lunarBrief(percent: number) {
  return (
    '[Earth and Moon tides] ' +
    tideReading(percent) +
    ' compared with the mean distance of 384,400 km. ' +
    'The near side accelerates toward the Moon more than Earth’s center does. The far side accelerates less, so both sides stretch outward relative to the center. ' +
    tideLesson +
    ' ' +
    tideCredit +
    ' Offer “move the Moon closer”, “move it farther away” or “restore the Moon”.'
  );
}

// Global scene requests name the Moon or Earth. Pronouns only apply inside the experiment.
export function lunarRequest(q: string, local = false) {
  const text = q.replace(/^(?:(?:show|give)(?: me| us)?|open|explore|see|watch) (?:the )?/, '');
  if (/^(?:lunar tides|earth['’]s tides|tides on earth|(?:the )?moon['’]s tides on earth)$/.test(text))
    return 100;
  const action = /^(?:move|bring|pull|put|push|take|place|set) (?:the )?(moon|it) (.+)$/.exec(text);
  if (action && (local || action[1] === 'moon')) {
    if (
      /^(?:closer(?: to earth)?|(?:to |at )?half (?:the |its )?(?:average |normal |usual )?distance|twice as close)$/.test(
        action[2],
      )
    )
      return 50;
    if (/^(?:f[au]rther(?: away)?(?: from earth)?|50% f[au]rther away)$/.test(action[2])) return 150;
    if (/^(?:back|at (?:its |the )?(?:normal|average) distance)$/.test(action[2])) return 100;
  }
  if (
    local &&
    /^(?:reset|restore|bring back) (?:the |its )?(?:moon|average distance|normal distance|distance)$/.test(
      text,
    )
  )
    return 100;
}
