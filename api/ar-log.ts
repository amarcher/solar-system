/**
 * Temporary, for testing the Meta Quest app: the app posts its launch log here
 * so it can be read without someone reading it aloud from inside the headset.
 * Logs are held in memory only, a few at a time, and are lost whenever the
 * server restarts. To be removed before the app is submitted to the store.
 */

interface Launch { id: string; at: string; text: string }

const KEEP = 6;
const MAX_LENGTH = 16_000;
const launches: Launch[] = [];
const headers = { 'Cache-Control': 'no-store' };

export async function POST(request: Request): Promise<Response> {
  const id = (new URL(request.url).searchParams.get('launch') ?? '').slice(0, 40);
  const text = (await request.text()).slice(0, MAX_LENGTH);
  if (!/^[\w-]{6,40}$/.test(id) || !text) return Response.json({ ok: false }, { status: 400, headers });
  const known = launches.find((launch) => launch.id === id);
  if (known) {
    known.text = text;
    known.at = new Date().toISOString();
  } else {
    launches.unshift({ id, at: new Date().toISOString(), text });
    launches.length = Math.min(launches.length, KEEP);
  }
  return Response.json({ ok: true }, { headers });
}

export function GET(): Response {
  return Response.json({ launches }, { headers });
}
