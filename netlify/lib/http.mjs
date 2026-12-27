import { getStore } from '@netlify/blobs';
import { createHash } from 'node:crypto';

export const store = n => getStore({ name: n, consistency: 'strong' });
export const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...h } });
export const fail = (status, error) => { throw Object.assign(new Error(error), { status }); };
export const sha = s => createHash('sha256').update(String(s)).digest();
// Limite les essais répétés (15 min)
export async function guard(key, max, hit) {
  const s = store('limits'), now = Date.now();
  let v = await s.get(key, { type: 'json' });
  if (!v || v.until < now) v = { n: 0, until: now + 9e5 };
  if (v.n >= max) fail(429, 'Trop de tentatives, réessaie dans 15 minutes.');
  if (hit) await s.setJSON(key, { ...v, n: v.n + 1 });
}
