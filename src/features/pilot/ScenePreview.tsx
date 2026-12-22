import {coverPath} from './sceneClips';
import { flightEntry } from './flightEntry';
import './ScenePreview.css';

export function ScenePreview({ id, playing }: { id: string; playing?: string }) {
  return (
    <>
      <img
        src={'/scenes/' + coverPath(id)}
        alt=""
        width="720"
        height="450"
        data-flight-entry={flightEntry(id)}
        data-titan-entry={id === 'kraken' || id === 'titan' ? id : undefined}
      />
      {playing === id && (
        <video
          src={'/scenes/' + id + '.mp4'}
          className="scene-preview"
          muted
          playsInline
          autoPlay
          disablePictureInPicture
          aria-hidden="true"
          onPlaying={(e) => {
            e.currentTarget.dataset.ready = 'true';
            delete e.currentTarget.dataset.ended;
          }}
          onEnded={(e) => {
            e.currentTarget.dataset.ended = 'true';
          }}
        />
      )}
    </>
  );
}
