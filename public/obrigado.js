const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('id') || '', base = '/api/inscricao/' + encodeURIComponent(id);
let atual = null, escolha = '', n = 0;
const diz = (t, x) => { $('t').textContent = t; $('x').textContent = x; $('manual').hidden = true; };
const manda = async (escolha) => {
  const r = await fetch(base + '/escolher', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ escolha }) });
  const d = await r.json();
  if (!r.ok) throw Error(d.erro || 'Não foi possível atualizar o pagamento.');
  return d;
};
const pinta = () => {
  const din = escolha === 'dinheiro';
  $('manual').hidden = false;
  $('t').textContent = din ? 'Inscrição registrada!' : 'Aguardando pagamento';
  $('x').textContent = din ? atual.nome + ', seus dados estão salvos.' : atual.nome + ', conclua o pagamento para confirmar sua inscrição.';
  $('vdin').textContent = atual.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  $('bdin').hidden = !din;
  $('bauto').hidden = din;
  for (const b of $('esc').children) b.setAttribute('aria-pressed', b.dataset.e === escolha);
};
const gera = async () => {
  $('pagar').disabled = true; $('eauto').textContent = '';
  try {
    const r = await manda('online');
    if (!r.link) throw Error('O pagamento online está indisponível neste momento. Tente novamente mais tarde.');
    location.href = r.link;
  } catch (e) { $('eauto').textContent = e.message; $('pagar').disabled = false; }
};
const ve = async () => {
  try {
    const r = await fetch(base), d = await r.json();
    if (!r.ok) return diz('Inscrição não encontrada', 'Abra o link da sua inscrição ou fale com a equipe.');
    if (d.status === 'Pago') return diz('Inscrição confirmada!', d.nome + ', recebemos seu pagamento. Nos vemos no retiro!');
    if (d.status === 'Devolvido') return diz('Pagamento devolvido', 'Fale com a equipe do retiro.');
    if (!atual) escolha = d.escolha === 'dinheiro' ? 'dinheiro' : 'online';
    atual = d; pinta();
  } catch { if (!atual) diz('Sem conexão', 'Confira a internet. Vamos tentar de novo.'); }
  if (++n < 300) setTimeout(ve, n < 100 ? 6000 : 20000);
};
for (const b of $('esc').children) b.onclick = async () => {
  if (!atual || escolha === b.dataset.e) return;
  for (const btn of $('esc').children) btn.disabled = true;
  $('eauto').textContent = '';
  try {
    if (b.dataset.e === 'dinheiro') await manda('dinheiro');
    escolha = b.dataset.e; pinta();
  } catch (e) { $('x').textContent = e.message; }
  finally { for (const btn of $('esc').children) btn.disabled = false; }
};
$('pagar').onclick = gera;
addEventListener('pageshow', () => { $('pagar').disabled = false; });
ve();
