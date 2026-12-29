const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('id') || '';
const diz = (t, x, pagar) => { $('t').textContent = t; $('x').textContent = x; $('pagar').hidden = !pagar; };
let n = 0;
const ve = async () => {
  try {
    const r = await fetch('/api/inscricao/' + encodeURIComponent(id)), d = await r.json();
    if (!r.ok) return diz('Inscrição não encontrada', 'Abra de novo o link que você recebeu ou fale com a equipe.');
    if (d.status === 'Pago') return diz('Inscrição confirmada!', d.nome + ', recebemos seu pagamento. Nos vemos no retiro!');
    if (d.status === 'Devolvido') return diz('Pagamento devolvido', 'Fale com a equipe do retiro.');
    diz('Falta o pagamento', d.nome + ', seus dados estão salvos. Se você já pagou, esta página se atualiza sozinha em instantes.', true);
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
