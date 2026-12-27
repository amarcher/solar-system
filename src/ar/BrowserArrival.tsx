import type { BrowserDestination } from './browserDestination';
import './BrowserArrival.css';

export default function BrowserArrival({ destination }: { destination: BrowserDestination }) {
  const { title, region, image, portrait, href } = destination;
  return (
    <main className="arrival" data-image={image}>
      <picture>
        {portrait && <source media="(orientation: portrait)" srcSet={`/scenes/${image}-portrait.webp`} />}
        <img src={`/scenes/${image}.webp`} alt="" fetchPriority="high" />
      </picture>
      <div className="arrival__caption">
        <div>
          <p>{region} <span>· Artist’s view</span></p>
          <h1>{title}</h1>
        </div>
        <a className="arrival__explore" href={href}>
          Explore here
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M4 12h16m-7-7 7 7-7 7" />
          </svg>
        </a>
      </div>
      <details>
        <summary aria-label="View in a headset" title="View in a headset">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M3 8q.3-2 3-2h12q2.7 0 3 2l1 7q0 3-3 3h-3q-1 0-2-1l-1-1q-1-1-2 0l-1 1q-1 1-2 1H5q-3 0-3-3Z" />
            <circle cx="7" cy="12" r="1.5" /><circle cx="17" cy="12" r="1.5" />
          </svg>
        </summary>
        <p>Open this link in a Quest browser to explore in your room or in VR.</p>
      </details>
    </main>
  );
}
