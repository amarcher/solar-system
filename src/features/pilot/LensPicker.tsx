import { lensOrder, optics, type Lens } from './optics';

export function LensPicker({
  active,
  choose,
  eclipse = false,
}: {
  active?: Lens;
  choose: (lens: Lens) => void;
  eclipse?: boolean;
}) {
  return (
    <div className="pilot-lenses" role="group" aria-label="Lens">
      {lensOrder.map((lens, i) => {
        const label = optics[lens].name;
        const title = eclipse && lens === 'telephoto' ? 'Telephoto · Peak slope' : label;
        return (
          <button
            type="button"
            key={lens}
            aria-label={label}
            aria-pressed={active === lens}
            title={title}
            onClick={() => choose(lens)}
          >
            <svg
              width="27"
              height="27"
              viewBox="0 0 28 28"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M3 9V5h5m12 0h5v4M3 19v4h5m12 0h5v-4" />
              <defs>
                <clipPath id={'lens-' + lens}>
                  <rect x="4" y="6" width="20" height="16" rx="2" />
                </clipPath>
              </defs>
              <g clipPath={'url(#lens-' + lens + ')'}>
                <circle cx="14" cy="14" r={[2.5, 5, 8, 12][i]} fill="currentColor" fillOpacity=".18" />
                {i === 3 && <path d="M4 14q6-6 14-2t7-1M4 19q6-6 14-2t7-1" />}
              </g>
            </svg>
          </button>
        );
      })}
    </div>
  );
}
