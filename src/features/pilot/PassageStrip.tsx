import { passageName, passageStops, type Passage } from './flightControls';
import { ScenePreview } from './ScenePreview';
import { useScenePreview } from './useScenePreview';

export function PassageStrip({ visit }: { visit: (id: Passage) => void }) {
  const preview = useScenePreview();
  return (
    <div className="pilot-passages" role="group" aria-label="Kraken Mare passages">
      {passageStops.map((stop) => {
        const id = 'kraken-' + stop;
        return (
          <button
            key={stop}
            type="button"
            aria-label={passageName(stop)}
            {...preview.events(id, true)}
            onClick={() => visit(stop)}
          >
            <ScenePreview id={id} playing={preview.playing} />
          </button>
        );
      })}
    </div>
  );
}
