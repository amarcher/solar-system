import { useState } from 'react';
import { auroraBrief } from '../../data/ganymedeAurora';

export const goldGuide =
  'The gold trace follows a model without a conducting ocean. Watch it move farther than the blue aurora. Both respond to the same changing field. Both swings are magnified threefold here.';
export const studyHint =
  'Offer “show me Ganymede’s auroras” to focus the moon, then “what if there were no ocean?” to compare the swing.';

export function auroraRequest(message: string, focused: boolean) {
  const q = message
    .toLowerCase()
    .replaceAll('’', "'")
    .trim()
    .replace(/^(?:stella,? )?(?:please )?(?:(?:can|could|would) (?:you|we) )?/, '')
    .replace(/[.!?]+$/, '');
  if (
    /^(?:see|show|watch|visit|look at|take me to|fly to)(?: me| us)? (?:the )?(?:ganymede's (?:polar )?(?:auroras?|lights)|(?:polar )?(?:auroras?|lights) (?:on|of|around) ganymede)$/.test(
      q,
    )
  )
    return 'open';
  if (!focused) return;
  if (
    /^(?:what if (?:there (?:was|were) no ocean|ganymede (?:had no|didn't have an) ocean)|(?:see|show|compare)(?: me| us)? (?:the )?(?:no[- ]ocean model|gold trace|auroras? without (?:the|an) ocean|ganymede without (?:its|an) ocean))$/.test(
      q,
    )
  )
    return 'compare';
  if (
    /^(?:(?:hide|remove|turn off) (?:the )?(?:gold trace|no[- ]ocean model|aurora comparison)|(?:bring back|restore) (?:the )?ocean)$/.test(
      q,
    )
  )
    return 'restore';
  if (
    /^(?:why (?:do (?:they|the (?:auroras|ribbons|lights))|does (?:it|the aurora)) (?:rock|sway|move)|what (?:are (?:the|those) (?:ribbons|lights)|is (?:the|that) gold (?:trace|line))|how (?:do we|did hubble) know (?:there is|there's) an ocean)$/.test(
      q,
    )
  )
    return 'explain';
}

export function useAuroraStudy(focused: boolean, initiallyCompare = false) {
  const [compare, setCompare] = useState(focused && initiallyCompare);
  if (compare && !focused) setCompare(false);
  return {
    focused,
    compare,
    label: compare ? 'Hide gold trace' : 'Compare without an ocean',
    toggle: () => setCompare(!compare),
    answer(message: string) {
      if (!focused) return;
      const request = auroraRequest(message, true);
      if (!request) return;
      if (request === 'restore' || request === 'open') {
        setCompare(false);
        return 'Showing the blue auroras alone. ' + auroraBrief;
      }
      if (request === 'compare') setCompare(true);
      return (request === 'compare' || compare ? goldGuide + ' ' : '') + auroraBrief;
    },
  };
}
