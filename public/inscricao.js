const $ = i => document.getElementById(i), v = i => $(i).value.replace(/\s+/g, ' ').trim();
for (const campo of document.querySelectorAll('#f input[type="tel"]')) {
  campo.addEventListener('input', () => {
    const antes = campo.value;
    if (!/\D/.test(antes)) return;
    const pos = antes.slice(0, campo.selectionStart).replace(/\D/g, '').length;
    campo.value = antes.replace(/\D/g, '');
    campo.setSelectionRange(pos, pos);
  });
}
const idade = () => /^\d{1,3}$/.test($('idade').value) ? +$('idade').value : null;
// Com um número só, espera a pessoa terminar de digitar para não abrir a parte do responsável à toa.
const ajusta = digitando => { const i = idade(); $('menor').hidden = !(i !== null && i >= 1 && i < 18) || digitando === true && i < 10; };
$('idade').addEventListener('change', ajusta);
$('idade').addEventListener('input', () => { $('idade').value = $('idade').value.replace(/\D/g, ''); ajusta(true); }); ajusta();
$('f').addEventListener('input', e => e.target.classList.remove('ruim'));
const mostra = t => { $('erro').textContent = t; $('erro').hidden = false; };
const falha = (id, t) => { const bloco=$(id).closest('[data-etapa]'); if(bloco && Number(bloco.dataset.etapa)!==etapa) mostraEtapa(Number(bloco.dataset.etapa),false); mostra(t); const e = $(id); if (e.type !== 'checkbox' && e.type !== 'radio') e.classList.add('ruim'); e.focus(); e.scrollIntoView({ block: 'center' }); };
let etapa = 0;
const telas = [...document.querySelectorAll('[data-etapa]')];
const rotulo = () => etapa===2?'Confirmar inscrição':'Continuar';
const mostraEtapa = (n, rolar = true) => {
  etapa = n; telas.forEach((t,i)=> t.hidden = i !== n);
  $('etapa-atual').textContent = 'Etapa ' + (n+1) + ' de 3';
  document.querySelectorAll('.trilho i').forEach((el,i)=>el.classList.toggle('ativo',i<=n));
  $('voltar').hidden = n===0; $('erro').hidden=true;
  $('ir').textContent = rotulo();
  if(rolar) $('f').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
$('voltar').onclick = () => mostraEtapa(etapa-1);
mostraEtapa(0,false);
const livre = s => { $('ir').disabled = !s; $('voltar').disabled = !s; $('ir').textContent = s ? rotulo() : 'Enviando...'; };
addEventListener('pageshow', () => livre(true));
$('f').addEventListener('submit', async e => {
  e.preventDefault(); ajusta(); $('erro').hidden = true;
  const menor = !$('menor').hidden, fone = i => v(i).replace(/\D/g, '').length >= 10, i = idade();
  if (!v('nome').includes(' ')) return falha('nome', 'Escreva o nome completo.');
  if (i === null || i < 1 || i > 110) return falha('idade', 'Escreva a sua idade.');
  if (!fone('fone')) return falha('fone', 'Escreva o WhatsApp com DDD.');
  if (menor) {
    if (!v('rnome')) return falha('rnome', 'Escreva o nome do responsável.');
    if (!fone('rfone')) return falha('rfone', 'Escreva o WhatsApp do responsável com DDD.');
    if (!$('raut').checked) return falha('raut', 'O responsável precisa marcar a autorização.');
  }
  if (etapa===0) return mostraEtapa(1);
  if (!v('enome')) return falha('enome', 'Escreva o nome do contato de emergência.');
  if (!fone('efone')) return falha('efone', 'Escreva o telefone do contato com DDD.');
  if (etapa===1) return mostraEtapa(2);
  const pag = document.querySelector('[name=pag]:checked'); if (!pag) return falha('pix', 'Escolha como você vai pagar.');
  const total = (await SITE)?.valores?.[pag.value];
  livre(false);
  try {
    const r = await fetch('/api/inscricao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: v('nome'), idade: $('idade').value, fone: v('fone'), resp: v('rnome'), resp_fone: v('rfone'), aut: menor && $('raut').checked, emerg: v('enome'), emerg_fone: v('efone'), saude: v('saude'), total,escolha: pag.value }) });
    const d = await r.json(); if (!r.ok) { livre(true); return mostra(d.erro); }
    location.href = d.link || '/obrigado?id=' + d.id;
  } catch { livre(true); mostra('Não foi possível enviar. Confira a internet e tente de novo.'); }
});

// ---------- Abertura animada ----------

{
  const c = $('capa'), p = $('palco');
  $('po').append(...Array.from({ length: 12 }, (_, i) => { const e = document.createElement('i'), t = 3 + i % 4; e.style.cssText = `left:${(i * 37 + 9) % 100}%;width:${t}px;height:${t}px;animation-delay:${3 + i * .75}s`; return e; }));
  const entra = () => {
    if(!c.open || c.classList.contains('saindo'))return;
    c.classList.add('saindo');
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) c.close();
    else setTimeout(()=>c.close(),360);
  };
  $('entrar').onclick = entra;
  // Tocar na arte ou arrastar para cima também abre. Os dois contam como toque para liberar o som.
  let y0 = null; const ceu = c.querySelector('.ceu');
  ceu.onpointerdown = e => { y0 = e.clientY; };
  ceu.onpointerup = e => { if (y0 !== null && e.clientY - y0 < 12) entra(); y0 = null; };
  $('mudo').onclick = () => c.close();
  c.onclose = () => scrollTo(0, 0);
  c.showModal(); c.focus();
  // Começa quando todas as camadas carregaram, ou em 3 segundos.
  Promise.race([Promise.all([...p.querySelectorAll('img')].map(i => i.decode().catch(() => {}))), new Promise(r => setTimeout(r, 3000))]).then(() => { p.classList.add('vai'); c.classList.add('capa-pronta'); });
}
// ---------- Música tema ----------
// O link do YouTube e o nome da música ficam no painel, em Site.
// O site toca pelo YouTube. Para testes, no fim do endereço:
//   ?mp3      usa public/musica.mp3
//   ?teste    deixa escolher um arquivo do próprio aparelho, que não é enviado a lugar nenhum
const modo = new URLSearchParams(location.search), NOME_MP3 = 'Música de teste', usaMp3 = modo.has('mp3') || modo.has('teste');
(async () => {
  const site = await SITE || { musica: 'Nosso Coração Queima', youtube: 'https://www.youtube.com/watch?v=px3ogMWZPZE', abertas: true }, MUSICA = site.musica || 'Música tema', YOUTUBE = site.youtube;
  if (!site.abertas) { $('fechado').hidden = false; $('f').hidden = true; $('entrar').textContent = 'Entrar'; }
  $('mnome').textContent = usaMp3 ? NOME_MP3 : MUSICA;
  const icone = toca => { $('ic').setAttribute('d', toca ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4v16l13-8z'); $('som').setAttribute('aria-label', toca ? 'Pausar a música tema' : 'Tocar a música tema'); };
  // O player é acionado somente pelo botão de música.
  const abre = () => {};
  const yt = /(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([\w-]{11})/.exec(usaMp3 ? '' : YOUTUBE);
  if (yt) {
    $('barra').hidden = true; $('toca').hidden = false;
    $('som').onclick = () => {
      if ($('video').firstChild) { $('video').replaceChildren(); return icone(false); }
      const f = document.createElement('iframe'); f.title = 'Música tema do retiro: ' + MUSICA; f.allow = 'autoplay; encrypted-media'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
      f.src = 'https://www.youtube-nocookie.com/embed/' + yt[1] + '?autoplay=1&playsinline=1&rel=0'; $('video').append(f); icone(true);
    };
    abre(() => { if (!$('video').firstChild) $('som').click(); });
    return;
  }
  if (!usaMp3) return;
  try { const r = await fetch('musica.mp3', { method: 'HEAD' }); if (!r.ok || !(r.headers.get('content-type') || '').startsWith('audio')) return; } catch { return; }
  const a = new Audio('musica.mp3'); a.loop = true; $('toca').hidden = false;
  a.onplay = () => icone(true); a.onpause = () => icone(false); a.ontimeupdate = () => { if (a.duration) $('barra').value = a.currentTime / a.duration; };
  const toca = () => a.play().catch(() => { $('mnome').textContent = 'Toque de novo para ouvir'; });
  $('som').onclick = () => { if (a.paused) toca(); else a.pause(); };
  abre(toca);
  if (modo.has('teste')) {
    $('escolhe').hidden = false;
    $('arquivo').onchange = e => { const f = e.target.files[0]; if (!f) return; a.src = URL.createObjectURL(f); $('nomearq').textContent = 'Música escolhida. Agora toque em Se inscrever.'; $('mnome').textContent = 'Até Te Encontrar'; };
  }
})();

// Movimento discreto ao entrar na área visível, sem esconder o formulário.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches && 'IntersectionObserver' in window) {
  const io = new IntersectionObserver(entries => entries.forEach(entry => {
    if(entry.isIntersecting) {
      entry.target.classList.add('revelado');
      io.unobserve(entry.target);
    }
  }), { threshold: .14 });
  document.querySelectorAll('.chamada, .toca, dl, .etapas').forEach(el=>{ el.classList.add('animar'); io.observe(el); });
}

// ---------- Valor ----------
SITE.then(c => {
  if (!c?.valores) return;
  const reais = n => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  for (const e of document.querySelectorAll('[data-v]')) e.textContent = reais(c.valores[e.dataset.v]);
  $('parc').textContent = c.parcelas > 1 ? 'Em até ' + c.parcelas + 'x, os juros das parcelas aparecem no Mercado Pago. ' : '';
  const soma = () => {
    const pag = document.querySelector('[name=pag]:checked')?.value, total = c.valores[pag] ?? c.preco, taxa = Math.round((total - c.preco) * 100) / 100;
    $('r-ins').textContent = reais(c.preco); $('soma').textContent = reais(total);
    $('r-linha').hidden = !(taxa > 0); $('r-nome').textContent = pag === 'pix' ? 'Taxa do Pix' : 'Taxa do cartão'; $('r-taxa').textContent = reais(taxa);
  };
  for (const r of document.querySelectorAll('[name=pag]')) r.addEventListener('change', soma);
  soma(); addEventListener('pageshow', soma); $('resumo').hidden = false;
});
// ---------- Camiseta: primeiro as fotos, depois o 3D ----------
{
  const caixa = $('giro'), quadro = caixa.querySelector('.quadro'), fotos = [...quadro.querySelectorAll('.vista')], calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let tres = null, ordem = [...fotos], pos = 0, parado = calmo, visivel = false, relogio;
  const marca = () => {
    const atual = ordem[pos];
    for (const v of new Set(ordem)) { v.classList.toggle('ativa', v === atual); v.setAttribute('aria-hidden', v !== atual); }
    for (const b of $('pontos').querySelectorAll('.pt')) b.setAttribute('aria-pressed', b.vista === atual);
    if (tres) { const gira = tres === atual && visivel && !parado; if (gira && !tres.autoRotate) tres.resetTurntableRotation(0); tres.autoRotate = gira; }
  };
  const agenda = ms => { clearTimeout(relogio); if (visivel && !parado) relogio = setTimeout(() => { pos = (pos + 1) % ordem.length; marca(); agenda(); }, ms || (ordem[pos] === tres ? 9200 : 4000)); };
  const pontos = () => {
    const nomes = new Map([[tres, 'Ver a camiseta em 3D'], [fotos[0], 'Ver a foto da camiseta feminina'], [fotos[1], 'Ver a foto da camiseta masculina']]);
    const pausa = document.createElement('button'), texto = () => { pausa.textContent = parado ? 'Rodar' : 'Pausar'; };
    pausa.type = 'button'; texto(); pausa.onclick = () => { parado = !parado; texto(); marca(); agenda(); };
    $('pontos').replaceChildren(...[...new Set(ordem)].map(v => { const b = document.createElement('button'); b.type = 'button'; b.className = 'pt'; b.vista = v; b.setAttribute('aria-label', nomes.get(v)); b.onclick = () => { pos = ordem.indexOf(v); marca(); agenda(12000); }; return b; }), pausa);
  };
  const carrega3d = async () => {
    // Se o aparelho não abrir o 3D, ficam só as fotos.
    if (navigator.connection?.saveData) return;
    try {
      await import('./model-viewer.js');
      const m = document.createElement('model-viewer');
      for (const [a, v] of Object.entries({ class: 'vista', alt: 'Camiseta do retiro em 3D. Arraste para girar.', 'camera-controls': '', 'disable-zoom': '', 'disable-pan': '', 'touch-action': 'pan-y', 'rotation-per-second': '45deg', 'auto-rotate-delay': '1200', 'interaction-prompt': 'none', 'camera-orbit': '0deg 86deg 105%', 'min-camera-orbit': 'auto 60deg auto', 'max-camera-orbit': 'auto 105deg auto', 'tone-mapping': 'none', 'shadow-intensity': '0', loading: 'eager', src: 'camiseta.glb' })) m.setAttribute(a, v);
      m.addEventListener('load', () => { tres = m; ordem = [...fotos, m]; pontos(); marca(); }, { once: true });
      m.addEventListener('error', () => { if (!tres) m.remove(); });
      // Enquanto a pessoa gira com o dedo, não troca para a foto.
      m.addEventListener('camera-change', e => { if (e.detail.source === 'user-interaction') agenda(9000); });
      quadro.prepend(m);
    } catch (e) { console.warn('3D indisponível', e); }
  };
  pontos(); marca();
  if ('IntersectionObserver' in window) {
    const perto = new IntersectionObserver(l => { if (l.some(x => x.isIntersecting)) { perto.disconnect(); carrega3d(); } }, { rootMargin: '500px' }); perto.observe(caixa);
    new IntersectionObserver(l => { visivel = l.at(-1).isIntersecting; marca(); agenda(); }, { threshold: .3 }).observe(caixa);
  }
}
