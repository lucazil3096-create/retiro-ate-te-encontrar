import { chavePix, codigoPix, idPix } from './pix.js';
const enc = new TextEncoder();
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
class Erro extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
// Senha inicial do painel, embaralhada: não dá para ler a senha a partir daqui. Vale até ser trocada no painel.
const INICIAL = { sal: '6c8fcaa6a9239c9d5de7721ad1ae2e9253b364741836ffb176ff137032d9dd99', hash: 'b37e6df7c0a17055d2bc6b2617b2ee318bcb23f8801e9ffbd8534c343dca75ae' };
// Senhas iniciais anteriores: se alguma ficou guardada no banco, deixa de valer.
const ANTIGAS = ['f2d40981d6efe4d2f1955f5a7d56c61b73d0bdfe5908c79ea1cbf9f498e5fb09', '78e0637c070657405ba4a37287e439951330f0e9a95c71505bccd8b467a409f1'];
// O que o painel pode mudar, com o valor inicial.
const PADRAO = { preco: 150, parcelas: 12, quando: '6 a 9 de fevereiro de 2027', onde: 'Escola Municipal Professora Elizabeth Teixeira Fernandes', musica: 'Até Te Encontrar', youtube: 'https://www.youtube.com/watch?v=gNa42PJJ-m0', abertas: true };
const PAG = { modo: 'manual', pix: '', nome: '', cidade: '', cartao: '', whats: '' };
const preco = env => env.cfg.preco;
// Como a pessoa vai pagar.
const ESCOLHAS = { pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
const STATUS = ['Pendente', 'Pago', 'Devolvido'];
const UUID = /^[0-9a-f-]{36}$/;

let tabelas;
const prepara = env => tabelas ??= env.DB.batch([
  env.DB.prepare(`CREATE TABLE IF NOT EXISTS inscritos (
    id TEXT PRIMARY KEY, criado INTEGER NOT NULL, nome TEXT NOT NULL, nasc TEXT NOT NULL, fone TEXT NOT NULL,
    resp TEXT NOT NULL DEFAULT '', resp_fone TEXT NOT NULL DEFAULT '', aut INTEGER NOT NULL DEFAULT 0,
    emerg TEXT NOT NULL DEFAULT '', emerg_fone TEXT NOT NULL DEFAULT '', saude TEXT NOT NULL DEFAULT '',
    valor REAL NOT NULL, status TEXT NOT NULL DEFAULT 'Pendente', forma TEXT NOT NULL DEFAULT '',
    pagamento_id TEXT, pago_em INTEGER, link TEXT, conferido INTEGER NOT NULL DEFAULT 0)`),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS tentativas (chave TEXT NOT NULL, quando INTEGER NOT NULL)'),
  env.DB.prepare('CREATE TABLE IF NOT EXISTS ajustes (chave TEXT PRIMARY KEY, valor TEXT NOT NULL)'),
  env.DB.prepare('CREATE INDEX IF NOT EXISTS i_tent ON tentativas (chave, quando)'),
]).then(async () => {
  // Colunas criadas depois da primeira versão.
  const l = (await env.DB.prepare('PRAGMA table_info(inscritos)').all()).results;
  for (const [c, t] of [['avisou', 'INTEGER'], ['pix', 'TEXT'], ['pix_expira', 'INTEGER'], ['escolha', "TEXT NOT NULL DEFAULT ''"]])
    if (!l.some(x => x.name === c)) await env.DB.prepare(`ALTER TABLE inscritos ADD COLUMN ${c} ${t}`).run().catch(e => { if (!/duplicate/i.test(e.message)) throw e; });
}).catch(e => { tabelas = undefined; throw e; });

// ---------- ajustes ----------
async function carregaAjustes(env) {
  const o = {}; for (const l of (await env.DB.prepare('SELECT chave, valor FROM ajustes').all()).results) try { o[l.chave] = JSON.parse(l.valor); } catch {}
  if (o.senha && ANTIGAS.includes(o.senha.sal)) delete o.senha;
  env.cfg = { ...PADRAO, ...o.site }; env.pag = { ...PAG, ...o.pag }; env.seg = o; env.MP_ACCESS_TOKEN = o.mp?.token || env.MP_ACCESS_TOKEN;
  // Com o Mercado Pago conectado e nenhuma chave Pix ou link próprio, só o automático faz sentido.
  if (env.MP_ACCESS_TOKEN && !env.pag.pix && !env.pag.cartao) env.pag.modo = 'auto';
}
const grava = (env, k, v) => env.DB.prepare('INSERT INTO ajustes VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor').bind(k, JSON.stringify(v)).run();
function validaSite(b) {
  const c = { preco: Math.round(+b.preco * 100) / 100, parcelas: Math.round(+b.parcelas), quando: txt(b.quando, 80), onde: txt(b.onde, 160), musica: txt(b.musica, 80), youtube: txt(b.youtube, 200), abertas: b.abertas === true };
  if (!(c.preco >= 1 && c.preco <= 10000)) throw new Erro('Confira o valor da inscrição.');
  if (!(c.parcelas >= 1 && c.parcelas <= 12)) throw new Erro('As parcelas vão de 1 a 12.');
  if (!c.quando || !c.onde) throw new Erro('Preencha a data e o local.');
  if (c.youtube && !/^https:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//.test(c.youtube)) throw new Erro('Cole um link do YouTube que comece com https.');
  return c;
}

function validaPag(b, env) {
  const c = { modo: b.modo === 'auto' ? 'auto' : 'manual', pix: txt(b.pix, 80), nome: txt(b.nome, 60), cidade: txt(b.cidade, 40), cartao: txt(b.cartao, 400), whats: txt(b.whats, 25).replace(/\D/g, '') };
  if (c.modo === 'auto' && !env.MP_ACCESS_TOKEN) throw new Erro('Para o automático, conecte antes o Mercado Pago.');
  if (c.pix) {
    c.pix = chavePix(c.pix); if (!c.pix) throw new Erro('Confira a chave Pix. Se for celular, comece com +55.');
    if (!/[a-z]/i.test(c.nome) || !/[a-z]/i.test(c.cidade)) throw new Erro('Preencha o nome e a cidade de quem recebe o Pix.');
  }
  if (c.cartao && !(/^https:\/\/[^\s"'<>]+$/.test(c.cartao))) throw new Erro('O link do cartão precisa começar com https://');
  if (c.whats) { if (c.whats.length === 10 || c.whats.length === 11) c.whats = '55' + c.whats; if (!/^55\d{10,11}$/.test(c.whats)) throw new Erro('Escreva o WhatsApp com DDD.'); }
  return c;
}

// ---------- limites de uso ----------
async function limita(env, req, tipo, max, minutos) {
  const chave = tipo + ':' + ((req.headers.get('x-real-ip') || 'local')), agora = Date.now();
  const r = await env.DB.prepare('SELECT COUNT(*) n FROM tentativas WHERE chave=? AND quando>?').bind(chave, agora - minutos * 6e4).first();
  if (r.n >= max) throw new Erro('Muitas tentativas. Espere alguns minutos e tente de novo.', 429);
  await env.DB.batch([
    env.DB.prepare('INSERT INTO tentativas VALUES (?,?)').bind(chave, agora),
    env.DB.prepare('DELETE FROM tentativas WHERE quando<?').bind(agora - 864e5)]);
}

// ---------- dados ----------
async function corpo(req) {
  if (!(req.headers.get('content-type') || '').startsWith('application/json')) throw new Erro('Formato inválido.', 415);
  const t = await req.text();
  if (t.length > 10000) throw new Erro('Dados grandes demais.', 413);
  try { const o = JSON.parse(t); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch {}
  throw new Erro('Formato inválido.');
}
const txt = (v, n) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n);
const foneOk = f => { const n = f.replace(/\D/g, '').length; return n >= 10 && n <= 15; };
function idade(iso) { // no primeiro dia do retiro
  const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso); if (!m) return null;
  const d = new Date(iso + 'T00:00:00Z'); if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) return null;
  return 2027 - +m[1] - (m[2] + m[3] > '0206' ? 1 : 0);
}
function ficha(b, admin) {
  const f = { nome: txt(b.nome, 120), nasc: txt(b.nasc, 10), fone: txt(b.fone, 25), resp: txt(b.resp, 120), resp_fone: txt(b.resp_fone, 25), aut: b.aut === true ? 1 : 0, emerg: txt(b.emerg, 120), emerg_fone: txt(b.emerg_fone, 25), saude: txt(b.saude, 500), escolha: Object.hasOwn(ESCOLHAS, b.escolha) ? b.escolha : '' };
  const i = idade(f.nasc);
  if (!f.nome) throw new Erro('Escreva o nome.');
  if (i === null || i < 0 || i > 110) throw new Erro('Confira a data de nascimento.');
  if (admin) return f;
  if (!f.nome.includes(' ')) throw new Erro('Escreva o nome completo.');
  if (!foneOk(f.fone)) throw new Erro('Escreva o WhatsApp com DDD.');
  if (i < 18) { if (!f.resp || !foneOk(f.resp_fone) || !f.aut) throw new Erro('Preencha os dados e a autorização do responsável.'); }
  else { f.resp = ''; f.resp_fone = ''; f.aut = 0; }
  if (!f.emerg || !foneOk(f.emerg_fone)) throw new Erro('Preencha o contato de emergência.');
  if (!f.escolha) throw new Erro('Escolha a forma de pagamento.');
  return f;
}
const COLS = ['nome', 'nasc', 'fone', 'resp', 'resp_fone', 'aut', 'emerg', 'emerg_fone', 'saude', 'escolha'];
const pelaEquipe = e => e === 'dinheiro' ? 'Dinheiro' : e ? ESCOLHAS[e] + ', conferido pela equipe' : 'Marcado pela equipe';
const pega = (env, id) => UUID.test(id) ? env.DB.prepare('SELECT * FROM inscritos WHERE id=?').bind(id).first() : null;

// ---------- Mercado Pago ----------
async function mp(env, caminho, opt = {}) {
  if (!env.MP_ACCESS_TOKEN) throw new Erro('O pagamento ainda não foi configurado.', 503);
  const r = await fetch((env.MP_API || 'https://api.mercadopago.com') + caminho, { ...opt, signal: AbortSignal.timeout(15000), headers: { authorization: 'Bearer ' + env.MP_ACCESS_TOKEN, 'content-type': 'application/json', ...opt.headers } });
  if (!r.ok) { const t = (await r.text()).slice(0, 400), c = caminho.split('?')[0]; console.error('Mercado Pago', c, r.status, t);
    const chave = /13253|without key enabled/i.test(t);
    // Guarda o último erro para a equipe ver no painel.
    if (opt.method === 'POST') await grava(env, 'erro', { quando: Date.now(), texto: chave ? 'A conta que recebe precisa cadastrar uma chave Pix no Mercado Pago.' : 'Código ' + r.status + ' em ' + (c === '/v1/payments' ? 'Pix' : 'cartão') + ': ' + t }).catch(() => {});
    throw new Erro(chave ? 'O Pix ainda não foi liberado na conta que recebe. Avise a equipe.' : 'O Mercado Pago não aceitou o pagamento agora. Tente de novo ou avise a equipe.', 502); }
  return r.json();
}
async function linkDe(env, r, origem) {
  // O Mercado Pago precisa do endereço principal: os de prévia da Vercel são fechados.
  if (env.VERCEL_PROJECT_PRODUCTION_URL) origem = 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL;
  if (r.link) return r.link;
  const volta = origem + '/obrigado?id=' + r.id;
  const p = await mp(env, '/checkout/preferences', { method: 'POST', headers: { 'x-idempotency-key': crypto.randomUUID() }, body: JSON.stringify({
    items: [{ id: 'retiro-2027', title: 'Inscrição no retiro Até Te Encontrar', quantity: 1, currency_id: 'BRL', unit_price: r.valor }],
    external_reference: r.id,
    notification_url: origem + '/api/mp/aviso',
    back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved',
    // Só a forma escolhida. Boleto fica sempre fora, porque demora para confirmar.
    payment_methods: { installments: Math.min(12, Math.max(1, env.cfg.parcelas)), excluded_payment_types: (r.escolha === 'pix' ? ['ticket', 'credit_card', 'debit_card', 'prepaid_card'] : r.escolha === 'cartao' ? ['ticket', 'bank_transfer'] : ['ticket']).map(id => ({ id })) },
  }) });
  if (!/^https:\/\//.test(p.init_point || '')) throw new Erro('O Mercado Pago não devolveu o link.', 502);
  await env.DB.prepare('UPDATE inscritos SET link=? WHERE id=?').bind(p.init_point, r.id).run();
  return p.init_point;
}
// Pix gerado pela API, para pagar dentro do próprio site. O código vale 24 horas e é reaproveitado.
async function pixDe(env, r, origem) {
  if (r.pix && r.pix_expira > Date.now() + 6e5) return r.pix;
  if (env.VERCEL_PROJECT_PRODUCTION_URL) origem = 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL;
  const fim = Date.now() + 864e5, p = await mp(env, '/v1/payments', { method: 'POST', headers: { 'x-idempotency-key': crypto.randomUUID() }, body: JSON.stringify({
    transaction_amount: r.valor, payment_method_id: 'pix', description: 'Inscrição no retiro Até Te Encontrar', external_reference: r.id,
    notification_url: origem + '/api/mp/aviso', date_of_expiration: new Date(fim).toISOString().replace('Z', '+00:00'),
    // A API exige um e-mail de quem paga, e a ficha não pede. Este só identifica a inscrição.
    payer: { email: 'inscrito.' + r.id.slice(0, 8) + '@' + new URL(origem).hostname, first_name: r.nome.split(' ')[0], last_name: r.nome.split(' ').slice(1).join(' ') || r.nome },
  }) });
  const codigo = p.point_of_interaction?.transaction_data?.qr_code;
  if (!codigo) throw new Erro('O Mercado Pago não devolveu o Pix. Tente de novo.', 502);
  r.pix = codigo; r.pix_expira = fim;
  await env.DB.prepare('UPDATE inscritos SET pix=?, pix_expira=? WHERE id=?').bind(codigo, fim, r.id).run();
  if (env.seg.erro) await env.DB.prepare("DELETE FROM ajustes WHERE chave='erro'").run();
  return codigo;
}
// Deixa pronto o pagamento da forma escolhida: código Pix no site ou link do cartão.
const prontoDe = async (env, r, origem, pagina) => r.escolha === 'pix' ? { pix: await pixDe(env, r, origem), link: null } : { link: env.seg.mp?.publica && !pagina ? null : await linkDe(env, r, origem) };
// Cartão digitado no formulário do próprio Mercado Pago. Aqui só chega um token de uso único, nunca o número.
const RECUSA = { cc_rejected_insufficient_amount: 'O cartão não tem limite suficiente.', cc_rejected_bad_filled_security_code: 'Confira o código de segurança do cartão.', cc_rejected_bad_filled_date: 'Confira a validade do cartão.', cc_rejected_bad_filled_card_number: 'Confira o número do cartão.', cc_rejected_bad_filled_other: 'Confira os dados do cartão.', cc_rejected_call_for_authorize: 'O banco pediu autorização. Ligue para ele, libere a compra e tente de novo.', cc_rejected_card_disabled: 'Este cartão precisa ser ativado no banco.', cc_rejected_duplicated_payment: 'Este pagamento já foi feito há pouco. Espere um minuto antes de tentar de novo.', cc_rejected_max_attempts: 'Muitas tentativas com este cartão. Use outro.', cc_rejected_invalid_installments: 'Este cartão não aceita esse número de parcelas.' };
async function pagaCartao(env, r, b, origem) {
  if (env.VERCEL_PROJECT_PRODUCTION_URL) origem = 'https://' + env.VERCEL_PROJECT_PRODUCTION_URL;
  const token = txt(b.token, 100), metodo = txt(b.payment_method_id, 40), n = Math.round(+b.installments), email = txt(b.payer?.email, 120), doc = b.payer?.identification || {};
  if (!/^[\w-]{10,}$/.test(token) || !/^\w+$/.test(metodo) || !(n >= 1 && n <= env.cfg.parcelas) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Erro('Confira os dados do cartão.');
  const p = await mp(env, '/v1/payments', { method: 'POST', headers: { 'x-idempotency-key': token }, body: JSON.stringify({
    transaction_amount: r.valor, token, installments: n, payment_method_id: metodo, ...(b.issuer_id ? { issuer_id: txt(String(b.issuer_id), 20) } : {}),
    description: 'Inscrição no retiro Até Te Encontrar', external_reference: r.id, notification_url: origem + '/api/mp/aviso',
    payer: { email, ...(doc.number ? { identification: { type: txt(doc.type, 10), number: txt(String(doc.number), 20) } } : {}) },
  }) });
  await aplica(env, p);
  if (p.status === 'approved') return { status: 'Pago' };
  if (['in_process', 'pending', 'authorized'].includes(p.status)) return { status: 'Analise' };
  throw new Erro(RECUSA[p.status_detail] || 'O cartão foi recusado. Tente outro cartão ou pague com Pix.', 402);
}
const nomeForma = p => p.payment_method_id === 'pix' ? 'Pix' : p.payment_type_id === 'credit_card' ? 'Cartão ' + (p.installments || 1) + 'x' : p.payment_type_id === 'debit_card' ? 'Cartão de débito' : 'Mercado Pago';
// p sempre vem da API do Mercado Pago, nunca do navegador ou do aviso.
async function aplica(env, p) {
  const id = String(p.external_reference || ''), r = await pega(env, id); if (!r) return;
  const pid = String(p.id);
  if (p.status === 'approved') {
    if (p.currency_id !== 'BRL' || !(+p.transaction_amount >= r.valor)) return console.error('Pagamento com valor diferente', pid);
    await env.DB.prepare("UPDATE inscritos SET status='Pago', forma=?, pagamento_id=?, pago_em=? WHERE id=? AND (pagamento_id IS NULL OR status<>'Pago')").bind(nomeForma(p), pid, Date.parse(p.date_approved) || Date.now(), id).run();
  } else if (['refunded', 'charged_back', 'cancelled'].includes(p.status))
    await env.DB.prepare("UPDATE inscritos SET status='Devolvido' WHERE id=? AND pagamento_id=?").bind(id, pid).run();
}
async function confere(env, id) {
  const s = await mp(env, '/v1/payments/search?sort=date_created&criteria=desc&external_reference=' + encodeURIComponent(id));
  // Do mais antigo para o mais novo, com o aprovado por último.
  const l = (s.results || []).filter(p => p.external_reference === id).reverse().sort((a, b) => (a.status === 'approved') - (b.status === 'approved'));
  for (const p of l) await aplica(env, p);
}

// ---------- login do admin ----------
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
async function hmac(chave, t) { const k = await crypto.subtle.importKey('raw', enc.encode(chave), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return hex(await crypto.subtle.sign('HMAC', k, enc.encode(t))); }
const igual = (a, b) => { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return !d; };
const alea = () => hex(crypto.getRandomValues(new Uint8Array(32)));
// Espaço, acento e maiúscula não fazem diferença na senha.
const simples = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f\s]/g, '').toLowerCase();
async function embaralha(senha, sal) { senha = simples(senha); const k = await crypto.subtle.importKey('raw', enc.encode(senha), 'PBKDF2', false, ['deriveBits']); return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(sal), iterations: 210000 }, k, 256)); }
async function criaSenha(env, senha) {
  if (typeof senha !== 'string' || simples(senha).length < 10 || senha.length > 200) throw new Erro('A senha precisa ter pelo menos 10 caracteres.');
  const sal = alea(); env.seg.senha = { sal, hash: await embaralha(senha, sal), sessao: alea() }; await grava(env, 'senha', env.seg.senha);
}
// ADMIN_SENHA na Vercel é opcional: serve para entrar se a senha do painel for esquecida.
async function confereSenha(env, senha) {
  const s = String(senha || '').slice(0, 200), r = env.ADMIN_SENHA || '';
  if (r.length >= 10 && igual(await hmac('x', s), await hmac('x', r))) return true;
  const g = env.seg.senha || INICIAL; return igual(await embaralha(s, g.sal), g.hash);
}
const cookie = (v, seg) => `sessao=${v}; Path=/api/admin; HttpOnly; Secure; SameSite=Strict; Max-Age=${seg}`;
async function logado(env, req) {
  const m = /(?:^|;\s*)sessao=(\d+)\.([0-9a-f]{64})/.exec(req.headers.get('cookie') || '');
  return !!m && !!env.seg.senha && +m[1] > Date.now() && igual(m[2], await hmac(env.seg.senha.sessao, 'sessao.' + m[1]));
}

async function admin(req, env, url, rota) {
  const met = req.method;
  if (met !== 'GET' && req.headers.get('origin') !== url.origin) throw new Erro('Origem inválida.', 403);
  const sessao = async () => { const fim = Date.now() + 432e5; return json({ ok: true }, 200, { 'set-cookie': cookie(fim + '.' + await hmac(env.seg.senha.sessao, 'sessao.' + fim), 43200) }); };
  if (rota === 'entrar' && met === 'POST') {
    const b = await corpo(req); await limita(env, req, 'login', 8, 15);
    if (!await confereSenha(env, b.senha)) throw new Erro('Senha errada.', 401);
    if (!env.seg.senha) await grava(env, 'senha', env.seg.senha = { ...INICIAL, sessao: alea() });
    return sessao();
  }
  if (rota === 'sair' && met === 'POST') return json({ ok: true }, 200, { 'set-cookie': cookie('', 0) });
  if (!await logado(env, req)) throw new Erro('Entre com a senha.', 401);
  if (rota === 'ajustes' && met === 'GET') return json({ ...env.cfg, cartao: !!env.seg.mp?.publica, mp: env.seg.mp ? env.seg.mp.conta : env.MP_ACCESS_TOKEN ? 'configurado na Vercel' : null, erro: env.seg.erro || null });
  if (rota === 'ajustes' && met === 'POST') { await grava(env, 'site', validaSite(await corpo(req))); return json({ ok: true }); }
  if (rota === 'pagamento' && met === 'GET') return json(env.pag);
  if (rota === 'pagamento' && met === 'POST') { const p = validaPag(await corpo(req), env); await grava(env, 'pag', p); return json(p); }
  if (rota === 'mercadopago' && met === 'POST') {
    // Aceita as duas chaves em qualquer ordem: o formato diz qual é qual.
    const b = await corpo(req), cru = [b.token, b.publica].map(v => String(v || '').slice(0, 1000).replace(/\s+/g, '')).filter(Boolean), PUB = /^(APP_USR|TEST)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
    if (!cru.length) throw new Erro('O campo está vazio. Cole as chaves e toque em Conectar.');
    const publica = cru.find(v => PUB.test(v)) || env.seg.mp?.publica || '', token = cru.find(v => !PUB.test(v)) || '';
    if (!token) {
      if (!env.seg.mp?.token) throw new Erro('Essa é a Public Key. Falta a outra, a Access Token, que é mais comprida.');
      await grava(env, 'mp', { ...env.seg.mp, publica }); return json({ conta: env.seg.mp.conta, cartao: true });
    }
    if (!/^[A-Za-z0-9_-]{20,}$/.test(token)) throw new Erro('Isso não parece um Access Token. Ele começa com APP_USR e é bem comprido.');
    const le = c => fetch((env.MP_API || 'https://api.mercadopago.com') + c, { headers: { authorization: 'Bearer ' + token }, signal: AbortSignal.timeout(15000) }).catch(() => null);
    const t = await le('/users/me'); let conta = '';
    if (t?.ok) { const u = await t.json(); conta = txt([u.nickname, u.email].filter(Boolean).join(', '), 200) || 'conta ' + u.id; }
    else {
      // Alguns tokens não leem os dados da conta, mas leem os pagamentos, que é o que o site usa.
      const p = await le('/v1/payments/search?limit=1');
      if (!t && !p) throw new Erro('O Mercado Pago não respondeu. Tente de novo em um minuto.', 502);
      if (!p?.ok) { console.error('Token recusado', t?.status, p?.status); throw new Erro('O Mercado Pago recusou este token (código ' + (p?.status || t?.status) + '). Confira se as credenciais de produção foram ativadas e copie de novo.'); }
      conta = 'conta ' + (/-(\d+)$/.exec(token)?.[1] || 'conectada');
    }
    await grava(env, 'mp', { token, conta, publica }); await grava(env, 'pag', { ...env.pag, modo: 'auto' });
    // Links já criados pertencem à conta anterior.
    await env.DB.prepare("UPDATE inscritos SET link=NULL, pix=NULL WHERE status='Pendente'").run();
    return json({ conta, cartao: !!publica });
  }
  if (rota === 'senha' && met === 'POST') { const b = await corpo(req); await limita(env, req, 'login', 8, 15); if (!await confereSenha(env, b.atual)) throw new Erro('A senha atual está errada.', 400); await criaSenha(env, b.nova); return sessao(); }
  if (rota === 'inscritos' && met === 'GET')
    return json({ preco: preco(env), inscritos: (await env.DB.prepare('SELECT id,criado,nome,nasc,fone,resp,resp_fone,aut,emerg,emerg_fone,saude,valor,status,forma,pagamento_id,pago_em,avisou,escolha FROM inscritos').all()).results });
  if (rota === 'inscritos' && met === 'POST') {
    const b = await corpo(req), f = ficha(b, true), st = STATUS.includes(b.status) ? b.status : 'Pendente', id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO inscritos (id,criado,valor,status,forma,${COLS}) VALUES (?,?,?,?,?,${COLS.map(() => '?')})`).bind(id, Date.now(), preco(env), st, st === 'Pago' ? pelaEquipe(f.escolha) : '', ...COLS.map(c => f[c])).run();
    return json({ id }, 201);
  }
  if (rota === 'conferir' && met === 'POST') {
    // Os menos conferidos primeiro, em blocos de 10.
    const l = (await env.DB.prepare("SELECT id FROM inscritos WHERE status='Pendente' ORDER BY conferido LIMIT 10").all()).results;
    for (const r of l) { await confere(env, r.id); }
    if (l.length) await env.DB.batch(l.map(r => env.DB.prepare('UPDATE inscritos SET conferido=? WHERE id=?').bind(Date.now(), r.id)));
    return json({ conferidos: l.length });
  }
  const m = /^inscritos\/([0-9a-f-]{36})$/.exec(rota), r = m && await pega(env, m[1]);
  if (!r) throw new Erro('Inscrição não encontrada.', 404);
  if (met === 'DELETE') { await env.DB.prepare('DELETE FROM inscritos WHERE id=?').bind(r.id).run(); return json({ ok: true }); }
  if (met === 'PATCH') {
    const b = await corpo(req);
    const st = STATUS.includes(b.status) ? b.status : r.status;
    const f = 'nome' in b ? ficha(b, true) : r;
    const forma = st === 'Pago' && (r.status !== 'Pago' || !r.pagamento_id) ? pelaEquipe(f.escolha) : st === r.status ? r.forma : st === 'Pendente' ? '' : r.forma;
    await env.DB.prepare(`UPDATE inscritos SET ${COLS.map(c => c + '=?')}, status=?, forma=?, pagamento_id=? WHERE id=?`).bind(...COLS.map(c => f[c]), st, forma, st === 'Pendente' ? null : r.pagamento_id, r.id).run();
    return json({ ok: true });
  }
  throw new Erro('Não encontrado.', 404);
}

async function api(req, env, url) {
  const rota = url.pathname.slice(5), met = req.method;
  await prepara(env); await carregaAjustes(env);
  if (rota.startsWith('admin/')) return admin(req, env, url, rota.slice(6));
  if (rota === 'site' && met === 'GET') return json({ ...env.cfg, online: env.pag.modo === 'auto', ultimoErro: env.seg.erro ? env.seg.erro.texto.slice(0, 300) : null });
  if (rota === 'inscricao' && met === 'POST') {
    if (!env.cfg.abertas) throw new Erro('As inscrições estão fechadas.', 403);
    const b = await corpo(req), f = ficha(b); await limita(env, req, 'ficha', 40, 60);
    let r = await env.DB.prepare('SELECT * FROM inscritos WHERE nome=? COLLATE NOCASE AND nasc=? AND fone=?').bind(f.nome, f.nasc, f.fone).first();
    if (r?.status === 'Pago') throw new Erro('Já existe uma inscrição paga com esses dados.', 409);
    if (r) { if (r.escolha !== f.escolha) r.link = null; r.escolha = f.escolha; await env.DB.prepare(`UPDATE inscritos SET ${COLS.map(c => c + '=?')}, link=? WHERE id=?`).bind(...COLS.map(c => f[c]), r.link, r.id).run(); }
    else {
      r = { id: crypto.randomUUID(), valor: preco(env), escolha: f.escolha };
      await env.DB.prepare(`INSERT INTO inscritos (id,criado,valor,${COLS}) VALUES (?,?,?,${COLS.map(() => '?')})`).bind(r.id, Date.now(), r.valor, ...COLS.map(c => f[c])).run();
    }
    let link = null; if (env.pag.modo === 'auto' && f.escolha !== 'dinheiro') try { r.nome = f.nome; link = (await prontoDe(env, r, url.origin)).link; } catch (e) { console.error(e.message); }
    return json({ id: r.id, link }, 201);
  }
  const m = /^inscricao\/([0-9a-f-]{36})(\/escolher|\/avisar|\/cartao)?$/.exec(rota);
  if (m) {
    let r = await pega(env, m[1]); if (!r) throw new Erro('Inscrição não encontrada.', 404);
    if (m[2] === '/avisar' && met === 'POST') { await env.DB.prepare("UPDATE inscritos SET avisou=? WHERE id=? AND status='Pendente' AND avisou IS NULL").bind(Date.now(), r.id).run(); return json({ ok: true }); }
    if (m[2] === '/cartao' && met === 'POST') {
      if (r.status === 'Pago') throw new Erro('Esta inscrição já está paga.', 409);
      if (env.pag.modo !== 'auto') throw new Erro('O pagamento com cartão não está ligado.', 409);
      const b = await corpo(req); await limita(env, req, 'cartao', 10, 60);
      if (r.escolha !== 'cartao') await env.DB.prepare("UPDATE inscritos SET escolha='cartao' WHERE id=?").bind(r.id).run();
      return json(await pagaCartao(env, r, b, url.origin));
    }
    if (m[2] === '/escolher' && met === 'POST') {
      if (r.status === 'Pago') throw new Erro('Esta inscrição já está paga.', 409);
      const cb = await corpo(req), e = cb.escolha; if (!Object.hasOwn(ESCOLHAS, e)) throw new Erro('Escolha a forma de pagamento.');
      if (e !== r.escolha) { r.escolha = e; r.link = null; await env.DB.prepare('UPDATE inscritos SET escolha=?, link=NULL WHERE id=?').bind(e, r.id).run(); }
      return json(env.pag.modo === 'auto' && e !== 'dinheiro' ? await prontoDe(env, r, url.origin, cb.pagina === true) : { link: null });
    }
    if (!m[2] && met === 'GET') {
      if (r.status === 'Pendente' && (r.link || r.pix || r.escolha === 'cartao') && env.MP_ACCESS_TOKEN && Date.now() - r.conferido > 8000) {
        await env.DB.prepare('UPDATE inscritos SET conferido=? WHERE id=?').bind(Date.now(), r.id).run();
        try { await confere(env, r.id); r = await pega(env, r.id); } catch {}
      }
      const d = { nome: r.nome.split(' ')[0], status: r.status, valor: r.valor };
      if (r.status === 'Pendente') { const p = env.pag; d.modo = p.modo; d.escolha = r.escolha; if (p.modo === 'auto') { d.publica = env.seg.mp?.publica || null; d.parcelas = env.cfg.parcelas; } if (p.modo === 'auto') d.pix = r.pix && r.pix_expira > Date.now() + 6e5 ? r.pix : null; if (p.modo === 'manual') Object.assign(d, { avisou: !!r.avisou, pix: p.pix ? codigoPix({ chave: p.pix, nome: p.nome, cidade: p.cidade, valor: r.valor, id: idPix(r) }) : null, recebe: p.nome, cartao: p.cartao || null, whats: p.whats || null, inscrito: r.nome }); }
      return json(d);
    }
  }
  if (rota === 'mp/aviso' && met === 'POST') {
    // O aviso só diz qual pagamento mudou. Os dados são buscados direto no Mercado Pago.
    let b = {}; try { b = JSON.parse((await req.text()).slice(0, 10000)) || {}; } catch {}
    const tipo = b.type || url.searchParams.get('type') || url.searchParams.get('topic'), id = String(b.data?.id ?? url.searchParams.get('data.id') ?? url.searchParams.get('id') ?? '');
    if (tipo === 'payment' && /^\d{1,20}$/.test(id)) {
      const r = await fetchPagamento(env, id); if (r) await aplica(env, r);
    }
    return json({ ok: true });
  }
  throw new Erro('Não encontrado.', 404);
}
// Número que não existe na conta (aviso de teste ou falso) é ignorado.
async function fetchPagamento(env, id) {
  const r = await fetch((env.MP_API || 'https://api.mercadopago.com') + '/v1/payments/' + id, { headers: { authorization: 'Bearer ' + env.MP_ACCESS_TOKEN }, signal: AbortSignal.timeout(15000) });
  if (r.status === 404) return null;
  if (!r.ok) throw new Erro('Falha ao consultar o pagamento.', 502); // o Mercado Pago tenta de novo
  return r.json();
}

export default async function sistema(req, env, url) {
  try { return await api(req, env, url); }
  catch (e) { if (/^Falta conectar o banco/.test(e.message)) return json({ erro: 'Falta ligar o banco de dados: na Vercel, abra Storage e conecte um banco Turso.' }, 503); if (e instanceof Erro) return json({ erro: e.message }, e.s); console.error(e); return json({ erro: 'Algo deu errado. Tente de novo.' }, 500); }
}
