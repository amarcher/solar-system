import { useEffect, useRef } from 'react';
import { capacity, type Album } from '../../hooks/useSkyMoments';
import { compassPoint } from '../../astronomy/skyFinder';
import './SkyAlbum.css';

export function SkyAlbum({ album, close }: { album: Album; close: () => void }) {
  const reel = useRef<HTMLDivElement>(null);
  const newest = album.entries[0]?.id;
  useEffect(() => {
    if (reel.current) reel.current.scrollLeft = 0;
  }, [newest]);
  return (
    <section className="sky-album" aria-label="Saved skies">
      <div className="sky-album__strip" ref={reel}>
        <button
          className="sky-album__save"
          type="button"
          title="Save this sky"
          aria-label="Save this sky"
          onClick={() => album.save()}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M5 21V5q0-2 2-2h10q2 0 2 2v16l-7-5zM9 9h6m-3-3v6" />
          </svg>
          {!newest && 'Save this sky'}
        </button>
        {album.entries.map(({ frame, id, preview }, index) => {
          const time = new Date(frame.time).toISOString();
          const bearing = compassPoint((-frame.azimuth * 180) / Math.PI);
          const name = frame.meteor?.name ?? (frame.selected ? frame.selected[0].toUpperCase() + frame.selected.slice(1) : bearing);
          const label =
            name + ' · ' + time.slice(0, 19).replace('T', ' ') + ' UTC · ' + Math.round(frame.zoom) + '×';
          return (
            <div className="sky-album__item" key={id}>
              <button
                className="sky-album__restore"
                type="button"
                title={label}
                aria-label={'Restore sky ' + (index + 1) + ' · ' + label}
                onClick={() => {
                  close();
                  album.recall(frame);
                }}
              >
                {preview && <img src={preview} alt="" />}
                <span>
                  {name}{' '}
                  <time dateTime={time}>
                    {time.slice(5, 10)} · {time.slice(11, 16)}
                  </time>
                </span>
              </button>
              <button
                type="button"
                className="sky-album__remove"
                aria-label={'Remove sky ' + (index + 1)}
                title="Remove sky"
                onClick={() => album.remove(id)}
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
      <small role="status">
        {newest ? album.entries.length + ' / ' + capacity + ' · UTC · ' : ''}This tab until reload
      </small>
    </section>
  );
}
