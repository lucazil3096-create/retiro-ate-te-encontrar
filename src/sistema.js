const enc = new TextEncoder();
const json = (d, status = 200, h = {}) => new Response(JSON.stringify(d), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...h } });
class Erro extends Error { constructor(m, s = 400) { super(m); this.s = s; } }
// Senha inicial do painel, embaralhada: não dá para ler a senha a partir daqui. Vale até ser trocada no painel.
const INICIAL = { sal: '6c8fcaa6a9239c9d5de7721ad1ae2e9253b364741836ffb176ff137032d9dd99', hash: 'b37e6df7c0a17055d2bc6b2617b2ee318bcb23f8801e9ffbd8534c343dca75ae' };
// Senhas iniciais anteriores: se alguma ficou guardada no banco, deixa de valer.
const ANTIGAS = ['f2d40981d6efe4d2f1955f5a7d56c61b73d0bdfe5908c79ea1cbf9f498e5fb09', '78e0637c070657405ba4a37287e439951330f0e9a95c71505bccd8b467a409f1'];
// O que o painel pode mudar, com o valor inicial.
const PADRAO = { camiseta:49, vender:false, fotos:{}, preco: 150, taxa_pix: 0.99, taxa_cartao: 4.98, parcelas: 12, quando: '6 a 9 de fevereiro de 2027', onde: 'Escola Municipal Professora Elizabeth', musica: 'Nosso Coração Queima', youtube: 'https://www.youtube.com/watch?v=px3ogMWZPZE', abertas: true };
const PAG = { modo: 'auto' };
const preco = env => env.cfg.preco;
// A taxa do Mercado Pago vai para quem se inscreve: o valor sobe até a igreja receber o preço cheio, arredondado para cima em 10 centavos.
const cobra = (env, base, escolha) => {
  const t = escolha === 'pix' ? env.cfg.taxa_pix : escolha === 'cartao' ? env.cfg.taxa_cartao : 0;
  return t > 0 ? Math.ceil(Math.round(base / (1 - t / 100) * 1e5) / 1e4) / 10 : base;
};
const valores = (env, base) => ({ pix: cobra(env, base, 'pix'), cartao: cobra(env, base, 'cartao'), dinheiro: base });
// Como a pessoa vai pagar.
const ESCOLHAS = { online: 'Pix ou cartão', pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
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
  for (const [c, t] of [['base','REAL'],['camisa','TEXT'],['camisa_total','REAL'],['avisou', 'INTEGER'], ['pix', 'TEXT'], ['pix_expira', 'INTEGER'], ['escolha', "TEXT NOT NULL DEFAULT ''"]])
    if (!l.some(x => x.name === c)) await env.DB.prepare(`ALTER TABLE inscritos ADD COLUMN ${c} ${t}`).run().catch(e => { if (!/duplicate/i.test(e.message)) throw e; });
}).catch(e => { tabelas = undefined; throw e; });

