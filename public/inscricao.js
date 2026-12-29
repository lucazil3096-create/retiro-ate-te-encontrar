const $ = i => document.getElementById(i), v = i => $(i).value.replace(/\s+/g, ' ').trim();
const idade = () => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec($('nasc').value); return m ? 2027 - m[1] - (m[2] + m[3] > '0206' ? 1 : 0) : null; };
const ajusta = () => { const i = idade(); $('menor').hidden = !(i !== null && i >= 0 && i < 18); };
$('nasc').addEventListener('input', ajusta); ajusta();
$('f').addEventListener('input', e => e.target.classList.remove('ruim'));
const mostra = t => { $('erro').textContent = t; $('erro').hidden = false; };
const falha = (id, t) => { mostra(t); const e = $(id); if (e.type !== 'checkbox') e.classList.add('ruim'); e.focus(); e.scrollIntoView({ block: 'center' }); };
const livre = s => { $('ir').disabled = !s; $('ir').textContent = s ? 'Continuar para o pagamento' : 'Abrindo o pagamento...'; };
addEventListener('pageshow', () => livre(true));
$('f').addEventListener('submit', async e => {
  e.preventDefault(); ajusta(); $('erro').hidden = true;
  const menor = !$('menor').hidden, fone = i => v(i).replace(/\D/g, '').length >= 10, i = idade();
  if (!v('nome').includes(' ')) return falha('nome', 'Escreva o nome completo.');
  if (i === null || i < 0 || i > 110) return falha('nasc', 'Confira a data de nascimento.');
  if (!fone('fone')) return falha('fone', 'Escreva o WhatsApp com DDD.');
  if (menor) {
    if (!v('rnome')) return falha('rnome', 'Escreva o nome do responsável.');
    if (!fone('rfone')) return falha('rfone', 'Escreva o WhatsApp do responsável com DDD.');
    if (!$('raut').checked) return falha('raut', 'O responsável precisa marcar a autorização.');
  }
  if (!v('enome')) return falha('enome', 'Escreva o nome do contato de emergência.');
  if (!fone('efone')) return falha('efone', 'Escreva o telefone do contato com DDD.');
  if (!v('saude')) return falha('saude', 'Conte os cuidados de saúde ou escreva "nenhum".');
  if (!$('lgpd').checked) return falha('lgpd', 'Marque a concordância com o uso dos dados.');
  livre(false);
  try {
    const r = await fetch('/api/inscricao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: v('nome'), nasc: $('nasc').value, fone: v('fone'), resp: v('rnome'), resp_fone: v('rfone'), aut: menor && $('raut').checked, emerg: v('enome'), emerg_fone: v('efone'), saude: v('saude'), concordo: true }) });
    const d = await r.json(); if (!r.ok) { livre(true); return mostra(d.erro); }
    location.href = d.link || '/obrigado?id=' + d.id;
  } catch { livre(true); mostra('Não foi possível enviar. Confira a internet e tente de novo.'); }
});

// Música tema: o botão aparece quando existe o arquivo public/musica.mp3.
(async () => {
  try { const r = await fetch('musica.mp3', { method: 'HEAD' }); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('audio')) return; } catch { return; }
  const a = new Audio(); a.preload = 'none'; a.loop = true; a.src = 'musica.mp3';
  const b = $('som'), pinta = () => { b.textContent = a.paused ? 'Ouvir a música do retiro' : 'Pausar a música'; b.setAttribute('aria-pressed', !a.paused); };
  a.onplay = a.onpause = pinta; b.hidden = false;
  b.onclick = () => { if (a.paused) a.play().catch(() => { b.textContent = 'Não foi possível tocar'; }); else a.pause(); };
})();
