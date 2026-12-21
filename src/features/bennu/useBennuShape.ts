import { useEffect, type RefObject } from 'react';
import type { BufferGeometry, Mesh } from 'three';
import type { Bennu } from './model';

// Both resolutions share body coordinates. Replace only the geometry so
// dragging, spin, light and a queued approach survive the handoff in either renderer.
export function useBennuShape(
  view: Bennu,
  body: RefObject<Mesh | null>,
  prepare?: (mesh: Mesh) => void,
) {
  useEffect(() => {
    const mesh = body.current!;
    const lifetime = new AbortController();
    const preview = new AbortController();
    const install = (shape: BufferGeometry, detail: boolean) => {
      if (lifetime.signal.aborted || (!detail && preview.signal.aborted)) {
        shape.dispose();
        return;
      }
      if (detail) preview.abort();
      mesh.geometry.dispose();
      mesh.geometry = shape;
      prepare?.(mesh);
      mesh.visible = true;
      view.status = detail ? 'ready' : 'preview';
      view.changed();
    };
    import('./geometry')
      .then(async ({ loadShape }) => {
        const quick = loadShape(preview.signal, true).then(shape => install(shape, false)).catch(() => {});
        try {
          install(await loadShape(lifetime.signal), true);
        } catch {
          await quick;
          if (!lifetime.signal.aborted) {
            view.status = mesh.visible ? 'coarse' : 'failed';
            view.changed();
          }
        }
      })
      .catch(() => {
        if (!lifetime.signal.aborted) {
          view.status = 'failed';
          view.changed();
        }
      });
    return () => {
      lifetime.abort();
      preview.abort();
      mesh.visible = false;
      mesh.geometry.dispose();
    };
  }, [view, body, prepare]);
}
