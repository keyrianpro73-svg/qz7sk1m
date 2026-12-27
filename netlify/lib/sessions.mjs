import { randomInt } from 'node:crypto';
import { store, fail, guard } from './http.mjs';

export const CODE = /^SK[A-Z0-9]{4}$/;
const ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function load(code, ip) {
  await guard('miss:' + ip, 30);
  const r = CODE.test(code) && await store('sessions').getWithMetadata(code, { type: 'json' });
  if (!r) { await guard('miss:' + ip, 30, true); fail(404, 'Session introuvable.'); }
  return r;
}
// Écriture protégée contre les modifications simultanées
export async function update(code, ip, fn) {
  for (let i = 0; i < 4; i++) {
    const { data, etag } = await load(code, ip);
    fn(data);
    data.updatedAt = new Date().toISOString();
    const w = await store('sessions').setJSON(code, data, { onlyIfMatch: etag });
    if (w.modified) return data;
  }
  fail(409, 'Modification simultanée, réessaie.');
}
export async function create(extra = {}) {
  for (let i = 0; i < 8; i++) {
    const code = 'SK' + Array.from({ length: 4 }, () => ABC[randomInt(ABC.length)]).join('');
    const now = new Date().toISOString();
    const s = { code, createdAt: now, lastSeen: now, etat: 'actif', nom: '', note: '', created: [], played: [], data: {}, ...extra };
    if ((await store('sessions').setJSON(code, s, { onlyIfNew: true })).modified) return s;
  }
  fail(503, 'Impossible de générer un code.');
}
export const active = s => { if (s.etat !== 'actif') fail(403, 'Session suspendue.'); };
// Les comptes d'origine (et leurs empreintes) ne sortent ni ne rentrent jamais
export const publicData = ({ accounts, ...data } = {}) => data;
const list = st => Object.values(st?.sillons || {}).filter(x => x?.id !== undefined);

// Créé : sillon enregistré. Joué : sillon "En Service" puis retiré par la fin de service.
export function save(s, input, { client = true } = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input) || JSON.stringify(input).length > 2e6) fail(400, 'Données invalides.');
  active(s);
  const data = publicData(input), prev = s.data.state, next = data.state;
  if (next && (!Array.isArray(next.sillons) || !Array.isArray(next.perturbations))) fail(400, 'state.sillons et state.perturbations doivent être des listes.');
  // Refuse une écriture faite à partir d'une version dépassée
  if (client && prev && JSON.stringify(next) !== JSON.stringify(prev) && next?.version !== (Number(prev.version) || 0) + 1) fail(409, 'Conflit de version.');
  const ids = new Set(list(next).map(x => String(x.id)));
  for (const id of ids) if (!s.created.includes(id)) s.created.push(id);
  for (const x of list(prev)) {
    const id = String(x.id);
    if (x.statut === 'En Service' && !ids.has(id) && !s.played.includes(id)) s.played.push(id);
  }
  s.data = data;
  s.lastSeen = new Date().toISOString();
}
export const touch = async (s, ip) => Date.now() - Date.parse(s.lastSeen) > 6e4 ? update(s.code, ip, x => { x.lastSeen = new Date().toISOString(); }) : s;
export const summary = s => ({ code: s.code, nom: s.nom, note: s.note, etat: s.etat, createdAt: s.createdAt, lastSeen: s.lastSeen, sillonsCrees: s.created.length, sillonsJoues: s.played.length });
export const full = s => { return { ...summary(s), data: publicData(s.data) }; };
export const all = async () => {
  const { blobs } = await store('sessions').list();
  return (await Promise.all(blobs.map(b => store('sessions').get(b.key, { type: 'json' })))).filter(Boolean);
};
