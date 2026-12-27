// Point d'entrée : contrôles communs puis aiguillage
import { json, fail } from '../lib/http.mjs';
import { load, update, active, save, touch, publicData } from '../lib/sessions.mjs';
import { gestsk } from '../lib/gestsk.mjs';
import { session } from '../lib/session-routes.mjs';

export const config = {
  path: ['/api/db', '/api/sillons', '/api/session/*', '/api/GestskBack', '/api/GestskBack/*'],
  rateLimit: { windowLimit: 300, windowSize: 60, aggregateBy: ['ip', 'domain'] }
};
export default async (req, context) => {
  try {
    const url = new URL(req.url), ip = context.ip || 'local', m = req.method;
    const origin = req.headers.get('origin');
    if (origin && origin !== url.origin) fail(403, 'Origine refusée.');
    let body = {};
    if (['POST', 'PUT', 'PATCH'].includes(m)) {
      const text = await req.text();
      try { body = text ? JSON.parse(text) : {}; } catch { fail(400, 'JSON invalide.'); }
      if (!body || typeof body !== 'object') fail(400, 'JSON invalide.');
    }
    if (url.pathname.startsWith('/api/GestskBack')) return await gestsk(req, url, ip, body);

    if (url.pathname === '/api/db' || url.pathname === '/api/sillons') {
      const code = url.searchParams.get('id') || '';
      if (m === 'GET') {
        let { data: s } = await load(code, ip); active(s); s = await touch(s, ip);
        return json(url.pathname === '/api/db' ? publicData(s.data) : { state: { sillons: s.data.state?.sillons || [] } });
      }
      if (m === 'PUT' && url.pathname === '/api/db') { await update(code, ip, s => save(s, body)); return json({ ok: true }); }
      fail(405, 'Méthode non autorisée.');
    }
    return await session(req, url, ip, body);
  } catch (e) {
    if (!e.status) console.error(e.message);
    return json({ error: e.status ? e.message : 'Erreur serveur.' }, e.status || 500);
  }
};
