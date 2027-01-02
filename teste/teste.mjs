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
const api = await import('../api/index.js'), tipos = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', webp: 'image/webp', glb: 'model/gltf-binary', woff2: 'font/woff2' };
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
  r.writeHead(200, { ...cabs[u.pathname === '/' ? 0 : 1], 'content-type': tipos[f.split('.').pop()] || 'application/octet-stream' }); r.end(readFileSync(f)); }); }).listen(8788);
const B = 'http://127.0.0.1:8788'; let ck = '';
const c = async (rota, method = 'GET', b, h = {}) => { const r = await fetch(B + '/api/' + rota, { method, headers: { origin: B, cookie: ck, ...(b ? { 'content-type': 'application/json' } : {}), ...h }, body: b && JSON.stringify(b) }); return { s: r.status, d: await r.json(), h: r.headers }; };
const aviso = id => c('mp/aviso', 'POST', { type: 'payment', data: { id } });
const paga = (id, ref, o = {}) => { pags[id] = { id, external_reference: ref, status: 'approved', currency_id: 'BRL', transaction_amount: 151.5, payment_method_id: 'pix', payment_type_id: 'bank_transfer', ...o }; };
async function zera() { (await import('../src/banco.js')).DB.prepare('DELETE FROM tentativas').run(); }
const F = { nome: 'Jovem de Teste', idade: '16', fone: '(21) 99999-5555', resp: 'Mãe de Teste', resp_fone: '21999995556', aut: true, emerg: 'Tia', emerg_fone: '21999995557', saude: 'nenhum', escolha: 'pix' };
let falhou;
try {
  { const { DB } = await import('../src/banco.js'); await c('site'); await DB.prepare("DELETE FROM ajustes WHERE chave IN ('musica2','local2')").run();
    await DB.prepare("INSERT INTO ajustes VALUES ('site',?)").bind(JSON.stringify({ preco: 7, onde: 'Escola Municipal Professora Elizabeth Teixeira Fernandes', musica: 'Velha', youtube: 'https://www.youtube.com/watch?v=gNa42PJJ-m0' })).run(); const m = (await c('site')).d; assert.match(m.youtube, /px3ogMWZPZE/); assert.equal(m.musica, 'Nosso Coração Queima'); assert.equal(m.preco, 7, 'o resto fica igual'); assert.equal(m.onde, 'Escola Municipal Professora Elizabeth');
    await DB.prepare("DELETE FROM ajustes WHERE chave='site'").run(); }
  assert.equal((await c('admin/inscritos')).s, 401); assert.equal((await c('admin/ajustes')).s, 401); assert.equal((await c('admin/ajustes', 'POST', {})).s, 401);
  const antiga = /ANTIGAS = \['(\w+)'/.exec(readFileSync('src/sistema.js', 'utf8'))[1];
  await (await import('../src/banco.js')).DB.prepare('INSERT INTO ajustes VALUES (?,?)').bind('senha', JSON.stringify({ sal: antiga, hash: 'x', sessao: 'y' })).run();
  if (process.env.SENHA_INICIAL) { assert.equal((await c('admin/entrar', 'POST', { senha: process.env.SENHA_INICIAL + 'x' })).s, 401); assert.equal((await c('admin/entrar', 'POST', { senha: process.env.SENHA_INICIAL })).s, 200); assert.equal((await c('admin/entrar', 'POST', { senha: ' ' + process.env.SENHA_INICIAL.toUpperCase() })).s, 200); await zera(); }
  ck = (await c('admin/entrar', 'POST', { senha: 'recuperacao-123' })).h.get('set-cookie').split(';')[0];
  assert.equal((await c('admin/mercadopago', 'POST', { token: 'token-errado-que-nao-existe' })).s, 400);
  assert.match((await c('admin/mercadopago', 'POST', { token: 'APP_USR-12345678-abcd-abcd-abcd-1234567890ab' })).d.erro, /Public Key/); assert.match((await c('admin/mercadopago', 'POST', { token: '' })).d.erro, /vazio/);
  assert.equal((await c('inscricao', 'POST', F)).s, 503); assert.equal((await c('admin/inscritos')).d.inscritos.length, 0);
  assert.equal((await c('admin/mercadopago', 'POST', { token: 'TESTE_'.padEnd(30, 'x') })).d.conta, 'IGREJA');
  // O pagamento eletrônico usa apenas o Checkout Pro; dinheiro não gera cobrança.
  assert.equal((await c('admin/pagamento', 'POST', { modo: 'manual' })).s, 400);
  assert.equal((await c('admin/pagamento', 'POST', { modo: 'auto' })).s, 200);
  const antigaCfg = await import('../src/banco.js');
  await antigaCfg.DB.prepare("INSERT INTO ajustes VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor").bind('pag', JSON.stringify({ modo: 'manual', pix: 'antiga-chave', cartao: 'https://antigo.exemplo' })).run();
  assert.equal((await c('site')).d.online, true, 'conectar liga o automático');
  const aj = (await c('admin/ajustes')).d; assert.equal(aj.mp, 'IGREJA'); assert.ok(!JSON.stringify(aj).includes('TESTE_')); assert.ok(!('mp' in (await c('site')).d));
  assert.equal((await c('admin/ajustes', 'POST', { ...aj, youtube: 'javascript:alert(1)' })).s, 400);
  await c('admin/ajustes', 'POST', { ...aj, abertas: false }); assert.equal((await c('inscricao', 'POST', { nome: 'x' })).s, 403); await c('admin/ajustes', 'POST', aj);
  const velha = ck; const tr = await c('admin/senha', 'POST', { atual: 'recuperacao-123', nova: 'senha-de-teste-123' }); assert.equal(tr.s, 200); globalThis.ckA = tr.h.get('set-cookie').split(';')[0]; assert.equal((await c('admin/ajustes')).s, 401, 'trocar a senha derruba as sessões'); ck = '';
  await zera();
  assert.equal((await c('inscricao', 'POST', { ...F, aut: false })).s, 400);
  assert.equal((await c('inscricao', 'POST', { ...F, idade: '0' })).s, 400); assert.equal((await c('inscricao', 'POST', { ...F, idade: 'abc' })).s, 400); assert.equal((await c('inscricao', 'POST', { ...F, idade: '17', aut: false })).s, 400, 'menor precisa de autorização');
  const a = await c('inscricao', 'POST', F); assert.equal(a.s, 201); assert.match(a.d.link, /^https:/); const id = a.d.id;
  assert.equal(prefs[0].items[0].unit_price, 151.5); assert.equal(prefs[0].payment_methods.default_payment_method_id, 'pix'); assert.equal(prefs[0].external_reference, id); assert.ok(!('purpose' in prefs[0]), 'não exigir conta Mercado Pago'); assert.ok(prefs[0].notification_url.endsWith('/api/mp/aviso')); assert.deepEqual(prefs[0].payment_methods.excluded_payment_types, [{ id: 'ticket' }], 'nenhuma forma escondida');
  assert.equal((await c('inscricao', 'POST', F)).d.id, id, 'repetir a ficha não duplica'); assert.equal(prefs.length, 1);
  const st = async i => (await c('inscricao/' + i)).d.status;
  paga(1, id, { transaction_amount: 1 }); await aviso(1); assert.equal(await st(id), 'Pendente', 'valor menor não vale'); paga(4, id, { transaction_amount: 150 }); await aviso(4); assert.equal(await st(id), 'Pendente', 'valor diferente não vale'); delete pags[4];
  assert.equal((await aviso(999)).s, 200); assert.equal(await st(id), 'Pendente', 'aviso falso não vale');
  delete pags[1]; paga(2, id); await aviso(2); assert.equal(await st(id), 'Pago');
  assert.equal((await c('inscricao', 'POST', F)).s, 409); assert.equal((await c(`inscricao/${id}/escolher`, 'POST', { escolha: 'pix' })).s, 409);
  const ss = await c('inscricao', 'POST', { ...F, nome: 'Sem Saude', saude: '', escolha: 'dinheiro' }); assert.equal(ss.s, 201, 'saúde é opcional'); await (await import('../src/banco.js')).DB.prepare('DELETE FROM inscritos WHERE id=?').bind(ss.d.id).run();
  { const v = { ...F, nome: 'Ficha Antiga', nasc: '1999-03-22' }; delete v.idade; const a1 = await c('inscricao', 'POST', v); assert.equal(a1.s, 201, 'página antiga aberta ainda funciona'); assert.equal((await c('inscricao', 'POST', { ...F, nome: 'Ficha Antiga', idade: '27' })).d.id, a1.d.id, 'trocar data por idade não duplica'); await (await import('../src/banco.js')).DB.prepare('DELETE FROM inscritos WHERE id=?').bind(a1.d.id).run(); }
  // ---- camisetas: agora são com a Noemi; pedidos antigos ainda podem ser cancelados ----
  { const X = { ...F, nome: 'Com Camiseta' }, { DB } = await import('../src/banco.js'), linha = i => DB.prepare('SELECT * FROM inscritos WHERE id=?').bind(i).first(), antigo = i => DB.prepare("UPDATE inscritos SET camisa='2 M, 1 G',camisa_total=147,base=297,valor=300 WHERE id=?").bind(i).run();
    assert.match((await c('inscricao', 'POST', { ...X, camisas: { M: 1 }, total: 199 })).d.erro, /Noemi/); assert.equal((await c('inscricao', 'POST', { ...X, total: 150 })).s, 409, 'total errado');
    const k = await c('inscricao', 'POST', { ...X, total: 151.5 }); assert.equal(k.s, 201);
    await antigo(k.d.id); assert.equal((await c('inscricao/' + k.d.id)).d.camisa, '2 M, 1 G'); assert.equal((await c(`inscricao/${k.d.id}/sem-camiseta`, 'POST')).d.valor, 151.5);
    await antigo(k.d.id); assert.equal((await c('inscricao', 'POST', { ...X, total: 151.5 })).d.id, k.d.id); let z = await linha(k.d.id); assert.equal(z.valor, 151.5); assert.equal(z.camisa, null); assert.equal(z.status, 'Pendente');
    paga(50, k.d.id, { transaction_amount: 297 }); await aviso(50); assert.ok((await linha(k.d.id)).avisou, 'link antigo pago vai para conferir');
    paga(51, k.d.id); await aviso(51); assert.equal((await linha(k.d.id)).status, 'Pago'); assert.equal((await c(`inscricao/${k.d.id}/sem-camiseta`, 'POST')).s, 409, 'pago não muda');
    delete pags[50]; delete pags[51]; await DB.prepare('DELETE FROM inscritos WHERE id=?').bind(k.d.id).run(); await zera(); }
  // ---- taxa repassada: cada forma tem seu valor ----
  { const { DB } = await import('../src/banco.js'), linha = i => DB.prepare('SELECT * FROM inscritos WHERE id=?').bind(i).first(), X = { ...F, nome: 'Troca Forma' };
    assert.deepEqual((await c('site')).d.valores, { pix: 151.5, cartao: 157.9, dinheiro: 150 });
    assert.ok(150 <= 151.5 * (1 - .0099) && 150 <= 157.9 * (1 - .0498), 'a igreja recebe o valor cheio');
    assert.match((await c('inscricao', 'POST', { ...X, escolha: 'online', total: 150 })).d.erro, /Recarregue/);
    const k = await c('inscricao', 'POST', { ...X, escolha: 'cartao', total: 157.9 }); assert.equal(k.s, 201); assert.equal(prefs.at(-1).items[0].unit_price, 157.9); assert.ok(!('default_payment_method_id' in prefs.at(-1).payment_methods));
    const esc = async e => (await c(`inscricao/${k.d.id}/escolher`, 'POST', { escolha: e })).d;
    let n = prefs.length, z = await esc('cartao'); assert.equal(prefs.length, n, 'mesmo link'); z = await esc('pix'); assert.equal(z.valor, 151.5); assert.equal(prefs.at(-1).items[0].unit_price, 151.5); z = await esc('dinheiro'); assert.equal(z.valor, 150); assert.equal(z.link, null); assert.equal((await linha(k.d.id)).link, null);
    z = await esc('cartao'); assert.equal(z.valor, 157.9, 'a taxa não acumula'); assert.equal((await esc('online')).erro !== undefined, true);
    await DB.prepare("UPDATE inscritos SET escolha='online',base=NULL,valor=150 WHERE id=?").bind(k.d.id).run(); assert.deepEqual((await c('inscricao/' + k.d.id)).d.valores, { pix: 151.5, cartao: 157.9, dinheiro: 150 }); assert.equal((await esc('pix')).valor, 151.5, 'quem se inscreveu antes');
    paga(60, k.d.id, { payment_method_id: 'visa', payment_type_id: 'credit_card', installments: 2 }); await aviso(60); assert.equal((await linha(k.d.id)).status, 'Pago'); delete pags[60];
    await DB.prepare('DELETE FROM inscritos WHERE id=?').bind(k.d.id).run(); await zera(); }
  // ---- dinheiro e troca de forma ----
  assert.equal((await c('inscricao', 'POST', { ...F, nome: 'Sem Forma', escolha: '' })).s, 400);
  const np = prefs.length, dn = await c('inscricao', 'POST', { ...F, nome: 'Paga Dinheiro', escolha: 'dinheiro' }); assert.equal(dn.d.link, null); assert.equal(prefs.length, np); assert.equal((await c('inscricao/' + dn.d.id)).d.escolha, 'dinheiro');
  assert.equal(await st(dn.d.id), 'Pendente');
  assert.match((await c(`inscricao/${dn.d.id}/escolher`, 'POST', { escolha: 'cartao' })).d.link, /^https/);
  await c(`inscricao/${dn.d.id}/escolher`, 'POST', { escolha: 'dinheiro' }); globalThis.dn = dn.d.id;
  const pub = await c('inscricao/' + id); assert.deepEqual(Object.keys(pub.d).sort(), ['nome', 'status', 'valor']);
  cai = true; assert.equal((await aviso(2)).s, 502, 'pede novo aviso'); const s2 = await c('inscricao', 'POST', { ...F, nome: 'Adulto Teste', idade: '36' }); assert.equal(s2.s, 201); assert.equal(s2.d.link, null); cai = false;
  assert.equal((await c('admin/entrar', 'POST', { senha: 'errada' })).s, 401);
  assert.equal((await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }, { origin: 'https://outro.site' })).s, 403);
  await c('admin/entrar', 'POST', { senha: 'errada2' });
  const l = await c('admin/entrar', 'POST', { senha: 'senha-de-teste-123' }); assert.equal(l.s, 200); assert.match(l.h.get('set-cookie'), /HttpOnly; Secure; SameSite=Strict/); ck = l.h.get('set-cookie').split(';')[0];
  paga(3, s2.d.id, { payment_method_id: 'visa', payment_type_id: 'credit_card', installments: 3, transaction_amount: 151.5 });
  assert.equal((await c('admin/inscritos')).d.inscritos.find(r=>r.id===globalThis.dn).status,'Pendente');
  await c('admin/inscritos/' + globalThis.dn, 'PATCH', { status: 'Pago' }); assert.equal((await c('admin/inscritos')).d.inscritos.find(r => r.id === globalThis.dn).forma, 'Dinheiro'); assert.equal(await st(globalThis.dn),'Pago'); console.log('Dinheiro: pendente sem cobrança, depois Pago pela equipe'); await c('admin/inscritos/' + globalThis.dn, 'DELETE');
  assert.equal((await c('admin/conferir', 'POST')).d.conferidos, 1);
  const lista = async () => (await c('admin/inscritos')).d.inscritos; let x = (await lista()).find(r => r.id === s2.d.id); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Cartão 3x');
  pags[3].status = 'refunded'; await aviso(3); assert.equal((await lista()).find(r => r.id === s2.d.id).status, 'Devolvido');
  await c('admin/inscritos/' + id, 'PATCH', { ...F, nome: 'Nome Corrigido' }); x = (await lista()).find(r => r.id === id); assert.equal(x.nome, 'Nome Corrigido'); assert.equal(x.status, 'Pago'); assert.equal(x.forma, 'Pix');
  assert.equal((await c('admin/inscritos/' + s2.d.id, 'DELETE')).s, 200); assert.equal((await lista()).length, 1);
  { const aj2 = (await c('admin/ajustes')).d; assert.equal((await c('admin/ajustes', 'POST', { ...aj2, taxa_cartao: 50 })).s, 400); await c('admin/ajustes', 'POST', { ...aj2, taxa_pix: 0, taxa_cartao: 3.98 }); assert.deepEqual((await c('site')).d.valores, { pix: 150, cartao: 156.3, dinheiro: 150 }); await c('admin/ajustes', 'POST', aj2);
    const n = (await c('admin/inscritos', 'POST', { ...F, nome: 'A Mao', escolha: 'dinheiro', status: 'Pendente' })).d.id, v = async () => (await lista()).find(r => r.id === n).valor; assert.equal(await v(), 150); await c('admin/inscritos/' + n, 'PATCH', { ...F, nome: 'A Mao', escolha: 'cartao' }); assert.equal(await v(), 157.9); await c('admin/inscritos/' + n, 'PATCH', { ...F, nome: 'A Mao', escolha: 'dinheiro' }); assert.equal(await v(), 150); await c('admin/inscritos/' + n, 'DELETE'); }
  const g = ck; ck = 'sessao=9999999999999.' + '0'.repeat(64); assert.equal((await c('admin/inscritos')).s, 401); ck = g;
  if (process.env.TELAS) await (await import(process.env.TELAS)).default(B);
  ck = ''; for (let i = 0; i < 8; i++) await c('admin/entrar', 'POST', { senha: 'x' }); assert.equal((await c('admin/entrar', 'POST', { senha: 'x' })).s, 429);
  console.log('Tudo certo.');
} catch (e) { falhou = 1; console.error(e); } finally { w.close(); mp.close(); rmSync('.teste', { recursive: true, force: true }); process.exit(falhou || 0); }
