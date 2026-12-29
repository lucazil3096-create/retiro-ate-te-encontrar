const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('id') || '';
const diz = (t, x, pagar) => { $('t').textContent = t; $('x').textContent = x; $('pagar').hidden = !pagar; $('manual').hidden = true; };
let n = 0, montado = false;
const avisou = () => { $('av2').textContent = 'Obrigado! A equipe vai conferir e confirmar sua inscrição.'; };
const avisa = () => fetch('/api/inscricao/' + encodeURIComponent(id) + '/avisar', { method: 'POST' }).then(r => { if (!r.ok) throw 0; avisou(); });
const monta = d => {
  $('manual').hidden = false; if (montado) return; montado = true;
  const v = d.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const temCartao = !!(d.cartao || d.whats);
  const escolhe = pix => { $('bpix').hidden = !pix; $('bcartao').hidden = pix; $('epix').setAttribute('aria-pressed', pix); $('ecartao').setAttribute('aria-pressed', !pix); $('bzap').hidden = !pix && !d.cartao; };
  $('epix').onclick = () => escolhe(true); $('ecartao').onclick = () => escolhe(false);
  $('esc').hidden = !(d.pix && temCartao); $('valor').textContent = v; $('recebe').textContent = d.recebe;
  if (d.cartao) $('cartao').href = d.cartao;
  else if (d.whats) { $('cartao').textContent = 'Pedir o link do cartão'; $('xcartao').textContent = 'Peça o link de pagamento para a equipe no WhatsApp. O valor final pode ter o acréscimo das parcelas.'; $('cartao').href = 'https://wa.me/' + d.whats + '?text=' + encodeURIComponent('Olá! Quero pagar no cartão a inscrição de ' + d.inscrito + ' no retiro Até Te Encontrar (' + v + ').'); }
  if (d.pix) {
    $('codigo').textContent = d.pix; const q = qrcode(0, 'M'); q.addData(d.pix); q.make();
    const k = q.getModuleCount(), t = Math.floor(400 / (k + 8)), m = Math.floor((400 - t * k) / 2), g = $('qr').getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 400, 400); g.fillStyle = '#000';
    for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (q.isDark(a, b)) g.fillRect(m + b * t, m + a * t, t, t);
    $('copia').onclick = async () => { try { await navigator.clipboard.writeText(d.pix); $('copia').textContent = 'Código copiado!'; setTimeout(() => { $('copia').textContent = 'Copiar código Pix'; }, 4000); } catch { document.querySelector('details').open = true; getSelection().selectAllChildren($('codigo')); $('copia').textContent = 'Copie o código abaixo'; } };
  }
  $('zap').hidden = !d.whats; $('jafoi').hidden = !!d.whats;
  $('xzap').textContent = d.whats ? 'Envie o comprovante para a equipe no WhatsApp. Sua vaga é confirmada depois da conferência.' : 'Avise aqui. Sua vaga é confirmada depois que a equipe conferir.';
  if (d.whats) { $('zap').href = 'https://wa.me/' + d.whats + '?text=' + encodeURIComponent('Olá! Segue o comprovante da inscrição de ' + d.inscrito + ' no retiro Até Te Encontrar (' + v + ').'); $('zap').onclick = () => { avisa().catch(() => {}); }; }
  $('jafoi').onclick = () => { $('jafoi').disabled = true; avisa().catch(() => { $('jafoi').disabled = false; $('av2').textContent = 'Não deu para avisar. Tente de novo.'; }); };
  if (d.pix || temCartao) escolhe(!!d.pix); else $('bzap').hidden = true;
  if (d.avisou) avisou();
};
const ve = async () => {
  try {
    const r = await fetch('/api/inscricao/' + encodeURIComponent(id)), d = await r.json();
    if (!r.ok) return diz('Inscrição não encontrada', 'Abra de novo o link que você recebeu ou fale com a equipe.');
    if (d.status === 'Pago') return diz('Inscrição confirmada!', d.nome + ', recebemos seu pagamento. Nos vemos no retiro!');
    if (d.status === 'Devolvido') return diz('Pagamento devolvido', 'Fale com a equipe do retiro.');
    if (d.modo === 'manual') { diz('Falta só o pagamento', d.nome + (d.pix || d.cartao ? ', seus dados estão salvos.' : ', seus dados estão salvos. A equipe vai falar com você sobre o pagamento.')); monta(d); }
    else diz('Falta o pagamento', d.nome + ', seus dados estão salvos. Se você já pagou, esta página se atualiza sozinha em instantes.', true);
  } catch { diz('Sem conexão', 'Confira a internet. Vamos tentar de novo.'); }
  if (++n < 60) setTimeout(ve, 10000);
};
$('pagar').onclick = async () => {
  $('pagar').disabled = true;
  try { const r = await fetch('/api/inscricao/' + encodeURIComponent(id) + '/pagar', { method: 'POST' }), d = await r.json(); if (r.ok) return void (location.href = d.link); $('x').textContent = d.erro; }
  catch { $('x').textContent = 'Não foi possível abrir o pagamento. Tente de novo.'; }
  $('pagar').disabled = false;
};
addEventListener('pageshow', () => { $('pagar').disabled = false; }); ve();
