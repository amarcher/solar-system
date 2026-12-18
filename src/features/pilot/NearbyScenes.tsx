import { nearbyTitles, type Nearby } from './nearby';
import { ScenePreview } from './ScenePreview';
import { useScenePreview } from './useScenePreview';

const maps: Partial<Record<Nearby, string>> = {
  canyons: '/scenes/vid-flumina.jpg',
  huygens: '/scenes/PIA07232.jpg',
  radar: '/scenes/PIA17655.jpg',
  sunglint: '/scenes/PIA18432.jpg',
  landingMap: '/scenes/ahmakiq.webp',
};

export function NearbyScenes({ choices, open }: { choices: Nearby[]; open: (id: Nearby) => void }) {
  const preview = useScenePreview();
  return (
    <div className="pilot-passages pilot-nearby" role="group" aria-label="Nearby scenes">
      {choices.map((id) => (
        <button
          key={id}
          type="button"
          aria-label={nearbyTitles[id]}
          {...preview.events(id, true)}
          onClick={() => open(id)}
        >
          {maps[id] ? (
            <img alt="" src={maps[id]} />
          ) : (
            <ScenePreview id={id} playing={preview.playing} />
          )}
        </button>
      ))}
    </div>
  );
}
