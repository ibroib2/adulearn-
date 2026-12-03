// Queues profile/progress updates made while offline and replays them when the connection returns.
const KEY = 'adulearn_pending_user_sync_v1';

type Pending = { body: any; at: number };

const read = (): Pending[] => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } };
const write = (q: Pending[]) => { try { localStorage.setItem(KEY, JSON.stringify(q.slice(-100))); } catch { /* storage full/blocked */ } };

export function queueUserUpdate(body: any) {
  const q = read();
  // Later updates for the same user supersede earlier ones field-by-field.
  const i = q.findIndex(p => p.body?.uid === body?.uid);
  if (i >= 0) q[i] = { body: { ...q[i].body, ...body }, at: Date.now() }; else q.push({ body, at: Date.now() });
  write(q);
}

let flushing = false;
export async function flushPendingUserSyncs(nativeFetch: typeof fetch) {
  if (flushing || !navigator.onLine) return;
  const token = sessionStorage.getItem('session_token');
  if (!token) return;
  flushing = true;
  try {
    const remaining: Pending[] = [];
    for (const p of read()) {
      try {
        const r = await nativeFetch('/api/users/update', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify(p.body),
        });
        if (!r.ok && r.status >= 500) remaining.push(p); // retry later; 4xx means it will never succeed
      } catch { remaining.push(p); }
    }
    write(remaining);
  } finally { flushing = false; }
}
