// Only answer in a relevant Earth view. A highlight can be out of sight,
// obscured by clouds, over land or absent with the coast data unavailable.
export function sunglintAnswer(message: string) {
  const q = message
    .trim()
    .toLowerCase()
    .replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '');
  if (
    /^(?:what (?:is|causes) (?:that |the )?(?:bright spot|reflection|glint|sun ?glint)(?: (?:on|in) (?:the )?(?:water|sea|ocean|earth))?|why (?:is (?:the )?(?:water|ocean|sea) (?:so )?(?:bright|shiny|glowing)|does (?:the )?(?:water|ocean|sea) (?:glow|shine|glitter))|explain (?:the )?sun ?glint)$/.test(
      q,
    )
  )
    return 'Sunlight can bounce off water toward your eyes like a mirror. Waves tilt the surface in many directions, spreading the reflection into a bright patch called sunglint. It moves with your viewpoint and the Sun. Clouds can hide it. The water texture and weather here are illustrative.';
  if (
    /^(?:are (?:those|these|the) (?:cloud )?shadows real|what (?:are|causes) (?:those|the) (?:cloud )?shadows)$/.test(
      q,
    )
  )
    return 'Clouds block sunlight. When the Sun is low, the shadows stretch farther away from the clouds. This globe uses a simulated cloud height and an illustrative weather map.';
}
