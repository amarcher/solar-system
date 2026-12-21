export { redSpot } from './stormScale';

export type JupiterPhotoView = 'full' | 'voyager' | 'pillan' | 'spot' | 'detail' | 'earth';

export function jupiterPhotoRequest(message: string, open: boolean) {
  const text = message
    .toLowerCase()
    .replace(/’/g, "'")
    .replace(/[.,!?]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:could|can|would) (?:you|we|i) /, '')
    .replace(/^please /, '')
    .replace(/ please$/, '');
  if (/^(?:compare (?:the )?(?:great )?red spot (?:with|to) earth|compare earth (?:with|to) (?:the )?(?:great )?red spot|(?:put|place|show(?: me| us)?) earth (?:beside|next to|alongside) (?:jupiter's |the )?(?:great )?red spot)$/.test(text))
    return 'earth';
  if (/^(?:put|slide|move|place) earth (?:over|on|on top of) (?:the |jupiter's )?(?:great )?red spot$/.test(text) ||
    (open && /^(?:put|slide|move) (?:earth|it) (?:over|on|on top of) (?:the storm|it)$/.test(text))) return 'overlap';
  if (open && /^(?:compare (?:with|to) earth|(?:move|put|slide) earth (?:back|beside (?:it|the storm))|show (?:me )?earth (?:for scale|to scale))$/.test(text)) return 'earth';
  if (open && /^(?:remove|hide) earth$/.test(text)) return 'spot';
  if (
    /^(?:show(?: me| us)?|see|open|view) (?:the )?(?:original |real )?(?:hubble(?:'s)? (?:cloud )?(?:image|photo|map|observation|mosaic)(?: of jupiter)?|jupiter(?:'s)? (?:hubble |cloud )(?:image|photo|map|mosaic)|hubble(?:'s)? (?:original )?(?:jupiter|jupiter cloud) (?:photo|map|image|mosaic))$/.test(
      text,
    )
  )
    return 'full';
  if (
    /^(?:show(?: me| us)?|see|find|locate|zoom (?:in )?(?:on|to)) (?:the )?great red spot (?:in|on) (?:the )?hubble(?:'s)? (?:image|photo|map|mosaic)$/.test(
      text,
    )
  )
    return 'spot';
  if (!open) return;
  if (/^(?:where is|where's|show(?: me| us)?|see|find|locate|zoom (?:in )?(?:on|to)) (?:the )?(?:great )?red spot$/.test(text))
    return 'spot';
  if (
    /^(?:(?:show(?: me| us)?|see) (?:the )?(?:full|whole|entire) (?:map|photo|image|mosaic)|zoom out|reset)$/.test(
      text,
    )
  )
    return 'full';
  if (
    /^(?:close (?:the )?(?:map|photo|image|mosaic)|(?:go |take me )?back(?: to (?:europa|my spot|the flight|the ice))?|return to (?:europa|my spot|the flight|the ice))$/.test(
      text,
    )
  )
    return 'close';
}

export function photoBrief(view: JupiterPhotoView, status: 'loading' | 'ready' | 'failed', clockContinues = false) {
  if (view === 'earth') {
    if (status === 'failed') return 'The Earth comparison failed to load. Offer the whole Jupiter map.';
    if (status === 'loading') return 'Loading the Earth comparison. Wait for both images.';
    return '[Jupiter · Earth for scale] Drag or tap to slide Apollo 17’s 1972 Earth over the Great Red Spot in Hubble’s June 2019 map. The storm was slightly wider than Earth. Compare widths, not whether a sphere could fit inside the oval. This is a composite at approximate local scale, using Earth’s diameter of about 12,742 km. It does not show Earth at Jupiter or measure the storm today. Offer “slide Earth over the storm”, “move Earth back”, “show the whole map” or “go back”.';
  }
  if (status === 'failed') return 'The Hubble Jupiter map failed to load. Offer to go back.';
  if (status === 'loading') return 'Loading the Hubble Jupiter map. Wait for confirmation.';
  return (
    '[Jupiter · Hubble] Original June 2019 global mosaic. Black polar gaps are missing coverage. No simulated shadows, polar fill or illustrated filaments here. ' +
    (view === 'spot'
      ? 'Centered on the Great Red Spot.'
      : view === 'full'
        ? 'The Great Red Spot is the orange oval below the equator on the left.'
        : 'The visitor is inspecting a crop.') +
    ' Offer “compare with Earth”, “show me the Great Red Spot”, “show the whole map” or “go back”. ' +
    (clockContinues ? 'The model sky can advance while viewing this flat image.' : 'The illustration is paused underneath.')
  );
}
