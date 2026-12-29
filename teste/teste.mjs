// Sobe o sistema com um Mercado Pago de mentira e percorre o caminho inteiro.
import http from 'node:http'; import { spawn } from 'node:child_process'; import { writeFileSync, rmSync } from 'node:fs'; import assert from 'node:assert/strict';
const pags = {}, prefs = []; let cai = false;
const mp = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), ok = (d, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(d)); };
  if (cai || q.headers.authorization !== 'Bearer TESTE') return ok({}, 500);
  if (u.pathname === '/checkout/preferences') { prefs.push(JSON.parse(b)); return ok({ init_point: 'https://mp.exemplo/' + prefs.length }, 201); }
  if (u.pathname === '/v1/payments/search') return ok({ results: Object.values(pags).filter(p => p.external_reference === u.searchParams.get('external_reference')) });
  const p = pags[u.pathname.split('/').pop()]; ok(p || {}, p ? 200 : 404); }); }).listen(8799);
rmSync('.teste', { recursive: true, force: true }); writeFileSync('.dev.vars', 'MP_ACCESS_TOKEN=TESTE\nADMIN_SENHA=senha-de-teste-123\nMP_API=http://127.0.0.1:8799\n');
const w = spawn('npx', ['wrangler', 'dev', '--port', '8788', '--ip', '127.0.0.1', '--persist-to', '.teste'], { stdio: 'pipe', detached: true, env: { ...process.env, HTTP_PROXY: '', HTTPS_PROXY: '', http_proxy: '', https_proxy: '', CI: '1' } }); let log = ''; w.stdout.on('data', d => log += d); w.stderr.on('data', d => log += d);
const B = 'http://127.0.0.1:8788', dorme = t => new Promise(r => setTimeout(r, t)); let ck = '';
const c = async (rota, method = 'GET', b, h = {}) => { const r = await fetch(B + '/api/' + rota, { method, headers: { origin: B, cookie: ck, ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b && JSON.stringify(b) }); return { s: r.status, d: await r.json(), h: r.headers }; };
const aviso = id => c('mp/aviso', 'POST', { type: 'payment', data: { id } });
const paga = (id, ref, o = {}) => { pags[id] = { id, external_reference: ref, status: 'approved', currency_id: 'BRL', transaction_amount: 150, payment_method_id: 'pix', payment_type_id: 'bank_transfer', ...o }; };
const F = { nome: 'Jovem de Teste', nasc: '2010-02-07', fone: '(21) 99999-5555', resp: 'Mãe de Teste', resp_fone: '21999995556', aut: true, emerg: 'Tia', emerg_fone: '21999995557', saude: 'nenhum', concordo: true };
let falhou;
try {
  for (let i = 0; i < 60; i++) { try { await fetch(B); break; } catch { await dorme(500); } }
  assert.equal((await c('admin/inscritos')).s, 401);
  assert.equal((await c('inscricao', 'POST', { ...F, aut: false })).s, 400);
  assert.equal((await c('inscricao', 'POST', { ...F, nasc: '2010-02-31' })).s, 400);
  const a = await c('inscricao', 'POST', F); assert.equal(a.s, 201); assert.match(a.d.link, /^https:/); const id = a.d.id;
  assert.equal(prefs[0].items[0].unit_price, 150); assert.equal(prefs[0].external_reference, id);
  assert.equal((await c('inscricao', 'POST', F)).d.id, id, 'repetir a ficha não duplica'); assert.equal(prefs.length, 1);
  const st = async i => (await c('inscricao/' + i)).d.status;
  paga(1, id, { transaction_amount: 1 }); await aviso(1); assert.equal(await st(id), 'Pendente', 'valor menor não vale');
  assert.equal((await aviso(999)).s, 200); assert.equal(await st(id), 'Pendente', 'aviso falso não vale');
  delete pags[1]; paga(2, id); await aviso(2); assert.equal(await st(id), 'Pago');
  assert.equal((await c('inscricao', 'POST', F)).s, 409); assert.equal((await c(`inscricao/${id}/pagar`, 'POST')).s, 409);
  const pub = await c('inscricao/' + id); assert.deepEqual(Object.keys(pub.d).sort(), ['nome', 'status', 'valor']);
  cai = true; assert.equal((await aviso(2)).s, 502, 'pede novo aviso'); const s2 = await c('inscricao', 'POST', { ...F, nome: 'Adulto Teste', nasc: '1990-01-01' }); assert.equal(s2.s, 201); assert.equal(s2.d.link, null); cai = false;
  assert.equal((await c('admin/entrar', 'POST', { senha: 'errada' })).s, 401);
  assert.equal((await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }, { origin: 'https://outro.site' })).s, 403);
  const l = await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }); assert.equal(l.s, 200); assert.match(l.h.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/); ck = l.h.get('set-cookie').split(';')[0];
  paga(3, s2.d.id, { payment_method_id: 'visa', payment_type_id: 'credit_card', installments: 3 });
  assert.equal((await c('admin/conferir', 'POST')).d.conferidos, 1);
  const lista = async () => (await c('admin/inscritos')).d.inscritos; let x = (await lista()).find(r => r.id === s2.d.id); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Cartão 3x');
  pags[3].status = 'refunded'; await aviso(3); assert.equal((await lista()).find(r => r.id === s2.d.id).status, 'Devolvido');
  await c('admin/inscritos/' + id, 'PATCH', { ...F, nome: 'Nome Corrigido' }); x = (await lista()).find(r => r.id === id); assert.equal(x.nome, 'Nome Corrigido'); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Pix');
  assert.equal((await c('admin/inscritos/' + s2.d.id, 'DELETE')).s, 200); assert.equal((await lista()).length, 1);
  const g = ck; ck = 'sessao=9999999999999.' + '0'.repeat(64); assert.equal((await c('admin/inscritos')).s, 401); ck = g;
  if (process.env.TELAS) await (await import(process.env.TELAS)).default(B);
  ck = ''; for (let i = 0; i < 8; i++) await c('admin/entrar', 'POST', { senha: 'x' }); assert.equal((await c('admin/entrar', 'POST', { senha: 'x' })).s, 429);
  console.log('Tudo certo.');
} catch (e) { falhou = 1; console.error(e, log.slice(-2500)); } finally { try { process.kill(-w.pid); } catch {} mp.close(); rmSync('.dev.vars', { force: true }); rmSync('.teste', { recursive: true, force: true }); process.exit(falhou || 0); }
