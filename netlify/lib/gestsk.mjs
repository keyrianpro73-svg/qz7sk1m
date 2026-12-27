import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { json, fail, sha, guard, store } from './http.mjs';
import { CODE, load, update, create, save, summary, full, all } from './sessions.mjs';
import { token, admin, log } from './auth.mjs';

// Signature des sauvegardes : empêche de retoucher les statistiques dans le fichier
const sign = sessions => createHmac('sha256', process.env.GSK_BACKUP_KEY || process.env.GSK_API_PASSWORD || fail(503, 'Clé de sauvegarde absente.')).update(JSON.stringify(sessions)).digest('hex');

export async function gestsk(req, url, ip, body) {
  const [route = '', code] = url.pathname.split('/').slice(3);
  const m = req.method;
  if (route === 'auth' && m === 'POST') {
    await guard('auth:' + ip, 5);
    const accounts = { 'Keyrianus Snow': process.env.GSK_WEB_PASSWORD, 'Accès API for Windows': process.env.GSK_API_PASSWORD };
    const pwd = Object.hasOwn(accounts, body.user) && accounts[body.user];
    if (!pwd || !timingSafeEqual(sha(pwd), sha(body.password))) { await guard('auth:' + ip, 5, true); fail(401, 'Identifiants incorrects.'); }
    const t = randomBytes(32).toString('base64url'), ttl = 3600;
    await store('tokens').setJSON(sha(t).toString('hex'), { user: body.user, exp: Date.now() + ttl * 1000 });
    await log(body.user, 'connexion');
    return json({ token: t, expiresIn: ttl }, 200, { 'Set-Cookie': `gsk=${t}; HttpOnly; Secure; SameSite=Strict; Path=/api/; Max-Age=${ttl}` });
  }
  const user = await admin(req);
  if (route === 'logout' && m === 'POST') { await store('tokens').delete(sha(token(req)).toString('hex')); return json({ ok: true }); }
  if (route === '' && m === 'GET') return json({ service: 'GestskBack', status: 'ok', user });
  if (route === 'statistics' && m === 'GET') {
    const l = await all();
    return json({ sessions: l.length, sillonsCrees: l.reduce((n, s) => n + s.created.length, 0), sillonsJoues: l.reduce((n, s) => n + s.played.length, 0) });
  }
  if (route === 'export' && m === 'GET') { await log(user, 'sauvegarde'); const sessions = await all(); return json({ sessions, signature: sign(sessions) }); }
  if (route === 'restore' && m === 'POST') {
    const l = body.sessions;
    if (!Array.isArray(l) || body.signature !== sign(l)) fail(400, 'Sauvegarde modifiée ou non signée par ce serveur.');
    if ( !l.every(s => CODE.test(s?.code) && s.data && Array.isArray(s.created) && Array.isArray(s.played))) fail(400, 'Sauvegarde invalide.');
    for (const s of l) await store('sessions').setJSON(s.code, s);
    await log(user, 'restauration');
    return json({ restored: l.length });
  }
  if (route === 'codes') {
    if (!code && m === 'GET') return json({ codes: (await all()).map(summary) });
    if (!code && m === 'POST') { const s = await create({ nom: String(body.nom || '').slice(0, 80) }); await log(user, 'création', s.code); return json(summary(s), 201); }
    if (m === 'GET') return json(full((await load(code, ip)).data));
    if (m === 'PATCH') {
      const checks = { nom: v => typeof v === 'string', note: v => typeof v === 'string', etat: v => ['actif', 'suspendu'].includes(v), data: v => v !== null && typeof v === 'object' && !Array.isArray(v) };
      const bad = Object.keys(body).filter(k => !Object.hasOwn(checks, k) || !checks[k](body[k]));
      if (bad.length || !Object.keys(body).length) fail(400, 'Champs refusés : ' + (bad.join(', ') || 'aucun champ') + '. Attendus : nom, note (textes), etat (actif|suspendu), data (objet).');
      const s = await update(code, ip, s => {
        if ('nom' in body) s.nom = body.nom.slice(0, 80);
        if ('note' in body) s.note = body.note.slice(0, 1000);
        if ('etat' in body) s.etat = body.etat;
        if ('data' in body) {
          const etat = s.etat, version = (Number(s.data.state?.version) || 0) + 1;
          const data = { ...s.data, ...body.data };
          if (body.data.state) data.state = { ...body.data.state, version };
          s.etat = 'actif'; save(s, data, { client: false }); s.etat = etat;
        }
      });
      await log(user, 'modification', code);
      return json(full(s));
    }
    if (m === 'DELETE') {
      if (url.searchParams.get('confirm') !== code) fail(400, 'Confirmation requise : ?confirm=' + code);
      await load(code, ip);
      await store('sessions').delete(code);
      await log(user, 'suppression', code);
      return json({ deleted: code });
    }
  }
  fail(404, 'Route inconnue.');
}
