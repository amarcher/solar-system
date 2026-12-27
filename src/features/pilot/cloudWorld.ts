// Visual profiles for close flight. The cloud relief, wind rates and
// scattering colors are illustrations rather than atmospheric measurements.
export const weather = {
  jupiter: {
    sky: [0.42, 0.31, 0.27],
    dusk: [1, 0.39, 0.115],
    deep: [0.21, 0.064, 0.024],
    high: [1, 0.85, 0.63],
    bands: 1.55,
    scale: 76,
    warp: 1.6,
    shear: 1,
    haze: 3.6,
    speed: 0.021,
    brief: 'Illustrated plumes rise above ochre cloud banks. Their heights, colors and motion are artistic choices.',
  },
  saturn: {
    sky: [0.46, 0.345, 0.18],
    dusk: [1, 0.53, 0.18],
    deep: [0.33, 0.164, 0.044],
    high: [1, 0.91, 0.69],
    bands: 2.95,
    scale: 68,
    warp: 0.96,
    shear: 1.45,
    haze: 5.1,
    speed: 0.019,
    brief:
      'Broad golden bands. Look around for the rings. Their visible arc depends on the site and heading. When the rings lie between the clouds and the Sun, the dense B ring casts a dark band and sunlight through the Cassini Division can leave a bright stripe. The opacity is illustrative.',
  },
  uranus: {
    sky: [0.15, 0.39, 0.425],
    dusk: [0.3, 0.82, 0.83],
    deep: [0.048, 0.19, 0.23],
    high: [0.59, 0.89, 0.89],
    bands: 2.1,
    scale: 64,
    warp: 0.58,
    shear: -0.48,
    haze: 3.25,
    speed: 0.016,
    brief: 'A pale blue-green haze softens the cloud bands. The planet rotates on its side.',
  },
  neptune: {
    sky: [0.065, 0.176, 0.38],
    dusk: [0.28, 0.57, 1],
    deep: [0.019, 0.053, 0.195],
    high: [0.8, 0.94, 1],
    bands: 3.1,
    scale: 59,
    warp: 2.3,
    shear: 2.4,
    haze: 4.2,
    speed: 0.024,
    brief: 'Voyager 2 saw high clouds casting shadows on a deeper cloud band. Look up for drifting streaks and down for shadows when sunlit. This scene exaggerates height, color and motion.',
  },
};
export type CloudWorld = keyof typeof weather;
export function cloudWorld(id?: string): id is CloudWorld {
  return !!id && Object.hasOwn(weather, id);
}

export function cloudShadowAnswer(world: string, question: string) {
  if (world !== 'saturn' || !/^(?:what|why|where|how|can|do|does|are|is|tell me|explain)\b/i.test(question.trim())) return;
  if (/\b(?:ring shadows?|shadows? (?:on|across) the clouds|(?:those|these|the) shadows|bright (?:stripe|band|lane)|dark bands?)\b/i.test(question))
    return 'The B ring blocks much of the sunlight. More light passes through the Cassini Division, so a dark gap in the rings can paint a bright stripe on Saturn. Cassini photographed this effect. The cloud colors and shadow strength here are illustrative.';
}
