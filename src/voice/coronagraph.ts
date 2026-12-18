// Original silent 1080², 30 fps NASA release, 240 frames.
// https://assets.science.nasa.gov/content/dam/science/missions/rst/science/first-images/beta-carinae/Coronagraph%20CLIP.mp4
export const betaReport = {
  published: '2026-12-07',
  link: 'https://science.nasa.gov/missions/roman-space-telescope/nasas-roman-successfully-masks-glare-of-nearby-star-beta-carinae/',
  title: 'Roman dims the glare of Beta Carinae',
  excerpt: 'Roman’s coronagraph blocked more than 99.9999% of the starlight in this test. The star kept shining. The team chose a bright star with no known planets to test how well the instrument could hide its glare.',
};

export type CoronagraphAction = 'play' | 'pause' | 'first' | 'last' | 'replay';
export type ClipStatus = 'loading' | 'playing' | 'paused' | 'first' | 'last' | 'failed';
export function coronagraphRequest(message: string, atReport: boolean, open: boolean) {
  const text = message.trim().toLowerCase().replace(/’/g,"'").replace(/[.!?]+$/, '')
    .replace(/^(?:hey )?stella,? /, '').replace(/^(?:can|could|would) (?:you|we) /, '').replace(/^please /,'');
  if (/^(?:play|watch|show(?: me| us)?|open|see) (?:the )?(?:roman's? |roman )?(?:beta carinae|coronagraph) (?:clip|video|demonstration|sequence|test)$/.test(text))
    return 'open';
  if (!atReport) return;
  if (!open && /^(?:play|watch|show(?: me| us)?|open|see) (?:the |that )?(?:clip|video|demonstration|sequence|test|it)$/.test(text)) return 'open';
  if (!open) return;
  if (/^(?:play|resume|continue)(?: the (?:video|sequence|clip))?$/.test(text)) return 'play';
  if (/^(?:replay|play it again|start over)$/.test(text)) return 'replay';
  if (/^(?:pause|stop|freeze)(?: here| there| the video)?$/.test(text)) return 'pause';
  const frame = text.replace(/^(?:show(?: me| us)?|go to|see) (?:the )?/,'');
  if (/^(?:first frame|start|before)$/.test(frame)) return 'first';
  if (/^(?:last frame|final frame|end|after)$/.test(frame)) return 'last';
  if (/^(?:close (?:the )?(?:video|clip)|(?:go )?back(?: to the story)?)$/.test(text)) return 'back';
}

export function clipBrief(status: ClipStatus, fromReport = true) {
  const back = fromReport ? 'back to the story' : 'back to the model';
  if (status === 'loading') return 'Loading the NASA Beta Carinae sequence. Wait for confirmation.';
  if (status === 'failed') return 'The Beta Carinae clip is unavailable. Offer the NASA source or ' + back + '.';
  return 'NASA · Roman coronagraph demonstration released December 7, 2026. ' +
    (status === 'first' || status === 'last' ? 'Holding the ' + status + ' frame.' : 'Sequence ' + status + '.') +
    ' ' + betaReport.excerpt + ' No planet discovery is shown. The timeline is playback time. Offer “show me the first frame”, “show me the last frame”, “replay” or “' + back + '”.';
}
