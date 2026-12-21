import { useEffect, useRef } from 'react';
import { ObservationClip } from './ObservationClip';
import './PlanetSequence.css';

export function PlanetSequence(props: Parameters<typeof ObservationClip>[0]) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    if (node.querySelector('[data-gale]')) node.focus();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="news-reader polar-weather"
      aria-label={props.sequence?.mars ? 'Sunset on Mars' : 'Saturn’s hexagon'}
      onCancel={(e) => {
        e.preventDefault();
        props.back();
      }}
    >
      <ObservationClip {...props} />
    </dialog>
  );
}
