const $ = i => document.getElementById(i), id = new URLSearchParams(location.search).get('id') || '', base = '/api/inscricao/' + encodeURIComponent(id);
let atual = null, escolha = '', n = 0;
const diz = (t, x) => { $('t').textContent = t; $('x').textContent = x; $('manual').hidden = true; };
const manda = async (escolha) => {
  const r = await fetch(base + '/escolher', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ escolha }) });
  const d = await r.json();
  if (!r.ok) throw Error(d.erro || 'Não foi possível atualizar o pagamento.');
  return d;
};
const reais = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const pinta = () => {
  const din = escolha === 'dinheiro';
  $('manual').hidden = false;
  $('t').textContent = din ? 'Inscrição registrada!' : 'Aguardando pagamento';
  $('x').textContent = din ? atual.nome + ', seus dados estão salvos.' : atual.nome + (escolha ? ', conclua' : ', escolha Pix, cartão ou dinheiro e conclua') + ' o pagamento para confirmar sua inscrição.';
  const valor = atual.valores?.[escolha] ?? atual.valor;
  $('vdin').textContent = reais(valor); $('vauto').textContent = reais(valor); $('qual').textContent = escolha === 'pix' ? 'Pix' : 'Cartão'; $('jur').hidden = escolha !== 'cartao';
  $('pedido').hidden = !atual.camisa;
  if (atual.camisa) { $('p-ins').textContent = reais(valor - atual.camisa_total); $('p-cam').textContent = 'Camisetas: ' + atual.camisa; $('p-cv').textContent = reais(atual.camisa_total); $('p-tot').textContent = reais(valor); }
  $('bdin').hidden = !din;
  $('bauto').hidden = din || !escolha;
  for (const b of $('esc').children) b.setAttribute('aria-pressed', b.dataset.e === escolha);
};
const gera = async () => {
  $('pagar').disabled = true; $('eauto').textContent = '';
  try {
    const r = await manda(escolha);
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
    if (!atual) escolha = ['pix', 'cartao', 'dinheiro'].includes(d.escolha) ? d.escolha : '';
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
let certeza = false;
$('semcam').onclick = async () => {
  if (!certeza) { certeza = true; $('semcam').textContent = 'Toque de novo para tirar a camiseta'; return; }
  $('semcam').disabled = true; $('ecam').hidden = true;
  try {
    const r = await fetch(base + '/sem-camiseta', { method: 'POST' }), d = await r.json();
    if (!r.ok) throw Error(d.erro);
    atual = { ...atual, valor: d.valor, valores: null, camisa: null }; pinta(); $('x').textContent = 'Camiseta cancelada. Sua inscrição no retiro continua, por ' + reais(d.valor) + '.';
  } catch (e) { $('ecam').textContent = e.message || 'Não foi possível tirar agora. Tente de novo.'; $('ecam').hidden = false; }
  certeza = false; $('semcam').textContent = 'Não quero mais a camiseta'; $('semcam').disabled = false;
};
$('pagar').onclick = gera;
addEventListener('pageshow', () => { $('pagar').disabled = false; });
ve();
