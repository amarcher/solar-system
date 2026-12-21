import { expect, it, vi } from 'vitest';

it('keeps the most recent pacing samples without displacing launch and recovery events', async () => {
  const store = new Map([['ar-launch-log-app', 'previous launch']]);
  vi.stubGlobal('window', { location: { search: '?launch=app' } });
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => store.get(key),
    setItem: (key: string, value: string) => store.set(key, value),
  });
  try {
    const { note, readLaunchLog } = await import('./launch');
    note('session started');
    for (let i = 0; i < 150; i++) note('flight sample ' + i, 'pace');
    note('Graphics context lost');
    const log = readLaunchLog();
    expect(log.match(/flight sample/g)).toHaveLength(24);
    expect(log).toContain('flight sample 126');
    expect(log).toContain('flight sample 149');
    expect(log).toContain('session started');
    expect(log).toContain('Graphics context lost');
    expect(log).toContain('previous launch');
  } finally {
    vi.unstubAllGlobals();
  }
});
