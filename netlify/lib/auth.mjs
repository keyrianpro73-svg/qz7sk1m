import { randomInt } from 'node:crypto';
import { store, fail, sha } from './http.mjs';

export function token(req) {
  return req.headers.get('authorization')?.match(/^Bearer (.+)$/)?.[1]
    || req.headers.get('cookie')?.match(/(?:^|; )gsk=([\w-]+)/)?.[1];
}
export async function admin(req) {
  const t = token(req);
  const v = t && await store('tokens').get(sha(t).toString('hex'), { type: 'json' });
  if (!v || v.exp < Date.now()) fail(401, 'Authentification requise.');
  return v.user;
}
export const log = (user, action, code) => store('logs').setJSON(new Date().toISOString() + '-' + randomInt(1e6), { user, action, code });
