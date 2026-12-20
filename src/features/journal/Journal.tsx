import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { useHeadsetRoom } from '../../hooks/useHeadsetRoom';
import { destination, journal, validEntry, type Entry } from './entries';
import './Journal.css';

function Frame({ entry }: { entry: Entry }) {
  const item = destination(entry.path)!;
  const src = entry.frame ?? item.cover;
  return (
    <div className="logbook__frame">
      {src && <img src={src} loading="lazy" alt="" draggable={false} />}
      <div>
        <small>{item.series ?? (item.story ? 'NASA archive' : entry.frame ? 'Viewpoint' : 'Saved site · Illustration')}</small>
        <strong>{item.title}</strong>
      </div>
    </div>
  );
}

export default function Journal({ draft, close }: { draft?: Promise<Entry | null>; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [items, setItems] = useState<Entry[]>();
  const [pending, setPending] = useState<Entry>();
  const [remove, setRemove] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [status, message] = useState('');
  const headset = useHeadsetRoom();
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    const back = () => el.close();
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    let live = true;
    Promise.all([journal(), draft])
      .then(([rows, next]) => {
        if (!live) return;
        setItems(rows);
        if (next && validEntry(next)) {
          if (rows.some((row) => row.path === next.path)) message('Already saved here.');
          else setPending(next);
        } else if (draft) message('This view is unavailable. Try again after arrival.');
      })
      .catch(() => {
        if (live) message('This browser couldn’t open the journal. Check local storage access.');
      });
    return () => {
      live = false;
    };
  }, [draft]);
  async function change(action: NonNullable<Parameters<typeof journal>[0]>) {
    setBusy(true);
    try {
      setItems(await journal(action));
      if ('put' in action) setPending(undefined);
      setRemove(undefined);
      message('put' in action ? 'Saved on this device.' : 'Removed from this device.');
    } catch {
      message('Couldn’t update the journal. Check storage space and try again.');
    } finally {
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="logbook ph-no-capture ph-mask"
      aria-label="Expedition journal"
      onKeyDown={(e) => e.stopPropagation()}
      onClose={close}
      onClick={(e) => {
        if (e.target === e.currentTarget) dialog.current?.close();
      }}
    >
      <section>
        <header>
          <h2>Expedition journal</h2>
          <button aria-label="Close journal" onClick={() => dialog.current?.close()}>
            ×
          </button>
        </header>
        <p>Only in this browser. Anyone using it can see saved entries.</p>
        {pending && (
          <div className="logbook__pending">
            <Frame entry={pending} />
            <button disabled={busy} onClick={() => change({ put: pending })}>
              Save on this device
            </button>
          </div>
        )}
        <div role="status">{status || (!items ? 'Opening journal…' : '')}</div>
        {!pending && items?.length === 0 && (
          <div className="logbook__empty">
            <strong>Keep a place to come back to</strong>
            <p>Look for the bookmark in journey notes, in flight options or on a NASA archive story.</p>
          </div>
        )}
        <div className="logbook__grid">
          {items?.map((entry) => {
            const item = destination(entry.path)!;
            const date = new Date(entry.saved).toLocaleString(undefined, {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              hour: 'numeric',
              minute: '2-digit',
            });
            return (
              <article key={entry.path}>
                <a href={entry.path} aria-label={'Revisit ' + item.title + ' · ' + date}>
                  <Frame entry={entry} />
                </a>
                <footer>
                  {remove === entry.path ? (
                    <>
                      <button onClick={() => setRemove(undefined)}>Cancel</button>
                      <button disabled={busy} onClick={() => change({ remove: entry.path })}>
                        Remove
                      </button>
                    </>
                  ) : (
                    <>
                      <time>{date}</time>
                      {!item.story && !item.chapter && (
                        <a href={entry.path + '&compose=photo'} title="Compose photo" aria-label={'Compose photo of ' + item.title}>
                          <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                            strokeWidth="1.65" strokeLinejoin="round" aria-hidden="true">
                            <path d={icons.photo} />
                          </svg>
                        </a>
                      )}
                      {headset && item.room && (
                        <a href={item.room} aria-label={'Open ' + item.title + ' in headset'}>
                          <svg
                            width="21"
                            height="21"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.65"
                            aria-hidden="true"
                          >
                            <path d={icons.headset} />
                          </svg>
                        </a>
                      )}
                      <button
                        disabled={busy}
                        aria-label={'Remove ' + item.title}
                        onClick={() => setRemove(entry.path)}
                      >
                        <svg
                          width="17"
                          height="17"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          aria-hidden="true"
                        >
                          <path d="M3 6H21M9 6V3H15V6M6 6L7 21H17L18 6M10 10V17M14 10V17" />
                        </svg>
                      </button>
                    </>
                  )}
                </footer>
              </article>
            );
          })}
        </div>
      </section>
    </dialog>
  );
}
