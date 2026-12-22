export const formats = [
  { label: '16:9', width: 1920, height: 1080, name: 'wide' },
  { label: '1:1', width: 1440, height: 1440, name: 'square' },
  { label: '4:5', width: 1080, height: 1350, name: 'portrait' },
  { label: '9:16', width: 1080, height: 1920, name: 'vertical' },
] as const;
export type RiseDraft = { format: (typeof formats)[number]; seconds: number; music: boolean };
export type DraftControls = { value: RiseDraft; change: (value: RiseDraft | undefined) => void };

export function draftLink({ format, seconds, music }: RiseDraft) {
  return '/?scene=resonance&compose=rise-' + format.name + '-' + seconds + (music ? '-music' : '');
}
export function readDraft(search: string) {
  const params = new URLSearchParams(search);
  if (params.get('scene') !== 'resonance' || params.size !== 2) return;
  const match = /^rise-(wide|square|portrait|vertical)-(6|15|30)(-music)?$/.exec(params.get('compose') ?? '');
  const format = formats.find((f) => f.name === match?.[1]);
  if (format && match) return { format, seconds: Number(match[2]), music: !!match[3] };
}

export function draftRequest(text: string, current?: RiseDraft): RiseDraft | string | undefined {
  const q = text
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[.,!?]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^(?:hey )?stella /, '')
    .replace(/^(?:can|could|would) (?:you|we) /, '')
    .replace(/^please /, '');
  if (!current) {
    if (
      !/^(?:make|create|compose|prepare|set up|film|record|export|render)\b/.test(q) ||
      !/\beuropa\b/.test(q) ||
      !/(?:\b(?:ascent|rise|rising|lift off|launch|pull back)\b|\bfrom europa(?:'s surface)? to\b)/.test(q) ||
      !/\b(?:video|clip|reel|movie|mp4|journey|short)\b/.test(q)
    )
      return;
  }
  if (/\b(?:don't|do not|never|cancel)\b/.test(q)) return;
  if (/\b(?:titan|saturn|earth|mars|sun|neptune|uranus|venus|mercury|pluto|callisto)\b/.test(q))
    return 'This shot only rises from Europa to Jupiter and its three resonant moons. No changes made.';
  if (
    current &&
    !/^(?:make|set|switch|change|turn|use|add|remove|include|enable|without|with|no|mute|silent|music|vertical|horizontal|square|portrait|landscape|wide|six|fifteen|thirty|\d+)\b/.test(
      q,
    )
  )
    return;
  const duration = /\b(\d+|six|fifteen|thirty)[ -]?(?:s|secs?|seconds?)\b/.exec(q)?.[1];
  const seconds = duration
    ? ({ six: 6, fifteen: 15, thirty: 30 }[duration] ?? Number(duration))
    : (current?.seconds ?? 30);
  if (
    ![6, 15, 30].includes(seconds) ||
    (!duration && /\b(?:secs?|seconds?)\b/.test(q)) ||
    /\d[.,]\d/.test(text) ||
    /\b(?:minutes?|hours?|4k|60 fps|narration|voiceover)\b/.test(q)
  )
    return 'The camera can prepare a 6, 15 or 30 second Europa ascent at 30 fps, silent or with illustrated tidal music. Ask which version. No changes made.';
  const format = /\b(?:vertical|9:16|nine (?:by|to) sixteen)\b/.test(q)
    ? formats[3]
    : /\b(?:square|1:1)\b/.test(q)
      ? formats[1]
      : /\b(?:portrait|4:5)\b/.test(q)
        ? formats[2]
        : /\b(?:wide|horizontal|landscape|16:9)\b/.test(q)
          ? formats[0]
          : /\b(?:reel|short)\b/.test(q)
            ? formats[3]
            : undefined;
  const music = /\b(?:silent|(?:without|remove|no) (?:the )?(?:tidal |tide )?music|mute|music off)\b/.test(q)
    ? false
    : /\b(?:music on|(?:with|add|include|enable|turn on) (?:the )?(?:tidal |tide )?music)\b/.test(q)
      ? true
      : undefined;
  if (current && !format && !duration && music === undefined) return;
  return {
    seconds,
    format: format ?? current?.format ?? formats[0],
    music: music ?? current?.music ?? false,
  };
}

export function draftBrief(draft: RiseDraft) {
  return (
    'Europa ascent video draft, ' +
    draft.seconds +
    ' seconds, ' +
    draft.format.label +
    '. Jupiter stays in frame as the three resonant moons appear. ' +
    (draft.music
      ? 'Illustrated tidal music requested. Check the speaker is enabled for AAC support.'
      : 'Silent.') +
    ' The visitor can adjust framing and duration and must press Render MP4. Never claim a recording, download or publication.'
  );
}
