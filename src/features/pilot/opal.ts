// Pixel centre in the unmodified 3600 by 1800 OPAL plate.
export const redSpot = { x: 725 / 3600, y: 1128 / 1800 };

export type JupiterPhotoView = 'full' | 'spot' | 'detail';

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
  if (status === 'failed') return 'The Hubble Jupiter map failed to load. Offer to go back.';
  if (status === 'loading') return 'Loading the Hubble Jupiter map. Wait for confirmation.';
  return (
    '[Jupiter · Hubble] Original June 2019 global mosaic. Black polar gaps are missing coverage. No simulated shadows, polar fill or illustrated filaments here. ' +
    (view === 'spot'
      ? 'Centered on the Great Red Spot.'
      : view === 'full'
        ? 'The Great Red Spot is the orange oval below the equator on the left.'
        : 'The visitor is inspecting a crop.') +
    ' Offer “show me the Great Red Spot”, “show the whole map” or “go back”. ' +
    (clockContinues ? 'The model sky can advance while viewing this flat image.' : 'The illustration is paused underneath.')
  );
}
