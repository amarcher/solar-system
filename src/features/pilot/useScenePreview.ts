import { galleryCue } from '../../voice/discovery';
import { galleryRequest } from './nearby';
import { canPreviewScene } from './sceneClips';
import { useImperativeHandle, type Ref, type RefObject, useEffect, useRef, useState, type FocusEvent, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';

export type GalleryChoice = (message: string | { id: string; preview: boolean } | { focused: true }) => string | undefined;

export function useScenePreview(dialog?: RefObject<HTMLDialogElement | null>, choice?: Ref<GalleryChoice>) {
  const [playing, setPlaying] = useState<string>();
  const timer = useRef(0);
  const slide = useRef<{pointer:number; x:number; y:number; moved:boolean} | null>(null);
  const suppressTap = useRef(false);
  const hovered = useRef<HTMLElement | null>(null);
  function stop() {
    clearTimeout(timer.current);
    setPlaying(undefined);
  }
  useEffect(() => {
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    const cancel = () => {
      clearTimeout(timer.current);
      setPlaying(undefined);
    };
    const motionChanged = () => { if (reduced.matches) cancel(); };
    reduced.addEventListener('change', motionChanged);
    document.addEventListener('visibilitychange', cancel);
    return () => {
      clearTimeout(timer.current);
      reduced.removeEventListener('change', motionChanged);
      document.removeEventListener('visibilitychange', cancel);
    };
  }, []);
  function preview(id: string, delay = 320) {
    stop();
    if (!canPreviewScene(id)) return;
    timer.current = window.setTimeout(() => setPlaying(id), delay);
    return true;
  }
  // Touch links retain their native long press and vertical page scroll.
  // Wait for a deliberate sideways movement, then preview only the tile
  // under the finger when it lifts. Touch implicitly captures the pointer.
  const navigation = {
    onPointerDownCapture(e: PointerEvent<HTMLDialogElement>) {
      suppressTap.current = false;
      slide.current = e.isPrimary && e.pointerType !== 'mouse' && e.button === 0 &&
        e.target instanceof Element && e.target.closest('[data-scene-id]')
        ? {pointer:e.pointerId, x:e.clientX, y:e.clientY, moved:false} : null;
    },
    onPointerMoveCapture(e: PointerEvent<HTMLDialogElement>) {
      const start = slide.current;
      if (!start || start.pointer !== e.pointerId) return;
      const dx = Math.abs(e.clientX-start.x);
      if (!start.moved && (dx < 16 || dx < Math.abs(e.clientY-start.y))) return;
      if (!start.moved) stop();
      start.moved = true;
      const tile = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-scene-id]');
      if (tile && e.currentTarget.contains(tile) && tile !== document.activeElement) tile.focus({preventScroll:true});
    },
    onPointerCancelCapture() { slide.current = null; },
    onPointerUpCapture(e: PointerEvent<HTMLDialogElement>) {
      const start = slide.current;
      slide.current = null;
      if (!start?.moved || start.pointer !== e.pointerId) return;
      suppressTap.current = true;
      const tile = document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-scene-id]');
      if (tile && e.currentTarget.contains(tile)) {
        tile.focus({preventScroll:true});
        preview(tile.dataset.sceneId!,0);
      }
    },
    onClickCapture(e: MouseEvent) {
      if (!suppressTap.current || !e.detail) return;
      suppressTap.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
    onKeyDown(e: KeyboardEvent<HTMLDialogElement>) {
      e.stopPropagation();
      if (!e.key.startsWith('Arrow') || e.altKey || e.metaKey || e.ctrlKey) return;
      const tiles = Array.from(e.currentTarget.querySelectorAll<HTMLElement>('[data-scene-id]'));
      const i = tiles.findIndex(tile => tile === document.activeElement);
      if (i < 0) return;
      e.preventDefault();
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        tiles[i + (e.key === 'ArrowLeft' ? -1 : 1)]?.focus();
        return;
      }
      // Rows can have different numbers of tiles when a panorama spans columns.
      const current = tiles[i].getBoundingClientRect();
      const direction = e.key === 'ArrowDown' ? 1 : -1;
      const neighbors = tiles.map(tile => {
        const box = tile.getBoundingClientRect();
        return {tile, dy: (box.top-current.top)*direction,
          dx: Math.abs(box.left+box.width/2-current.left-current.width/2)};
      }).filter(item => item.dy > 1);
      neighbors.sort((a,b) => a.dy-b.dy || a.dx-b.dx)[0]?.tile.focus();
    },
  };
  // Use the same tiles and click handlers as a pointer. Only count scene
  // images, so news, close and other utility buttons never shift the order.
  useImperativeHandle(choice, () => message => {
    const gallery = dialog?.current;
    if (!gallery?.open) return;
    const items = gallery.querySelectorAll<HTMLElement>('[data-scene-title]');
    const focused = Array.from(items).findIndex(tile => tile === document.activeElement);
    const over = Array.from(items).findIndex(tile => tile === hovered.current && tile.matches(':hover'));
    const ids = Array.from(items,t=>t.dataset.sceneId);
    const current = over >= 0 ? over : focused;
    if (typeof message !== 'string' && 'focused' in message) return ids[current];
    const request = typeof message === 'string'
      ? galleryRequest(message, items.length, current, ids)
      : { index: ids.indexOf(message.id), preview: message.preview, describe: false };
    if (!request || request.index < 0) return;
    const tile = items[request.index];
    const name = tile.dataset.sceneTitle;
    if (request.describe) return 'Answer in place. Scene ' + (request.index + 1) + ' is ' + name +
      '. ' + galleryCue(tile.dataset.sceneId!) + ' The gallery is still open. Offer to preview it by number.';
    if (request.preview) {
      hovered.current = null;
      tile.scrollIntoView({ block: 'nearest' });
      tile.focus({ preventScroll: true });
      return preview(tile.dataset.sceneId!, 0)
        ? 'Requested a short silent preview of ' + name + '. Still in the gallery. Wait for a choice.'
        : 'Showing the still image for ' + name + '. No motion preview here. Stay in the gallery.';
    }
    tile.click();
    return 'Opening ' + name + '. Wait for confirmation before describing it.';
  });
  return {
    playing,
    navigation,
    stop,
    events: (id: string, hold = false) => ({
      // FlightPanel suppresses navigation when a touch is held for a hint.
      onPointerDown: hold ? (e: PointerEvent) => {
        if (e.isPrimary && e.pointerType !== 'mouse') preview(id, 430);
      } : undefined,
      onPointerUp: hold ? stop : undefined,
      onPointerCancel: hold ? stop : undefined,
      // Opening a gallery beneath a parked cursor also fires pointerenter.
      // Start the timer on actual mouse movement and only once per tile.
      onPointerMove: (e: PointerEvent) => {
        if (e.pointerType === 'mouse' && !e.buttons && hovered.current !== e.currentTarget) {
          hovered.current = e.currentTarget as HTMLElement;
          preview(id);
        }
      },
      onPointerLeave: (e: PointerEvent) => {
        if (e.pointerType !== 'mouse' && !hold) return;
        hovered.current = null;
        stop();
      },
      onFocus: (e: FocusEvent) => {
        hovered.current = null;
        if (!slide.current && e.currentTarget.matches(':focus-visible')) preview(id);
      },
      onBlur: stop,
    }),
  };
}
