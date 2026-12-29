const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('id') || '', base = '/api/inscricao/' + encodeURIComponent(id);
const diz = (t, x) => { $('t').textContent = t; $('x').textContent = x; $('manual').hidden = true; };
const manda = async (rota, b) => { const r = await fetch(base + rota, { method: 'POST', headers: b ? { 'content-type': 'application/json' } : {}, body: b && JSON.stringify(b) }), d = await r.json(); if (!r.ok) throw Error(d.erro); return d; };
const zap = (n, t) => 'https://wa.me/' + n + '?text=' + encodeURIComponent(t);
let n = 0, atual = null, escolha = '', codigo = '';
const avisou = () => { $('av2').textContent = 'Obrigado! A equipe vai conferir e confirmar sua inscrição.'; };
const avisa = () => manda('/avisar').then(avisou);
const pinta = () => {
  const d = atual, e = escolha, auto = d.modo === 'auto', v = d.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  $('manual').hidden = false; $('valor').textContent = $('vdin').textContent = v;
  for (const b of $('esc').children) b.setAttribute('aria-pressed', b.dataset.e === e);
  const din = e === 'dinheiro', pix = e === 'pix', car = e === 'cartao';
  $('bdin').hidden = !din; $('bauto').hidden = !auto || din || !e || pix && !!d.pix; $('pagar').textContent = pix ? 'Gerar código Pix' : 'Pagar com cartão'; $('pauto').textContent = pix ? 'Toque para gerar o código.' : 'O cartão é digitado na página do Mercado Pago. A confirmação aparece aqui sozinha.'; $('espera').hidden = !(auto && pix && d.pix); $('tauto').textContent = pix ? 'Pague com Pix' : 'Pague com cartão';
  $('bpix').hidden = !pix || !d.pix; $('bcartao').hidden = auto || !car || !(d.cartao || d.whats);
  $('bzap').hidden = auto || !(pix && d.pix || car && d.cartao);
  if (!auto && (pix && !d.pix || car && !d.cartao && !d.whats)) $('x').textContent = d.nome + ', seus dados estão salvos. A equipe vai falar com você sobre o pagamento.';
  else $('x').textContent = d.nome + ', seus dados estão salvos.';
  $('recebe').textContent = !auto && d.recebe ? ', para ' + d.recebe : '';
  if (d.pix && codigo !== d.pix) {
    $('codigo').textContent = codigo = d.pix; const q = qrcode(0, 'M'); q.addData(d.pix); q.make();
    const k = q.getModuleCount(), t = Math.floor(400 / (k + 8)), m = Math.floor((400 - t * k) / 2), g = $('qr').getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 400); g.fillStyle = '#000';
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (q.isDark(a, b)) g.fillRect(m + b * t, m + a * t, t, t);
  }
  if (auto) return;
  if (d.cartao) $('cartao').href = d.cartao;
  else if (d.whats) { $('cartao').textContent = 'Pedir o link do cartão'; $('xcartao').textContent = 'Peça o link de pagamento para a equipe no WhatsApp. O valor final pode ter o acréscimo das parcelas.'; $('cartao').href = zap(d.whats, 'Olá! Quero pagar no cartão a inscrição de ' + d.inscrito + ' no retiro Até Te Encontrar (' + v + ').'); }
  $('zap').hidden = !d.whats; $('jafoi').hidden = !!d.whats;
  $('xzap').textContent = d.whats ? 'Envie o comprovante para a equipe no WhatsApp. Sua vaga é confirmada depois da conferência.' : 'Avise aqui. Sua vaga é confirmada depois que a equipe conferir.';
  if (d.whats) $('zap').href = zap(d.whats, 'Olá! Segue o comprovante da inscrição de ' + d.inscrito + ' no retiro Até Te Encontrar (' + v + ').');
  if (d.avisou) avisou();
};
// Pix no automático: pede o código ao site, sem sair da página.
const gera = async () => {
  $('pagar').disabled = true; $('eauto').textContent = '';
  try { const r = await manda('/escolher', { escolha }); if (r.link) return void (location.href = r.link); atual.pix = r.pix; atual.escolha = escolha; pinta(); }
  catch (e) { $('eauto').textContent = e.message || 'Não foi possível gerar o pagamento. Tente de novo.'; }
  $('pagar').disabled = false;
};
const ve = async () => {
  try {
    const r = await fetch(base), d = await r.json();
    if (!r.ok) return diz('Inscrição não encontrada', 'Abra de novo o link que você recebeu ou fale com a equipe.');
    if (d.status === 'Pago') return diz('Inscrição confirmada!', d.nome + ', recebemos seu pagamento. Nos vemos no retiro!');
    if (d.status === 'Devolvido') return diz('Pagamento devolvido', 'Fale com a equipe do retiro.');
    const novo = !atual; if (novo) escolha = d.escolha; atual = d; $('t').textContent = 'Falta só o pagamento'; pinta(); if (novo && d.modo === 'auto' && escolha === 'pix' && !d.pix) gera();
  } catch { if (!atual) diz('Sem conexão', 'Confira a internet. Vamos tentar de novo.'); }
  if (++n < 300) setTimeout(ve, n < 100 ? 6000 : 20000);
};
for (const b of $('esc').children) b.onclick = () => { escolha = b.dataset.e; $('eauto').textContent = ''; pinta(); if (atual.modo === 'auto' && escolha === 'pix') { if (!atual.pix) gera(); else manda('/escolher', { escolha }).catch(() => {}); } else if (atual.modo !== 'auto' || escolha === 'dinheiro') manda('/escolher', { escolha }).catch(() => {}); };
$('pagar').onclick = gera;
$('copia').onclick = async () => { try { await navigator.clipboard.writeText(codigo); $('copia').textContent = 'Código copiado!'; setTimeout(() => { $('copia').textContent = 'Copiar código Pix'; }, 4000); } catch { document.querySelector('details').open = true; getSelection().selectAllChildren($('codigo')); $('copia').textContent = 'Copie o código abaixo'; } };
$('zap').onclick = () => { avisa().catch(() => {}); };
$('jafoi').onclick = () => { $('jafoi').disabled = true; avisa().catch(() => { $('jafoi').disabled = false; $('av2').textContent = 'Não deu para avisar. Tente de novo.'; }); };
addEventListener('pageshow', () => { $('pagar').disabled = false; }); ve();
