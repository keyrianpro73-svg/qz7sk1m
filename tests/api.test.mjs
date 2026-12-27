// node --import ./tests/register.mjs --test tests/api.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../netlify/functions/api.mjs';
process.env.GSK_WEB_PASSWORD = 'w'; process.env.GSK_API_PASSWORD = 'a';
const call = async (path, method = 'GET', body, headers) => {
  const r = await api(new Request('https://t.test' + path, { method, headers, body: body && JSON.stringify(body) }), { ip: 'test' });
  return { s: r.status, d: await r.json() };
};
test('confidentialité, conflits, statistiques, admin, restauration', async () => {
  const { code } = (await call('/api/session/create', 'POST')).d, db = '/api/db?id=' + code;
  const state = (version, sillons) => ({ state: { version, sillons, perturbations: [] }, accounts: { x: { hash: 'secret' } } });
  assert.equal((await call(db, 'PUT', state(1, [{ id: 1, statut: 'En Service' }]))).s, 200);
  assert.equal((await call(db)).d.accounts, undefined);
  assert.equal((await call(db, 'PUT', state(1, []))).s, 409);
  assert.equal((await call(db, 'PUT', state(2, []))).s, 200);
  assert.equal((await call('/api/GestskBack/')).s, 401);
  for (const [user, password] of [['Keyrianus Snow', 'w'], ['Accès API for Windows', 'a']]) {
    const h = { authorization: 'Bearer ' + (await call('/api/GestskBack/auth', 'POST', { user, password })).d.token };
    const g = (p, m, b) => call('/api/GestskBack/' + p, m, b, h);
    assert.equal((await g('')).d.status, 'ok');
    const d = (await g('codes/' + code)).d;
    assert.deepEqual([d.sillonsCrees, d.sillonsJoues], [1, 1]);
    assert.equal((await g('codes/' + code, 'PATCH', { sillonsJoues: 9 })).s, 400);
    const backup = (await g('export')).d;
    assert.equal((await g('restore', 'POST', backup)).s, 200);
    backup.sessions[0].played.push('faux');
    assert.equal((await g('restore', 'POST', backup)).s, 400);
  }
});
