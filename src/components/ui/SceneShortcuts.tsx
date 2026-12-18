import { useContext } from 'react';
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
            <img src={'/scenes/' + id + '.webp'} alt="" draggable={false} />
          </button>
        ))}
      </div>
      {choices.find((c) => c.id === hint.selected)?.title ?? hint.label}
    </div>
  );
}
