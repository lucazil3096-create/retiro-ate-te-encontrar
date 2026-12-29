// Sobe o sistema com um Mercado Pago de mentira e percorre o caminho inteiro.
import http from 'node:http'; import { existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs'; import assert from 'node:assert/strict';
const pags = {}, prefs = [], pixs = [], cards = []; let cai = false, semChave = false;
const mp = http.createServer((q, r) => { let b = ''; q.on('data', c => b += c); q.on('end', () => {
  const u = new URL(q.url, 'http://x'), ok = (d, s = 200) => { r.writeHead(s, { 'content-type': 'application/json' }); r.end(JSON.stringify(d)); };
  if (cai || q.headers.authorization !== 'Bearer ' + 'TESTE_'.padEnd(30, 'x')) return ok({}, 500);
  if (u.pathname === '/users/me') return ok({ id: 1, nickname: 'IGREJA' });
  if (u.pathname === '/checkout/preferences') { prefs.push(JSON.parse(b)); return ok({ init_point: 'https://mp.exemplo/' + prefs.length }, 201); }
  if (u.pathname === '/v1/payments' && q.method === 'POST') { if (semChave) return ok({ message: 'Collector user without key enabled for QR render', cause: [{ code: 13253 }] }, 400); const d = JSON.parse(b); if (d.token) { cards.push(d); return ok(d.token.startsWith('recusa') ? { id: 1, status: 'rejected', status_detail: 'cc_rejected_insufficient_amount', external_reference: d.external_reference } : { id: 7000 + cards.length, status: 'approved', currency_id: 'BRL', transaction_amount: d.transaction_amount, external_reference: d.external_reference, payment_type_id: 'credit_card', payment_method_id: d.payment_method_id, installments: d.installments }, 201); } pixs.push(d); return ok({ id: 9000 + pixs.length, status: 'pending', point_of_interaction: { transaction_data: { qr_code: 'PIXCODIGO' + pixs.length } } }, 201); }
  if (u.pathname === '/v1/payments/search') return ok({ results: Object.values(pags).filter(p => p.external_reference === u.searchParams.get('external_reference')) });
  const p = pags[u.pathname.split('/').pop()]; ok(p || {}, p ? 200 : 404); }); }).listen(8799);
rmSync('.teste', { recursive: true, force: true }); mkdirSync('.teste');
Object.assign(process.env, { ADMIN_SENHA: 'recuperacao-123', MP_API: 'http://127.0.0.1:8799', TURSO_DATABASE_URL: 'file:.teste/banco.db' });
const api = await import('../api/index.js'), tipos = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
const cabs = JSON.parse(readFileSync('vercel.json')).headers.map(g => Object.fromEntries(g.headers.map(h => [h.key, h.value]))), PK = 'APP_USR-12345678-abcd-abcd-abcd-1234567890ab';
// Imita a Vercel: páginas de public/ e /api/* reescrito para api/index.
const w = http.createServer((q, r) => { const l = []; q.on('data', c => l.push(c)); q.on('end', async () => {
  const u = new URL(q.url, 'http://x');
  if (u.pathname.startsWith('/api/')) {
    u.searchParams.set('rota', u.pathname.slice(5)); const h = { ...q.headers, 'x-forwarded-proto': 'http' }; delete h['content-length']; delete h.connection; delete h['transfer-encoding'];
    const s = await api[q.method](new Request('http://x/api/index?' + u.searchParams, { method: q.method, headers: h, body: l.length ? Buffer.concat(l) : undefined }));
    r.writeHead(s.status, Object.fromEntries(s.headers)); return r.end(Buffer.from(await s.arrayBuffer()));
  }
  let f = 'public' + (u.pathname === '/' ? '/index.html' : u.pathname); if (!existsSync(f)) f += '.html';
  if (!existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { ...cabs[f.includes('obrigado.html') ? 1 : 0], 'content-type': tipos[f.split('.').pop()] || 'application/octet-stream' }); r.end(readFileSync(f)); }); }).listen(8788);
const B = 'http://127.0.0.1:8788'; let ck = '';
const c = async (rota, method = 'GET', b, h = {}) => { const r = await fetch(B + '/api/' + rota, { method, headers: { origin: B, cookie: ck, ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b && JSON.stringify(b) }); return { s: r.status, d: await r.json(), h: r.headers }; };
const aviso = id => c('mp/aviso', 'POST', { type: 'payment', data: { id } });
const paga = (id, ref, o = {}) => { pags[id] = { id, external_reference: ref, status: 'approved', currency_id: 'BRL', transaction_amount: 150, payment_method_id: 'pix', payment_type_id: 'bank_transfer', ...o }; };
async function zera() { (await import('../src/banco.js')).DB.prepare('DELETE FROM tentativas').run(); }
const F = { nome: 'Jovem de Teste', nasc: '2010-02-07', fone: '(21) 99999-5555', resp: 'Mãe de Teste', resp_fone: '21999995556', aut: true, emerg: 'Tia', emerg_fone: '21999995557', saude: 'nenhum', escolha: 'pix' };
let falhou;
try {
  assert.equal((await c('admin/inscritos')).s, 401); assert.equal((await c('admin/ajustes')).s, 401); assert.equal((await c('admin/ajustes', 'POST', {})).s, 401);
  const antiga = /ANTIGAS = \['(\w+)'/.exec(readFileSync('src/sistema.js', 'utf8'))[1];
  await (await import('../src/banco.js')).DB.prepare('INSERT INTO ajustes VALUES (?,?)').bind('senha', JSON.stringify({ sal: antiga, hash: 'x', sessao: 'y' })).run();
  if (process.env.SENHA_INICIAL) { assert.equal((await c('admin/entrar', 'POST', { senha: process.env.SENHA_INICIAL + 'x' })).s, 401); assert.equal((await c('admin/entrar', 'POST', { senha: process.env.SENHA_INICIAL })).s, 200); assert.equal((await c('admin/entrar', 'POST', { senha: ' ' + process.env.SENHA_INICIAL.toUpperCase() })).s, 200); await zera(); }
  ck = (await c('admin/entrar', 'POST', { senha: 'recuperacao-123' })).h.get('set-cookie').split(';')[0];
  assert.equal((await c('admin/mercadopago', 'POST', { token: 'token-errado-que-nao-existe' })).s, 400);
  assert.match((await c('admin/mercadopago', 'POST', { token: 'APP_USR-12345678-abcd-abcd-abcd-1234567890ab' })).d.erro, /Public Key/); assert.match((await c('admin/mercadopago', 'POST', { token: '' })).d.erro, /vazio/);
  assert.equal((await c('admin/mercadopago', 'POST', { token: 'TESTE_'.padEnd(30, 'x') })).d.conta, 'IGREJA');
  // ---- pagamento conferido pela equipe ----
  const { crc, chavePix } = await import('../src/pix.js'); assert.equal(crc('123456789'), '29B1'); assert.equal(chavePix('11.222.333/0001-81'), '11222333000181'); assert.equal(chavePix('11.222.333/0001-82'), null); assert.equal(chavePix('12.ABC.345/01DE-35'), '12ABC34501DE35'); assert.equal(chavePix('529.982.247-25'), '52998224725'); assert.equal(chavePix('21999995555'), null);
  assert.equal((await c('admin/pagamento', 'POST', { pix: '11.222.333/0001-82', nome: 'a', cidade: 'b' })).s, 400); assert.equal((await c('admin/pagamento', 'POST', { cartao: 'javascript:1' })).s, 400);
  assert.equal((await c('admin/pagamento', 'POST', { modo: 'manual', pix: '11.222.333/0001-81', nome: 'Igreja de Teste à Beça', cidade: 'São Paulo', whats: '(21) 99999-0000', cartao: 'https://pag.exemplo/x' })).d.whats, '5521999990000');
  const mn = await c('inscricao', 'POST', { ...F, nome: 'João Manual Ção' }); assert.equal(mn.s, 201); assert.equal(mn.d.link, null); assert.equal(prefs.length, 0);
  const pg = (await c('inscricao/' + mn.d.id)).d; assert.equal(pg.pix.slice(-4), crc(pg.pix.slice(0, -4))); assert.ok(pg.pix.includes('0114112223330001815204000053039865406150.005802BR5922IGREJA DE TESTE A BECA6009SAO PAULO')); assert.match(pg.pix, /62230519JOAOMANUALCAO[0-9A-F]{6}6304/);
  process.env.PIX_TESTE = pg.pix; await c(`inscricao/${mn.d.id}/avisar`, 'POST'); assert.ok((await c('admin/inscritos')).d.inscritos[0].avisou);
  await c('admin/inscritos/' + mn.d.id, 'PATCH', { status: 'Pago' }); assert.deepEqual(Object.keys((await c('inscricao/' + mn.d.id)).d).sort(), ['nome', 'status', 'valor']); await c('admin/inscritos/' + mn.d.id, 'DELETE');
  assert.equal((await c('admin/pagamento', 'POST', { ...(await c('admin/pagamento')).d, modo: 'auto' })).s, 200);
  assert.equal((await c('site')).d.online, true, 'conectar liga o automático');
  const aj = (await c('admin/ajustes')).d; assert.equal(aj.mp, 'IGREJA'); assert.ok(!JSON.stringify(aj).includes('TESTE_')); assert.ok(!('mp' in (await c('site')).d));
  assert.equal((await c('admin/ajustes', 'POST', { ...aj, youtube: 'javascript:alert(1)' })).s, 400);
  await c('admin/ajustes', 'POST', { ...aj, abertas: false }); assert.equal((await c('inscricao', 'POST', { nome: 'x' })).s, 403); await c('admin/ajustes', 'POST', aj);
  const velha = ck; const tr = await c('admin/senha', 'POST', { atual: 'recuperacao-123', nova: 'senha-de-teste-123' }); assert.equal(tr.s, 200); globalThis.ckA = tr.h.get('set-cookie').split(';')[0]; assert.equal((await c('admin/ajustes')).s, 401, 'trocar a senha derruba as sessões'); ck = '';
  await zera();
  assert.equal((await c('inscricao', 'POST', { ...F, aut: false })).s, 400);
  assert.equal((await c('inscricao', 'POST', { ...F, nasc: '2010-02-31' })).s, 400);
  const a = await c('inscricao', 'POST', F); assert.equal(a.s, 201); assert.equal(a.d.link, null); const id = a.d.id; assert.equal((await c('inscricao/' + id)).d.pix, 'PIXCODIGO1');
  assert.equal(pixs[0].transaction_amount, 150); assert.equal(pixs[0].external_reference, id); assert.equal(pixs[0].payment_method_id, 'pix'); assert.match(pixs[0].payer.email, /^inscrito\.[0-9a-f]{8}@[\w.-]+$/); assert.match(pixs[0].date_of_expiration, /\.\d{3}\+00:00$/);
  assert.equal((await c('inscricao', 'POST', F)).d.id, id, 'repetir a ficha não duplica'); assert.equal(pixs.length, 1);
  const st = async i => (await c('inscricao/' + i)).d.status;
  paga(1, id, { transaction_amount: 1 }); await aviso(1); assert.equal(await st(id), 'Pendente', 'valor menor não vale');
  assert.equal((await aviso(999)).s, 200); assert.equal(await st(id), 'Pendente', 'aviso falso não vale');
  delete pags[1]; paga(2, id); await aviso(2); assert.equal(await st(id), 'Pago');
  assert.equal((await c('inscricao', 'POST', F)).s, 409); assert.equal((await c(`inscricao/${id}/escolher`, 'POST', { escolha: 'pix' })).s, 409);
  semChave = true; const sk = await c('inscricao', 'POST', { ...F, nome: 'Sem Chave' }); assert.equal(sk.s, 201); assert.match((await c(`inscricao/${sk.d.id}/escolher`, 'POST', { escolha: 'pix' })).d.erro, /liberado/); semChave = false; assert.match((await c(`inscricao/${sk.d.id}/escolher`, 'POST', { escolha: 'pix' })).d.pix, /^PIXCODIGO/); await (await import('../src/banco.js')).DB.prepare('DELETE FROM inscritos WHERE id=?').bind(sk.d.id).run();
  // ---- cartão dentro do site ----
  assert.equal((await c('admin/mercadopago', 'POST', { token: PK }, { cookie: globalThis.ckA })).d.cartao, true); const DB = (await import('../src/banco.js')).DB;
  const cc = await c('inscricao', 'POST', { ...F, nome: 'Paga Cartão', escolha: 'cartao' }); assert.equal(cc.d.link, null); assert.equal((await c('inscricao/' + cc.d.id)).d.publica, PK);
  const fd = { token: 'recusa1234567890', payment_method_id: 'visa', issuer_id: '25', installments: 3, transaction_amount: 1, payer: { email: 'a@b.com', identification: { type: 'CPF', number: '52998224725' } } }, cp = b => c(`inscricao/${cc.d.id}/cartao`, 'POST', b);
  assert.match((await cp(fd)).d.erro, /limite/); assert.equal((await cp({ ...fd, installments: 24 })).s, 400); assert.equal((await cp({ ...fd, token: 'aprovado1234567890' })).d.status, 'Pago'); assert.equal(cards.at(-1).transaction_amount, 150, 'o valor vem do servidor'); assert.equal((await cp(fd)).s, 409);
  assert.equal((await DB.prepare('SELECT forma FROM inscritos WHERE id=?').bind(cc.d.id).first()).forma, 'Cartão 3x'); await DB.prepare('DELETE FROM inscritos WHERE id=?').bind(cc.d.id).run();
  const mpv = JSON.parse((await DB.prepare("SELECT valor FROM ajustes WHERE chave='mp'").first()).valor); delete mpv.publica; await DB.prepare("UPDATE ajustes SET valor=? WHERE chave='mp'").bind(JSON.stringify(mpv)).run();
  const ss = await c('inscricao', 'POST', { ...F, nome: 'Sem Saude', saude: '', escolha: 'dinheiro' }); assert.equal(ss.s, 201, 'saúde é opcional'); await (await import('../src/banco.js')).DB.prepare('DELETE FROM inscritos WHERE id=?').bind(ss.d.id).run();
  // ---- dinheiro e troca de forma ----
  assert.equal((await c('inscricao', 'POST', { ...F, nome: 'Sem Forma', escolha: '' })).s, 400);
  const np = prefs.length, dn = await c('inscricao', 'POST', { ...F, nome: 'Paga Dinheiro', escolha: 'dinheiro' }); assert.equal(dn.d.link, null); assert.equal(prefs.length, np); assert.equal((await c('inscricao/' + dn.d.id)).d.escolha, 'dinheiro');
  assert.match((await c(`inscricao/${dn.d.id}/escolher`, 'POST', { escolha: 'cartao' })).d.link, /^https/); assert.ok(prefs.at(-1).payment_methods.excluded_payment_types.some(p => p.id === 'bank_transfer'));
  await c(`inscricao/${dn.d.id}/escolher`, 'POST', { escolha: 'dinheiro' }); globalThis.dn = dn.d.id;
  const pub = await c('inscricao/' + id); assert.deepEqual(Object.keys(pub.d).sort(), ['nome', 'status', 'valor']);
  cai = true; assert.equal((await aviso(2)).s, 502, 'pede novo aviso'); const s2 = await c('inscricao', 'POST', { ...F, nome: 'Adulto Teste', nasc: '1990-01-01' }); assert.equal(s2.s, 201); assert.equal(s2.d.link, null); cai = false;
  assert.equal((await c('admin/entrar', 'POST', { senha: 'errada' })).s, 401);
  assert.equal((await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }, { origin: 'https://outro.site' })).s, 403);
  await c('admin/entrar', 'POST', { senha: 'errada2' });
  const l = await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }); assert.equal(l.s, 200); assert.match(l.h.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/); ck = l.h.get('set-cookie').split(';')[0];
  paga(3, s2.d.id, { payment_method_id: 'visa', payment_type_id: 'credit_card', installments: 3 });
  await c('admin/inscritos/' + globalThis.dn, 'PATCH', { status: 'Pago' }); assert.equal((await c('admin/inscritos')).d.inscritos.find(r => r.id === globalThis.dn).forma, 'Dinheiro'); await c('admin/inscritos/' + globalThis.dn, 'DELETE');
  assert.equal((await c('admin/conferir', 'POST')).d.conferidos, 1);
  const lista = async () => (await c('admin/inscritos')).d.inscritos; let x = (await lista()).find(r => r.id === s2.d.id); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Cartão 3x');
  pags[3].status = 'refunded'; await aviso(3); assert.equal((await lista()).find(r => r.id === s2.d.id).status, 'Devolvido');
  await c('admin/inscritos/' + id, 'PATCH', { ...F, nome: 'Nome Corrigido' }); x = (await lista()).find(r => r.id === id); assert.equal(x.nome, 'Nome Corrigido'); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Pix');
  assert.equal((await c('admin/inscritos/' + s2.d.id, 'DELETE')).s, 200); assert.equal((await lista()).length, 1);
  const g = ck; ck = 'sessao=9999999999999.' + '0'.repeat(64); assert.equal((await c('admin/inscritos')).s, 401); ck = g;
  if (process.env.TELAS) await (await import(process.env.TELAS)).default(B);
  ck = ''; for (let i = 0; i < 8; i++) await c('admin/entrar', 'POST', { senha: 'x' }); assert.equal((await c('admin/entrar', 'POST', { senha: 'x' })).s, 429);
  console.log('Tudo certo.');
} catch (e) { falhou = 1; console.error(e); } finally { w.close(); mp.close(); rmSync('.teste', { recursive: true, force: true }); process.exit(falhou || 0); }
