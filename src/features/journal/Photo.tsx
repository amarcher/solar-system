import { addAfterEffect } from '@react-three/fiber';
import { useEffect, useRef, useState } from 'react';
import { icons } from '../pilot/icons';
import { destination } from './entries';
import { credit, creditedPNG } from './photoCredit';
import { Clip, type Scene } from './Clip';
import './Photo.css';

import { draftLink, formats } from './riseDraft';
import { riseLabel } from '../pilot/flightEntry';
type Props = Scene & {
  path: string;

  resize: (size: { width: number; height: number }) => void;
  close: () => void;
};

function icon(d: string) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}

export default function Photo(props: Props) {
  if (props.draft) return <Composer {...props} title={riseLabel} />;
  const item = destination(props.path);
  if (!item || item.story) return null;
  return <Composer {...props} title={item.title} />;
}

function Composer({ path, resize, close, title, ...scene }: Props & { title: string }) {
  const pilot = scene.visit?.pilot;
  const draft = scene.draft;
  const staged = useRef(false);
  useEffect(() => {
    if (!draft || staged.current || !pilot?.startRise || scene.manual) return;
    staged.current = true;
    pilot.startRise(draft.value.seconds, true);
  }, [draft, pilot, scene.manual]);
  const ready = !!pilot && !scene.manual && (!draft || (!!pilot.rise && scene.visit?.paused === true));
  const [video, film] = useState(!!draft);
  const [clip, review] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const [selected, choose] = useState<typeof formats[number]>(formats[0]);
  const format = draft?.value.format ?? selected;
  const [info, toggle] = useState(false);
  const [error, fail] = useState(false);
  const [rendered, show] = useState<typeof formats[number]>();
  const visible = rendered === format;
  const [saving, save] = useState(false);
  const { width, height } = format;
  useEffect(() => {
    const el = dialog.current!;
    el.showModal();
    // Temporarily disabling the download button can move focus to body.
    // Keep flight shortcuts idle even when the event misses this dialog.
    const guard = (event: KeyboardEvent) => {
      if (!el.open) return;
      event.stopPropagation();
      if (event.key === 'Escape') {
        event.preventDefault();
        el.close();
      }
    };
    document.addEventListener('keydown', guard);
    return () => document.removeEventListener('keydown', guard);
  }, []);
  useEffect(() => {
    resize({ width, height });
  }, [width, height, resize]);
  useEffect(() => {
    if (scene.manual) return;
    const canvas = preview.current;
    const ctx = canvas?.getContext('2d', { alpha: false });
    if (!canvas || !ctx) return;
    const timeout = setTimeout(() => fail(true), 18000);
    // Read only inside the renderer's frame. Keep sampling slowly for late
    // terrain and texture loads. The preview doubles as the export buffer.
    let first = 0,
      last = 0;
    const detach = addAfterEffect(() => {
      if (!ready) return;
      const now = performance.now();
      if (now - last < 600) return;
      const src = document.querySelector<HTMLCanvasElement>('[data-solar-canvas] canvas');
      if (!src || src.width !== width || src.height !== height) return;
      if (!first) first = now;
      if (now - first < 550) return;
      last = now;
      try {
        ctx.drawImage(src, 0, 0);
        clearTimeout(timeout);
        show(format);
        fail(false);
      } catch {
        fail(true);
      }
    });
    return () => {
      clearTimeout(timeout);
      detach();
    };
  }, [ready, width, height, scene.manual, format]);

  function download() {
    if (!preview.current) return;
    save(true);
    try {
      preview.current.toBlob((blob) => {
        save(false);
        if (!blob) return fail(true);
        const a = document.createElement('a');
        a.href = URL.createObjectURL(creditedPNG(blob, title, path));
        a.download =
          'Space-Explorer-' + title.replace(/[^a-zA-Z0-9]+/g, '-') + '-' + width + 'x' + height + '.png';
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 30000);
      });
    } catch {
      save(false);
      fail(true);
    }
  }
  return (
    <dialog
      ref={dialog}
      className="scene-photo ph-no-capture"
      aria-label={video ? 'Compose video' : 'Compose photo'}
      onClose={close}
    >
      <header>
        <button aria-label="Return to flight" title="Return to flight" onClick={close}>
          {icon(icons.close)}
        </button>
        <strong>{title}</strong>
        {!video && 'VideoEncoder' in window && (
          <button
            aria-label="Compose video"
            title="Compose video"
            disabled={!visible || error || saving}
            onClick={() => film(true)}
          >
            {icon('M2 5h13v14H2zM15 10l7-4v12l-7-4')}
          </button>
        )}
        <button
          aria-label="Photo credits"
          aria-expanded={info}
          title="Photo credits"
          onClick={() => toggle(!info)}
        >
          {icon('M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5M12 7.5v.3')}
        </button>
      </header>
      <section>
        <canvas
          ref={preview}
          width={width}
          height={height}
          aria-label={title}
          style={{ visibility: visible ? 'visible' : 'hidden', display: clip ? 'none' : undefined }}
        />
        {clip && <video aria-label="Clip preview" src={clip} controls playsInline />}
        {(!visible || error) && (
          <span role="status">
            {error ? 'Image unavailable. Try another format or return to flight.' : 'Rendering…'}
          </span>
        )}
        {info && (
          <aside>
            {draft && 'Illustrated ice and staged ascent. '}{credit(path)} <a href={path}>Open viewpoint</a>
            {draft && <a href={draftLink(draft.value)}>Reopen this draft</a>}
            {video && (
              <a href="https://www.npmjs.com/package/mediabunny/v/1.66.8" target="_blank" rel="noreferrer">
                Mediabunny source · MPL 2.0
              </a>
            )}
          </aside>
        )}
      </section>
      <footer>
        {video ? (
          <Clip
            {...scene}
            prepared={ready && visible && !error}
            canvas={preview}
            path={path}
            title={title}
            back={() => film(false)}
            review={review}
          />
        ) : (
          <>
            <small>
              {width} × {height} · PNG
            </small>
            {formats.map((f) => (
              <button
                key={f.label}
                aria-pressed={f === format}
                onClick={() => {
                  if (f !== format) {
                    show(undefined);
                    fail(false);
                    choose(f);
                  }
                }}
              >
                {f.label}
              </button>
            ))}
            <button
              aria-label="Download PNG"
              title="Download PNG"
              disabled={!visible || error || saving}
              onClick={download}
            >
              {icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5')}
            </button>
          </>
        )}
      </footer>
    </dialog>
  );
}