// ---------- ajustes ----------
async function carregaAjustes(env) {
  const o = {}; for (const l of (await env.DB.prepare('SELECT chave, valor FROM ajustes').all()).results) try { o[l.chave] = JSON.parse(l.valor); } catch {}
  if (o.senha && ANTIGAS.includes(o.senha.sal)) delete o.senha;
  // Uma vez só: os links antigos aceitavam só a forma escolhida e pediam login.
  if (!o.links2) { await env.DB.prepare("UPDATE inscritos SET link=NULL, pix=NULL WHERE status='Pendente'").run(); await grava(env, 'links2', true); } if (!o.musica2) { if (/gNa42PJJ-m0/.test(o.site?.youtube)) await grava(env, 'site', o.site = { ...o.site, musica: PADRAO.musica, youtube: PADRAO.youtube }); await grava(env, 'musica2', true); } if (!o.local2) { if (/Elizabeth Teixeira/i.test(o.site?.onde)) await grava(env, 'site', o.site = { ...o.site, onde: PADRAO.onde }); await grava(env, 'local2', true); } // idem: música tema e nome curto do local
  env.cfg = { ...PADRAO, ...o.site }; env.pag = { ...PAG }; env.seg = o; env.MP_ACCESS_TOKEN = o.mp?.token || env.MP_ACCESS_TOKEN;
}
const grava = (env, k, v) => env.DB.prepare('INSERT INTO ajustes VALUES (?,?) ON CONFLICT(chave) DO UPDATE SET valor=excluded.valor').bind(k, JSON.stringify(v)).run();
function validaSite(b) {
  const c = { preco: Math.round(+b.preco * 100) / 100, parcelas: Math.round(+b.parcelas), quando: txt(b.quando, 80), onde: txt(b.onde, 160), musica: txt(b.musica, 80), youtube: txt(b.youtube, 200), abertas: b.abertas === true };
  for (const k of ['taxa_pix', 'taxa_cartao']) { c[k] = Math.round(Number(b[k] ?? PADRAO[k]) * 100) / 100; if (!(c[k] >= 0 && c[k] <= 20)) throw new Erro('As taxas vão de 0 a 20 por cento.'); }
  c.camiseta=Math.round(Number(b.camiseta??49)*100)/100;
  c.vender=false;
  if (!(c.camiseta>=1 && c.camiseta<=10000)) throw new Erro('Confira o preço da camiseta.');
  c.fotos={};
  for(const k of ['preta','bege','pretaVerso','begeVerso']){
    const foto=b.fotos?.[k];
    if(!foto) continue;
    if(typeof foto!=='string'||foto.length>200000||!/^data:image\/webp;base64,[a-zA-Z0-9+/]+=*$/.test(foto)) throw new Erro('Confira a foto da camiseta.');
    c.fotos[k]=foto;
  }
  if (!(c.preco >= 1 && c.preco <= 10000)) throw new Erro('Confira o valor da inscrição.');
  if (!(c.parcelas >= 1 && c.parcelas <= 12)) throw new Erro('As parcelas vão de 1 a 12.');
  if (!c.quando || !c.onde) throw new Erro('Preencha a data e o local.');
  if (c.youtube && !/^https:\/\/((www|m|music)\.)?(youtube\.com|youtu\.be)\//.test(c.youtube)) throw new Erro('Cole um link do YouTube que comece com https.');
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
  if (t.length > (new URL(req.url).pathname.endsWith("/admin/ajustes") || new URL(req.url).searchParams.get("rota")==="admin/ajustes" ? 820000 : 10000)) throw new Erro('Dados grandes demais.', 413);
  try { const o = JSON.parse(t); if (o && typeof o === 'object' && !Array.isArray(o)) return o; } catch {}
  throw new Erro('Formato inválido.');
}
const txt = (v, n) => (typeof v === 'string' ? v : '').replace(/\s+/g, ' ').trim().slice(0, n);
const foneOk = f => { const n = f.replace(/\D/g, '').length; return n >= 10 && n <= 15; };
function idade(iso) { // a coluna nasc guarda a idade; as primeiras fichas têm a data de nascimento
  if (/^\d{1,3}$/.test(iso)) return +iso; const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(iso); if (!m) return null;
  const d = new Date(iso + 'T00:00:00Z'); if (isNaN(d) || d.toISOString().slice(0, 10) !== iso) return null;
  return 2027 - +m[1] - (m[2] + m[3] > '0206' ? 1 : 0);
}
function ficha(b, admin) {
  const f = { nome: txt(b.nome, 120), nasc: txt(b.idade ?? b.nasc, 10), fone: txt(b.fone, 25), resp: txt(b.resp, 120), resp_fone: txt(b.resp_fone, 25), aut: b.aut === true ? 1 : 0, emerg: txt(b.emerg, 120), emerg_fone: txt(b.emerg_fone, 25), saude: txt(b.saude, 500), escolha: Object.hasOwn(ESCOLHAS, b.escolha) ? b.escolha : '' };
  const i = idade(f.nasc);
  if (!f.nome) throw new Erro('Escreva o nome.');
  if (i === null || i < 1 || i > 110) throw new Erro('Confira a idade.');
  if (admin) return f;
  if (!f.nome.includes(' ')) throw new Erro('Escreva o nome completo.');
  if (!foneOk(f.fone)) throw new Erro('Escreva o WhatsApp com DDD.');
  if (i < 18) { if (!f.resp || !foneOk(f.resp_fone) || !f.aut) throw new Erro('Preencha os dados e a autorização do responsável.'); }
  else { f.resp = ''; f.resp_fone = ''; f.aut = 0; }
  if (!f.emerg || !foneOk(f.emerg_fone)) throw new Erro('Preencha o contato de emergência.');
  if (!f.escolha) throw new Erro('Escolha a forma de pagamento.');
  // Página aberta antes de Pix e cartão terem valores separados.
  if (f.escolha === 'online') throw new Erro('Os valores mudaram. Recarregue a página para escolher Pix ou cartão.', 409);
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
  const cria = extra => mp(env, '/checkout/preferences', { method: 'POST', headers: { 'x-idempotency-key': crypto.randomUUID() }, body: JSON.stringify({
    items: [{ id: 'retiro-2027', title: 'Inscrição no retiro Até Te Encontrar'+(r.camisa?' + camiseta '+r.camisa.replace(/^Bege /,''):''), quantity: 1, currency_id: 'BRL', unit_price: r.valor }],
    external_reference: r.id,
    notification_url: origem + '/api/mp/aviso',
    back_urls: { success: volta, pending: volta, failure: volta }, auto_return: 'approved',
    // Todas as formas ficam abertas, para a página não pedir login. Só o boleto sai, porque demora para confirmar.
    payment_methods: { installments: env.cfg.parcelas, excluded_payment_types: [{ id: 'ticket' }], ...extra },
  }) });
  // Quem escolheu Pix já cai no Pix. Se a conta não aceitar essa sugestão, abre com todas as formas.
  const p = r.escolha === 'pix' ? await cria({ default_payment_method_id: 'pix' }).catch(() => cria({})) : await cria({});
  if (!/^https:\/\//.test(p.init_point || '')) throw new Erro('O Mercado Pago não devolveu o link.', 502);
  await env.DB.prepare('UPDATE inscritos SET link=? WHERE id=?').bind(p.init_point, r.id).run();
  await env.DB.prepare("DELETE FROM ajustes WHERE chave='erro'").run();
  return p.init_point;
}
const nomeForma = p => p.payment_method_id === 'pix' ? 'Pix' : p.payment_type_id === 'credit_card' ? 'Cartão ' + (p.installments || 1) + 'x' : p.payment_type_id === 'debit_card' ? 'Cartão de débito' : 'Mercado Pago';
// p sempre vem da API do Mercado Pago, nunca do navegador ou do aviso.
async function aplica(env, p) {
  const id = String(p.external_reference || ''), r = await pega(env, id); if (!r) return;
  const pid = String(p.id);
  if (p.status === 'approved') {
    if (p.currency_id !== 'BRL' || Math.round(+p.transaction_amount * 100) !== Math.round(r.valor * 100)) {
      // Pagou um link antigo, de antes de mudar o pedido: aparece no painel para a equipe conferir.
      console.error('Pagamento com valor diferente', pid);
      await env.DB.prepare("UPDATE inscritos SET avisou=? WHERE id=? AND status='Pendente' AND avisou IS NULL").bind(Date.now(), id).run(); return;
    }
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
  if (rota === 'ajustes' && met === 'GET') return json({ ...env.cfg, mp: env.seg.mp ? env.seg.mp.conta : env.MP_ACCESS_TOKEN ? 'configurado na Vercel' : null, erro: env.seg.erro || null });
  if (rota === 'ajustes' && met === 'POST') { await grava(env, 'site', validaSite(await corpo(req))); return json({ ok: true }); }
  if (rota === 'pagamento' && met === 'GET') return json(env.pag);
  if (rota === 'pagamento' && met === 'POST') { if ((await corpo(req)).modo !== 'auto') throw new Erro('Os pagamentos online são confirmados pelo Mercado Pago.'); return json(env.pag); }
  if (rota === 'mercadopago' && met === 'POST') {
    const b = await corpo(req), cru = [b.token].map(v => String(v || '').slice(0, 1000).replace(/\s+/g, '')).filter(Boolean), PUB = /^(APP_USR|TEST)-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
    if (!cru.length) throw new Erro('O campo está vazio. Cole o Access Token e toque em Conectar.');
    const token = cru[0];
    if (PUB.test(token)) throw new Erro('Essa é a Public Key. Copie a outra, a Access Token, que é mais comprida.');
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
    await grava(env, 'mp', { token, conta }); await grava(env, 'pag', { ...env.pag, modo: 'auto' });
    // Links já criados pertencem à conta anterior.
    await env.DB.prepare("UPDATE inscritos SET link=NULL, pix=NULL WHERE status='Pendente'").run();
    return json({ conta });
  }
  if (rota === 'senha' && met === 'POST') { const b = await corpo(req); await limita(env, req, 'login', 8, 15); if (!await confereSenha(env, b.atual)) throw new Erro('A senha atual está errada.', 400); await criaSenha(env, b.nova); return sessao(); }
  if (rota === 'inscritos' && met === 'GET')
    return json({ preco: preco(env), inscritos: (await env.DB.prepare('SELECT id,criado,nome,nasc,fone,resp,resp_fone,aut,emerg,emerg_fone,saude,valor,status,forma,pagamento_id,pago_em,avisou,escolha,camisa FROM inscritos').all()).results });
  if (rota === 'inscritos' && met === 'POST') {
    const b = await corpo(req), f = ficha(b, true), st = STATUS.includes(b.status) ? b.status : 'Pendente', id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO inscritos (id,criado,valor,base,status,forma,${COLS}) VALUES (?,?,?,?,?,?,${COLS.map(() => '?')})`).bind(id, Date.now(), cobra(env, preco(env), f.escolha), preco(env), st, st === 'Pago' ? pelaEquipe(f.escolha) : '', ...COLS.map(c => f[c])).run();
    return json({ id }, 201);
  }
  if (rota === 'conferir' && met === 'POST') {
    // Os menos conferidos primeiro, em blocos de 10.
    const l = (await env.DB.prepare("SELECT id FROM inscritos WHERE status='Pendente' AND (escolha<>'dinheiro' OR link IS NOT NULL) ORDER BY conferido LIMIT 10").all()).results;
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
    // Trocar a forma de quem não pagou muda o valor, por causa da taxa.
    const base = r.base ?? r.valor, muda = r.status === 'Pendente' && f.escolha !== r.escolha;
    const forma = st === 'Pago' && (r.status !== 'Pago' || !r.pagamento_id) ? pelaEquipe(f.escolha) : st === r.status ? r.forma : st === 'Pendente' ? '' : r.forma;
    await env.DB.prepare(`UPDATE inscritos SET ${COLS.map(c => c + '=?')}, status=?, forma=?, pagamento_id=?, valor=?, base=?, link=? WHERE id=?`).bind(...COLS.map(c => f[c]), st, forma, st === 'Pendente' ? null : r.pagamento_id, muda ? cobra(env, base, f.escolha) : r.valor, base, muda ? null : r.link, r.id).run();
    return json({ ok: true });
  }
  throw new Erro('Não encontrado.', 404);
}

// ---------- camisetas ----------
// O pedido fica guardado como '2 M, 1 G'. Os primeiros foram guardados como 'Bege M'.
const TAMANHOS=['PP','P','M','G','GG','XG','XGG'];
function leCamisas(b,env){
  const q=b.camisas??(b.camisa?{[b.camisa.tamanho]:1}:{});
  if(!q||typeof q!=='object'||Array.isArray(q)) throw new Erro('Confira as camisetas.');
  for(const [t,n] of Object.entries(q)) if(!TAMANHOS.includes(t)||!Number.isInteger(n)||n<0||n>10) throw new Erro('Confira os tamanhos e as quantidades das camisetas.');
  const l=TAMANHOS.filter(t=>q[t]);
  if(l.length) throw new Erro('As camisetas agora são encomendadas direto com a Noemi. Recarregue a página para continuar.',409);
  return {camisa:l.map(t=>q[t]+' '+t).join(', ')||null,qtd:l.reduce((s,t)=>s+q[t],0)};
}
async function mudaPedido(env,r,camisa,camisaTotal,base,escolha){
  const valor=cobra(env,base,escolha);
  if(r.link&&env.MP_ACCESS_TOKEN){
    // Pode ter acabado de pagar pelo link antigo.
    await confere(env,r.id);
    if((await pega(env,r.id))?.status==='Pago') throw new Erro('Esta inscrição já está paga. Para mudar, fale com a equipe.',409);
    const pref=new URL(r.link).searchParams.get('pref_id');
    if(pref) await mp(env,'/checkout/preferences/'+encodeURIComponent(pref),{method:'PUT',body:JSON.stringify({expires:true,expiration_date_to:new Date().toISOString()})}).catch(e=>console.error('Link antigo continua aberto',e.message));
  }
  const s=await env.DB.prepare("UPDATE inscritos SET camisa=?,camisa_total=?,base=?,valor=?,escolha=?,link=NULL,pix=NULL WHERE id=? AND status='Pendente' RETURNING id").bind(camisa,camisaTotal,base,valor,escolha,r.id).first();
  if(!s) throw new Erro('Esta inscrição não pode mais ser mudada por aqui. Fale com a equipe.',409);
  Object.assign(r,{camisa,camisa_total:camisaTotal,base,valor,escolha,link:null,pix:null});
}

async function api(req, env, url) {
  const rota = url.pathname.slice(5), met = req.method;
  await prepara(env); await carregaAjustes(env);
  if (rota.startsWith('admin/')) return admin(req, env, url, rota.slice(6));
  if (rota === 'site' && met === 'GET') return json({ ...env.cfg, valores: valores(env, preco(env)), online: !!env.MP_ACCESS_TOKEN });
  if (rota === 'inscricao' && met === 'POST') {
    if (!env.cfg.abertas) throw new Erro('As inscrições estão fechadas.', 403);
    const b = await corpo(req), f = ficha(b); await limita(env, req, 'ficha', 40, 60);
    if (f.escolha !== 'dinheiro' && !env.MP_ACCESS_TOKEN) throw new Erro('O pagamento online está indisponível. Tente mais tarde ou fale com a equipe.', 503);
    const {camisa,qtd}=leCamisas(b,env), camisaTotal=qtd*env.cfg.camiseta;
    const base=Math.round((preco(env)+camisaTotal)*100)/100, total=cobra(env,base,f.escolha);
    if((camisa||b.total!=null)&&b.total!==total) throw new Erro('Valor atualizado. Recarregue a página antes de continuar.',409);
    let r = await env.DB.prepare('SELECT * FROM inscritos WHERE nome=? COLLATE NOCASE AND fone=? ORDER BY status=\'Pago\' DESC LIMIT 1').bind(f.nome, f.fone).first();
    if (r?.status === 'Pago') throw new Erro('Já existe uma inscrição paga com esses dados.', 409);
    // Quem ainda não pagou pode refazer a ficha com outro pedido, ou sem camiseta.
    if(r && (r.camisa!==camisa || r.valor!==total || r.escolha!==f.escolha)) await mudaPedido(env,r,camisa,camisaTotal,base,f.escolha);
    if (r) { r.escolha = f.escolha; await env.DB.prepare(`UPDATE inscritos SET ${COLS.map(c => c + '=?')}, link=? WHERE id=?`).bind(...COLS.map(c => f[c]), r.link, r.id).run(); }
    else {
      r = { id: crypto.randomUUID(), valor: total, camisa, escolha: f.escolha };
      await env.DB.prepare(`INSERT INTO inscritos (id,criado,valor,base,camisa,camisa_total,${COLS}) VALUES (?,?,?,?,?,?,${COLS.map(() => '?')})`).bind(r.id, Date.now(), r.valor, base, camisa, camisaTotal, ...COLS.map(c => f[c])).run();
    }
    let link = null; if (f.escolha !== 'dinheiro') try { r.nome = f.nome; link = await linkDe(env, r, url.origin); } catch (e) { console.error(e.message); }
    return json({ id: r.id, link }, 201);
  }
  const m = /^inscricao\/([0-9a-f-]{36})(\/escolher|\/avisar|\/sem-camiseta)?$/.exec(rota);
  if (m) {
    let r = await pega(env, m[1]); if (!r) throw new Erro('Inscrição não encontrada.', 404);
    if (m[2] === '/avisar' && met === 'POST') { await env.DB.prepare("UPDATE inscritos SET avisou=? WHERE id=? AND status='Pendente' AND avisou IS NULL").bind(Date.now(), r.id).run(); return json({ ok: true }); }
    if (m[2] === '/sem-camiseta' && met === 'POST') {
      if (r.status !== 'Pendente') throw new Erro('Esta inscrição já está paga. Para mudar a camiseta, fale com a equipe.', 409);
      if (r.camisa) await mudaPedido(env, r, null, 0, Math.max(1, Math.round(((r.base ?? r.valor) - (r.camisa_total ?? env.cfg.camiseta)) * 100) / 100), r.escolha);
      return json({ valor: r.valor });
    }
    if (m[2] === '/escolher' && met === 'POST') {
      if (r.status !== 'Pendente') throw new Erro(r.status === 'Pago' ? 'Esta inscrição já está paga.' : 'Fale com a equipe do retiro.', 409);
      const e = (await corpo(req)).escolha; if (!['pix', 'cartao', 'dinheiro'].includes(e)) throw new Erro('Recarregue a página e escolha Pix, cartão ou dinheiro.');
      if (e !== 'dinheiro' && !env.MP_ACCESS_TOKEN) throw new Erro('Pagamento online indisponível. Tente de novo mais tarde.', 503);
      if (e !== r.escolha) await mudaPedido(env, r, r.camisa, r.camisa_total, r.base ?? r.valor, e);
      return json({ valor: r.valor, link: e !== 'dinheiro' ? await linkDe(env, r, url.origin) : null });
    }
    if (!m[2] && met === 'GET') {
      if (r.status === 'Pendente' && r.link && env.MP_ACCESS_TOKEN && Date.now() - r.conferido > 8000) {
        await env.DB.prepare('UPDATE inscritos SET conferido=? WHERE id=?').bind(Date.now(), r.id).run();
        try { await confere(env, r.id); r = await pega(env, r.id); } catch {}
      }
      const d = { nome: r.nome.split(' ')[0], status: r.status, valor: r.valor };
      if (r.status === 'Pendente') { d.modo = 'auto'; if (r.camisa) { d.camisa = r.camisa.replace(/^Bege /, '1 '); d.camisa_total = r.camisa_total ?? env.cfg.camiseta; } d.escolha = r.escolha; d.valores = valores(env, r.base ?? r.valor); }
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
