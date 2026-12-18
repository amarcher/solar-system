import type { ResonantMoon } from './resonance';

export const lineupMoons = ['io', 'europa', 'ganymede'] as const;
export function tideLayout(width: number, height: number, id: ResonantMoon) {
  const vertical = height > width;
  const along = vertical ? height : width;
  const across = vertical ? width : height;
  const spacing = Math.min(along * 0.312, across * 0.86);
  const offset = spacing * (lineupMoons.indexOf(id) - 1);
  return {
    x: width / 2 + (vertical ? 0 : offset),
    y: height / 2 + (vertical ? offset : 0),
    radius: spacing * 0.358,
  };
}
