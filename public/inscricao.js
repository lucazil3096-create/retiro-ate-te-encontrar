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
const idade = () => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec($('nasc').value); return m ? 2027 - m[1] - (m[2] + m[3] > '0206' ? 1 : 0) : null; };
const ajusta = () => { const i = idade(); $('menor').hidden = !(i !== null && i >= 0 && i < 18); };
$('nasc').addEventListener('input', ajusta); ajusta();
$('f').addEventListener('input', e => e.target.classList.remove('ruim'));
const mostra = t => { $('erro').textContent = t; $('erro').hidden = false; };
const falha = (id, t) => { const bloco=$(id).closest('[data-etapa]'); if(bloco && Number(bloco.dataset.etapa)!==etapa) mostraEtapa(Number(bloco.dataset.etapa),false); mostra(t); const e = $(id); if (e.type !== 'checkbox' && e.type !== 'radio') e.classList.add('ruim'); e.focus(); e.scrollIntoView({ block: 'center' }); };
let etapa = 0;
const telas = [...document.querySelectorAll('[data-etapa]')];
const mostraEtapa = (n, rolar = true) => {
  etapa = n; telas.forEach((t,i)=> t.hidden = i !== n);
  $('etapa-atual').textContent = 'Etapa ' + (n+1) + ' de 3';
  document.querySelectorAll('.trilho i').forEach((el,i)=>el.classList.toggle('ativo',i<=n));
  $('voltar').hidden = n===0; $('erro').hidden=true;
  $('ir').textContent = n===2?'Confirmar inscrição':'Continuar';
  if(rolar) $('f').scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
};
$('voltar').onclick = () => mostraEtapa(etapa-1);
mostraEtapa(0,false);
const livre = s => { $('ir').disabled = !s; $('voltar').disabled = !s; $('ir').textContent = s ? (etapa===2?'Confirmar inscrição':'Continuar') : 'Enviando...'; };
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
  if (etapa===0) return mostraEtapa(1);
  if (!v('enome')) return falha('enome', 'Escreva o nome do contato de emergência.');
  if (!fone('efone')) return falha('efone', 'Escreva o telefone do contato com DDD.');
  if (etapa===1) return mostraEtapa(2);
  const cfg=oferta || await SITE;
  const camisa=cfg?.vender ? pedido : null;
  const total=cfg?valorPedido(cfg):undefined;
  const pag = document.querySelector('[name=pag]:checked'); if (!pag) return falha('online', 'Escolha como você vai pagar.');
  livre(false);
  try {
    const r = await fetch('/api/inscricao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: v('nome'), nasc: $('nasc').value, fone: v('fone'), resp: v('rnome'), resp_fone: v('rfone'), aut: menor && $('raut').checked, emerg: v('enome'), emerg_fone: v('efone'), saude: v('saude'), camisa,total,escolha: pag.value }) });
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
  const site = await SITE || { musica: 'Até Te Encontrar', youtube: 'https://www.youtube.com/watch?v=gNa42PJJ-m0', abertas: true }, MUSICA = site.musica || 'Música tema', YOUTUBE = site.youtube;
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

// ---------- Camiseta (opcional) ----------
// Só entra no pedido quando a pessoa toca em um tamanho.
let oferta=null, pedido=null, corAtual='Preta', costas=false;
function valorPedido(c){return Math.round((c.preco+(c.vender&&pedido?c.camiseta:0))*100)/100}
async function mostrarCamiseta(c){
  const retry=$('recarregar'), reais=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  retry.hidden=true;
  const resumo=()=>{
    $('resumo').hidden=false;$('r-ins').textContent=reais(c.preco);$('r-linha').hidden=!pedido;
    if(pedido){$('r-cam').textContent='Camiseta '+pedido.cor.toLowerCase()+', '+pedido.tamanho;$('r-val').textContent=reais(c.camiseta)}
    $('soma').textContent=reais(valorPedido(c));
  };
  if(c?.vender===false){$('loja').hidden=true;oferta=c;pedido=null;if(c.preco>0)resumo();return}
  if(!c?.vender || !(c.camiseta>0) || !(c.preco>0)){
    $('adicional').textContent='Não foi possível carregar a opção de camiseta.';
    retry.hidden=false;
    retry.onclick=async()=>{
      retry.disabled=true;
      try{
        const res=await fetch('/api/site?atual='+Date.now(),{cache:'no-store'});
        await mostrarCamiseta(res.ok?await res.json():null);
      }catch{await mostrarCamiseta(null)}
      finally{retry.disabled=false}
    };
    return;
  }
  oferta=c;$('loja').hidden=false;$('variantes').hidden=false;
  $('adicional').textContent=reais(c.camiseta)+' cada.';
  const src=(cor,verso)=>{const k=cor.toLowerCase();return verso?c.fotos?.[k+'Verso']:c.fotos?.[k]||k+'.webp'};
  for(const cor of ['Preta','Bege'])$(cor.toLowerCase()).src=src(cor);
  const pinta=()=>{
    const temVerso=!!src(corAtual,true);if(!temVerso)costas=false;
    $('foto').src=src(corAtual,costas);$('foto').alt='Camiseta '+corAtual.toLowerCase()+' do retiro Até Te Encontrar, '+(costas?'costas':'frente');
    $('lado').hidden=!temVerso;$('lado').textContent=costas?'Ver frente':'Ver costas';
    for(const b of document.querySelectorAll('[data-cor]'))b.setAttribute('aria-pressed',b.dataset.cor===corAtual);
    for(const b of $('tams').children)b.setAttribute('aria-pressed',b.textContent===pedido?.tamanho);
    $('dica').textContent=pedido?'Camiseta '+pedido.cor.toLowerCase()+', tamanho '+pedido.tamanho+', adicionada.':'Toque no tamanho para adicionar. Se não quiser, é só seguir.';
    $('dica').classList.toggle('sim',!!pedido);$('tirar').hidden=!pedido;resumo();
  };
  for(const b of document.querySelectorAll('[data-cor]'))b.onclick=()=>{corAtual=b.dataset.cor;costas=false;if(pedido)pedido={...pedido,cor:corAtual};pinta()};
  $('tams').replaceChildren(...['PP','P','M','G','GG','XG','XGG'].map(t=>{const b=document.createElement('button');b.type='button';b.textContent=t;b.onclick=()=>{pedido={cor:corAtual,tamanho:t};pinta()};return b}));
  $('lado').onclick=()=>{costas=!costas;pinta()};
  $('tirar').onclick=()=>{pedido=null;pinta();$('tams').firstChild.focus({preventScroll:true})};
  pinta();
}
SITE.then(mostrarCamiseta);
