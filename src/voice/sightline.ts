import type { Companion } from '../features/pilot/galileanSky';

type World = Companion | 'jupiter';
type Reference = { scope: object; id: World; at: number };

// One instance per conversation or local command session. Advance before
// routing each utterance, even when another tool handles it. Hold no text.
export function skyTurns() {
  let last: Reference | undefined;
  return () => {
    const previous = last;
    last = undefined;
    return {
      focused: false,
      remember(scope: object, id: World) {
        last = { scope, id, at: performance.now() };
      },
      recall(scope: object) {
        if (previous?.scope === scope && performance.now() - previous.at < 30000) return previous.id;
      },
    };
  };
}

export type Sightline = ReturnType<ReturnType<typeof skyTurns>>;
