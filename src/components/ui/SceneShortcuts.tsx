import { ScenePreview } from '../../features/pilot/ScenePreview';
import { canPreviewScene } from '../../features/pilot/sceneClips';
import { useContext, useEffect, useState } from 'react';
import { ShortcutHint } from './useDockHint';

// Pointer shortcut to the same actions as the adjacent keyboard-accessible gallery.
export function SceneShortcuts<T extends string>({
  choices,
  launch,
}: {
  choices: readonly { id: T; title: string }[];
  launch: (id: T) => void;
}) {
  const hint = useContext(ShortcutHint);
  const selected = hint?.selected;
  const [playing, play] = useState<string>();
  useEffect(() => {
    if (!selected || !canPreviewScene(selected)) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const timeout = window.setTimeout(() => play(selected), 350);
    const cancel = () => {
      window.clearTimeout(timeout);
      play(undefined);
    };
    motion.addEventListener('change', cancel);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      motion.removeEventListener('change', cancel);
      document.removeEventListener('visibilitychange', cancel);
      cancel();
    };
  }, [selected]);
  if (!hint) return null;
  return (
    <div className="overview__hint overview__shortcuts">
      <div className="overview__samples">
        {choices.map(({ id, title }) => (
          <button
            key={id}
            type="button"
            tabIndex={-1}
            data-shortcut={id}
            data-selected={hint.selected === id || undefined}
            aria-label={title}
            onClick={() => launch(id)}
          >
            <ScenePreview id={id} playing={playing === selected ? playing : undefined} />
          </button>
        ))}
      </div>
      {choices.find((c) => c.id === hint.selected)?.title ?? hint.label}
    </div>
  );
}
