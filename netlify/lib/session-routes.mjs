import { json, fail, guard, store } from './http.mjs';
import { load, update, create, active, save, summary, publicData } from './sessions.mjs';
import { admin, log } from './auth.mjs';

export async function session(req, url, ip, body) {
    const m = req.method;
    const [code, action] = url.pathname.split('/').slice(3);
    if (code === 'create' && m === 'POST') {
      await guard('create:' + ip, 10); await guard('create:' + ip, 10, true);
      return json({ code: (await create()).code }, 201);
    }
    if (action === 'connect' && m === 'POST') return json(summary(await update(code, ip, s => { active(s); s.lastSeen = new Date().toISOString(); })));
    if (m === 'GET') { const { data: s } = await load(code, ip); active(s); return json({ ...summary(s), data: publicData(s.data) }); }
    if (m === 'PUT') return json(summary(await update(code, ip, s => save(s, body.data))));
    if (m === 'DELETE') { const user = await admin(req); await load(code, ip); await store('sessions').delete(code); await log(user, 'suppression', code); return json({ deleted: code }); }
    fail(405, 'Méthode non autorisée.');
}
