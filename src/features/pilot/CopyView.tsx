import { sharedViewLink } from '../../utils/sharedView';
import { useEffect, useState } from 'react';

export function CopyView({ link, className, label = 'Copy view link' }: { className?: string; link: () => string | undefined; label?: string }) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState('');
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2200);
    return () => clearTimeout(timer);
  }, [copied]);
  async function copy() {
    const snapshot = link();
    if (!snapshot) return;
    const url = sharedViewLink(snapshot);
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setFallback(url);
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={copy} aria-label={copied ? 'Link copied' : label}>
        <svg
          width="21"
          height="21"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path
            d={
              copied
                ? 'M4 12l5 5L20 6'
                : 'M10 13a5 5 0 0 1 0-7l3-3a5 5 0 0 1 7 7l-3 3M14 11a5 5 0 0 1 0 7l-3 3a5 5 0 0 1-7-7l3-3'
            }
          />
        </svg>
      </button>
      {fallback && (
        <input
          className="pilot-copy"
          aria-label="View link"
          readOnly
          value={fallback}
          autoFocus
          onFocus={(e) => e.currentTarget.select()}
          onBlur={() => setFallback('')}
        />
      )}
    </>
  );
}
