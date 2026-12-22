import { fitImage, imageFrame, gesture, manipulate, type ImageView } from './odysseyFrame';
import { useState, useLayoutEffect, useEffectEvent, useRef, type PointerEvent } from 'react';
import { icons } from '../pilot/icons';
import './Odyssey.css';

export function ImagePlate<K extends string>({
  image,
  focus,
  backLabel,
  fromMars,
  change,
  report,
  failed,
  rover,
  replay,
  back,
  talk,
  hangUp,
}: {
  image: { src: string; title: string; alt: string; label: string; source: string; credit: string; notes: string;
    aspect: number; photograph?: boolean; subjectWidth?: number; spots: Record<K, { x: number; y: number; name: string }> };
  focus: ImageView<K>;
  backLabel?: string;
  fromMars?: boolean;
  change: (focus: ImageView<K>) => void;
  report: (failed: boolean) => void;
  failed?: boolean;
  replay?: () => void;
  rover?: () => void;
  back: () => void;
  talk?: () => void;
  hangUp?: () => void;
}) {
  const order = Object.keys(image.spots) as K[];
  const [notes, setNotes] = useState(false);
  const plate = useRef<HTMLDivElement>(null);
  const [bounds, resize] = useState({ width: 1, height: 1 });
  const size = { ...bounds, aspect: image.aspect, subjectWidth: image.subjectWidth };
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const moved = useRef(false);
  // Keep drag updates local. Publish the crop to Stella and the navigation
  // stack when the final pointer leaves.
  const [draft, setDraft] = useState<ReturnType<typeof imageFrame>>();
  const pose = draft ?? imageFrame(focus, size, image.spots);
  const marker = useRef<K | undefined>(undefined);
  const fit = fitImage(size);
  const enlarged = pose.zoom > 1;
  const spot = !draft && typeof focus === 'string' && focus !== 'full' ? image.spots[focus as K] : undefined;
  const step = (delta: number) => {
    const i = typeof focus === 'string' && focus !== 'full' ? order.indexOf(focus as K) : delta > 0 ? -1 : 0;
    change(order[(i + delta + order.length) % order.length]);
  };
  const point = (event: { clientX: number; clientY: number }) => {
    const box = plate.current!.getBoundingClientRect();
    return { x: event.clientX - box.left - box.width / 2, y: event.clientY - box.top - box.height / 2 };
  };
  const start = useRef({ pose, at: { x: 0, y: 0, span: 1 } });
  const rebase = () => {
    start.current = { pose, at: gesture([...pointers.current.values()]) };
  };
  const end = (event: PointerEvent) => {
    if (!pointers.current.delete(event.pointerId)) return;
    if (pointers.current.size) rebase();
    else if (draft) {
      change(draft.zoom === 1 ? 'full' : draft);
      setDraft(undefined);
    }
  };
  const zoom = (factor: number, at = { x: 0, y: 0 }) => {
    const next = manipulate(pose, size, at, at, factor);
    change(next.zoom === 1 ? 'full' : next);
  };
  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    if (failed || pointers.current.size) return;
    const pixels = event.deltaY * (event.deltaMode === 0 ? 1 : 16);
    zoom(Math.exp(-pixels * (event.ctrlKey ? 0.012 : 0.002)), point(event));
  });
  useLayoutEffect(() => {
    const el = plate.current!;
    const measure = () => resize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    el.focus({ preventScroll: true });
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    const scroll = (event: WheelEvent) => wheel(event);
    el.addEventListener('wheel', scroll, { passive: false });
    return () => {
      observer.disconnect();
      el.removeEventListener('wheel', scroll);
    };
  }, []);
  const button = (icon: keyof typeof icons, label: string, action: () => void) => (
    <button type="button" onClick={action} title={label} aria-label={label}>
      <svg
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden
      >
        <path d={icons[icon]} />
      </svg>
    </button>
  );
  return (
    <section
      className="odyssey"
      aria-label={image.title}
      onKeyDown={(e) => {
        if (e.key === 'ArrowLeft') step(-1);
        if (e.key === 'ArrowRight') step(1);
        if (e.key === '+' || e.key === '=') zoom(1.5);
        if (e.key === '-') zoom(1 / 1.5);
        if (e.key === 'Home') change('full');
      }}
    >
      <div
        className="odyssey__plate"
        ref={plate}
        data-direct={!!draft || (typeof focus === 'object' && !focus.animate)}
        tabIndex={-1}
        onPointerDown={(event) => {
          if (failed || event.button !== 0 || pointers.current.size >= 2) return;
          marker.current = (event.target as HTMLElement).dataset.spot as K | undefined;
          // A marker may disappear partway through a pinch. The stage persists.
          event.currentTarget.setPointerCapture(event.pointerId);
          pointers.current.set(event.pointerId, point(event));
          moved.current = pointers.current.size > 1;
          rebase();
        }}
        onPointerMove={(event) => {
          if (!pointers.current.has(event.pointerId)) return;
          pointers.current.set(event.pointerId, point(event));
          const now = gesture([...pointers.current.values()]);
          const { pose: initial, at } = start.current;
          if (!moved.current && Math.hypot(now.x - at.x, now.y - at.y) < 5) return;
          moved.current = true;
          const next = manipulate(initial, size, at, now, now.span / at.span);
          setDraft(next);
        }}
        onPointerUp={end}
        onPointerCancel={end}
        onLostPointerCapture={end}
        onClickCapture={(event) => {
          if (event.detail && moved.current) event.stopPropagation();
        }}
        onClick={(event) => {
          if (failed || event.target !== event.currentTarget) return;
          event.currentTarget.focus({ preventScroll: true });
          if (enlarged) return change('full');
          if (marker.current) return change(marker.current);
          const at = point(event);
          if (Math.abs(at.x) <= fit.width / 2 && Math.abs(at.y) <= fit.height / 2)
            change({ ...manipulate(pose, size, at, { x: 0, y: 0 }, 3), animate: true });
        }}
      >
        {!failed && (
          <img
            src={image.src}
            draggable={false}
            onLoad={() => report(false)}
            onError={() => report(true)}
            alt={image.alt}
            style={{
              width: fit.width,
              height: fit.height,
              transform: `translate(${-pose.x * pose.zoom * 100}%,${-pose.y * pose.zoom * 100}%) scale(${pose.zoom})`,
            }}
          />
        )}
        {!failed &&
          order.map((id) => {
            const { x, y, name } = image.spots[id];
            return (
              <button
                type="button"
                className="odyssey__spot"
                key={id}
                data-spot={id}
                disabled={enlarged}
                aria-hidden={enlarged}
                style={{
                  left: size.width / 2 + (x - pose.x) * fit.width * pose.zoom,
                  top: size.height / 2 + (y - pose.y) * fit.height * pose.zoom,
                }}
                aria-label={name}
                title={name}
                onClick={() => {
                  plate.current?.focus();
                  change(id);
                }}
              />
            );
          })}
        {enlarged && !failed && (
          <button
            type="button"
            className="odyssey__reset"
            aria-label="Full image"
            onClick={() => {
              plate.current?.focus();
              change('full');
            }}
          />
        )}
      </div>
      <div className="odyssey__top">
        {button('back', backLabel ?? (fromMars ? 'Back to Mars' : 'Back to story'), back)}
        <span aria-live="polite">{failed ? 'Image unavailable' : (spot?.name ?? image.label)}</span>
        {hangUp
          ? button('close', 'End conversation', hangUp)
          : talk && button('voice', 'Talk to Stella', talk)}
        {button('info', rover || image.photograph ? 'Photo credits' : 'Artwork credits', () => setNotes(!notes))}
      </div>
      {(notes || failed) && (
        <aside>
          {image.notes}
          <a href={image.source} target="_blank" rel="noreferrer">
            {image.credit} ↗
          </a>
        </aside>
      )}
      <div className="odyssey__dock">
        {enlarged && button('previousPhoto', 'Previous detail', () => step(-1))}
        {replay && button('play','Replay Earthset',replay)}
        {rover && <button
          type="button"
          className="odyssey__rover"
          onClick={rover}
          title="Curiosity in Gale Crater"
          aria-label="Open Curiosity panorama"
        >
          <img src="/scenes/curiosity.webp" alt="" />
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth="2"
            fill="none"
            aria-hidden
          >
            <path d={icons.land} />
          </svg>
        </button>}
        {enlarged && button('nextPhoto', 'Next detail', () => step(1))}
      </div>
    </section>
  );
}
