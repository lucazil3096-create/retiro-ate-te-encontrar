// Traz do painel o preço, a data, o local e a música. Sem resposta, vale o que está na página.
const SITE = fetch('/api/site?versao=2',{cache:'no-store'}).then(r => r.ok ? r.json() : null).catch(() => null);
SITE.then(c => {
  if (!c) return;
  const v = { ...c, preco: 'R$ ' + c.preco.toLocaleString('pt-BR', { minimumFractionDigits: c.preco % 1 ? 2 : 0 }) };
  for (const e of document.querySelectorAll('[data-c]')) e.textContent = v[e.dataset.c];
});
