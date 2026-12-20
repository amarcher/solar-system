import { bookmarkPath } from '../../journey/bookmark';
import { addAfterEffect } from '@react-three/fiber';
import { lazy, Suspense, useCallback, useRef, useState, type ReactNode } from 'react';
import type { Entry } from './entries';

import { Access, useJournal, type Request } from './useJournal';
const Book = lazy(() => import('./Journal'));

// Capture the scene alone while its WebGL framebuffer is still valid.
// Sampling once avoids any cost to subsequent flight frames.
function capture(link: () => string | undefined): Promise<Entry | null> {
  return new Promise((resolve) => {
    const detach = addAfterEffect(() => {
      detach();
      clearTimeout(timer);
      const href = link();
      const canvas = document.querySelector<HTMLCanvasElement>('[data-solar-canvas] canvas');
      if (!href || !canvas || !canvas.width || !canvas.height) return resolve(null);
      const url = new URL(href, location.origin);
      if (url.origin !== location.origin) return resolve(null);
      const preview = document.createElement('canvas');
      const k = Math.min(1, 720 / Math.max(canvas.width, canvas.height));
      preview.width = Math.max(1, Math.round(canvas.width * k));
      preview.height = Math.max(1, Math.round(canvas.height * k));
      try {
        const ctx = preview.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(canvas, 0, 0, preview.width, preview.height);
        resolve({
          path: url.pathname + url.search,
          frame: preview.toDataURL('image/jpeg', 0.88),
          saved: Date.now(),
        });
      } catch {
        resolve(null);
      }
    });
    const timer = window.setTimeout(() => {
      detach();
      resolve(null);
    }, 1800);
  });
}

export function JournalProvider({ children }: { children: ReactNode }) {
  const sequence = useRef(0);
  const [request, set] = useState<{ id: number; draft?: Promise<Entry | null> }>();
  const open = useCallback((target?: Request) => {
    const id = ++sequence.current;
    if (!target) return set({ id });
    set({
      id,
      draft:
        'link' in target
          ? capture(target.link)
          : Promise.resolve({ path: 'chapter' in target ? bookmarkPath(target.chapter) : '/?story=' + target.story, saved: Date.now() }),
    });
  }, []);
  return (
    <Access.Provider value={open}>
      {children}
      {request && (
        <Suspense fallback={null}>
          <Book
            key={request.id}
            draft={request.draft}
            close={() => set((current) => (current === request ? undefined : current))}
          />
        </Suspense>
      )}
    </Access.Provider>
  );
}

export function JournalButton({ target }: { target?: Request }) {
  const open = useJournal();
  const label = target
    ? 'story' in target
      ? 'Save story to journal'
      : 'chapter' in target ? 'Save chapter to journal' : 'Save view to journal'
    : 'Expedition journal';
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-haspopup="dialog"
      onClick={() => open(target)}
    >
      <svg
        width="21"
        height="21"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path
          d={
            target
              ? 'M6 4Q6 3 7 3H17Q18 3 18 4V21L12 17L6 21Z'
              : 'M19 3H7Q4 3 4 6V19Q4 16 7 16H19V3ZM4 19Q4 21 7 21H19V16M10 3V11L13 9L16 11V3'
          }
        />
      </svg>
    </button>
  );
}
