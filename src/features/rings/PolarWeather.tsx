import { useEffect, useRef } from 'react';
import { ObservationClip } from '../../voice/ObservationClip';
import './polar.css';

export function PolarWeather(props: Parameters<typeof ObservationClip>[0]) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    node.showModal();
    return () => node.close();
  }, []);
  return (
    <dialog
      ref={dialog}
      className="news-reader polar-weather"
      aria-label="Saturn’s hexagon"
      onCancel={(e) => {
        e.preventDefault();
        props.back();
      }}
    >
      <ObservationClip {...props} />
    </dialog>
  );
}
