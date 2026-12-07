export type GuestPass =
  | { status: 'general' | 'loading' | 'missing' | 'error' }
  | { status: 'personal'; id: string; name: string; passes: number };

export const database = 'projects/invitaciones-web-treco/databases/(default)';
export const eventDocument = database + '/documents/events/20_12_2026_Palmira_Rene_wedding';
const guestCollection = 'https://firestore.googleapis.com/v1/' + eventDocument + '/guests/';

/** The creator publishes one name-based path per guest or family. */
export async function readGuestPass(path: string, signal: AbortSignal): Promise<GuestPass> {
  if (path === '/' || path === '/index.html') return { status: 'general' };
  const match = /^\/([a-z0-9]+(?:-[a-z0-9]+)*)\/?$/.exec(path);
  if (!match) return { status: 'missing' };
  const url = new URL(guestCollection + encodeURIComponent(match[1]));
  url.searchParams.append('mask.fieldPaths', 'name');
  url.searchParams.append('mask.fieldPaths', 'pases');
  try {
    const response = await fetch(url, { signal, cache: 'no-store', referrerPolicy: 'no-referrer' });
    if (response.status === 404) return { status: 'missing' };
    if (!response.ok) return { status: 'error' };
    const { fields } = await response.json();
    const name = fields?.name?.stringValue;
    const raw = fields?.pases?.stringValue ?? fields?.pases?.integerValue;
    if (typeof name !== 'string' || !name.trim() || typeof raw !== 'string' ||
        !/^\d+$/.test(raw) || !Number.isSafeInteger(Number(raw))) return { status: 'error' };
    return { status: 'personal', id: match[1], name: name.trim(), passes: Number(raw) };
  } catch {
    return { status: 'error' };
  }
}
