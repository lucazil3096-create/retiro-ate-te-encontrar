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
let etapa = 0, oferta = null, costas = false;
// Quantidade de camisetas por tamanho. Vazio quer dizer que a pessoa não quer camiseta.
const pedido = {};
const qtd = () => Object.values(pedido).reduce((a, b) => a + b, 0);
const telas = [...document.querySelectorAll('[data-etapa]')];
const semLoja = () => oferta?.vender === false;
const rotulo = () => etapa===3?'Confirmar inscrição':etapa===2&&$('sem').checked?'Continuar sem camiseta':'Continuar';
const mostraEtapa = (n, rolar = true) => {
  if(n===2 && semLoja()) n = etapa>2?1:3;
  etapa = n; telas.forEach((t,i)=> t.hidden = i !== n);
  const pos = semLoja()&&n>2?n-1:n;
  $('etapa-atual').textContent = 'Etapa ' + (pos+1) + ' de ' + (semLoja()?3:4) + (n===2?', opcional':'');
  document.querySelectorAll('.trilho i').forEach((el,i)=>{el.classList.toggle('ativo',i<=pos);el.hidden=semLoja()&&i===3});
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
  const cfg=oferta || await SITE;
  if (etapa===2) {
    if($('com').checked && !qtd()) return falha('com','Escolha a quantidade de pelo menos um tamanho, ou marque "Não quero camiseta".');
    return mostraEtapa(3);
  }
  const camisas=cfg?.vender ? pedido : {};
  const total=cfg?valorPedido(cfg):undefined;
  const pag = document.querySelector('[name=pag]:checked'); if (!pag) return falha('online', 'Escolha como você vai pagar.');
  livre(false);
  try {
    const r = await fetch('/api/inscricao', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ nome: v('nome'), idade: $('idade').value, fone: v('fone'), resp: v('rnome'), resp_fone: v('rfone'), aut: menor && $('raut').checked, emerg: v('enome'), emerg_fone: v('efone'), saude: v('saude'), camisas,total,escolha: pag.value }) });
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
const TAMS=['PP','P','M','G','GG','XG','XGG'];
// Começa em "Não quero camiseta". A pessoa pode mudar ou tirar até confirmar.
function valorPedido(c){return Math.round((c.preco+(c.vender?qtd()*c.camiseta:0))*100)/100}
async function mostrarCamiseta(c){
  const retry=$('recarregar'), reais=n=>n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
  retry.hidden=true;
  const linha=(t,x)=>{const p=document.createElement('p'),a=document.createElement('span'),b=document.createElement('b');a.textContent=t;b.textContent=x;p.append(a,b);return p};
  const resumo=()=>{
    $('resumo').hidden=false;$('r-ins').textContent=reais(c.preco);
    $('r-cam').replaceChildren(...TAMS.filter(t=>pedido[t]).map(t=>linha(pedido[t]+(pedido[t]>1?' camisetas ':' camiseta ')+t,reais(pedido[t]*c.camiseta))));
    $('soma').textContent=reais(valorPedido(c));
    $('mexe').hidden=c.vender===false;$('mudar').textContent=qtd()?'Mudar camisetas':'Adicionar camiseta';$('tirar').hidden=!qtd();
    $('ir').textContent=rotulo();
  };
  $('falhou').hidden=true;
  if(c?.vender===false){$('loja').hidden=true;oferta=c;for(const t in pedido)delete pedido[t];if(c.preco>0)resumo();mostraEtapa(etapa,false);return}
  if(!c?.vender || !(c.camiseta>0) || !(c.preco>0)){
    $('falhou').hidden=false;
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
  $('adicional').textContent=reais(c.camiseta)+' cada camiseta';
  const frente=c.fotos?.bege||'camiseta.webp', verso=c.fotos?.begeVerso;
  const pinta=()=>{
    if(!verso)costas=false;
    $('foto').src=costas?verso:frente;$('foto').alt='Camiseta bege do retiro Até Te Encontrar, '+(costas?'costas':'frente');
    $('lado').hidden=!verso;$('lado').textContent=costas?'Ver frente':'Ver costas';
    $('escolhas').hidden=!$('com').checked;
    for(const l of $('tams').children){const n=pedido[l.dataset.t]||0,[menos,mais]=l.querySelectorAll('button');l.querySelector('output').textContent=n;l.classList.toggle('tem',n>0);menos.disabled=!n;mais.disabled=n>=10}
    const n=qtd();$('dica').textContent=n?n+(n>1?' camisetas: ':' camiseta: ')+reais(n*c.camiseta):'Toque no + do seu tamanho.';$('dica').classList.toggle('sim',n>0);
    resumo();
  };
  const tira=()=>{for(const t in pedido)delete pedido[t];$('sem').checked=true;pinta()};
  $('tams').replaceChildren(...TAMS.map(t=>{
    const l=document.createElement('div'),nome=document.createElement('strong'),o=document.createElement('output');l.dataset.t=t;nome.textContent=t;
    const botao=(x,d,rot)=>{const b=document.createElement('button');b.type='button';b.textContent=x;b.setAttribute('aria-label',rot+' tamanho '+t);b.onclick=()=>{const n=Math.min(10,Math.max(0,(pedido[t]||0)+d));if(n)pedido[t]=n;else delete pedido[t];$('erro').hidden=true;pinta()};return b};
    l.append(nome,botao('−',-1,'Tirar uma camiseta'),o,botao('+',1,'Adicionar uma camiseta'));return l}));
  $('sem').onchange=tira;$('com').onchange=()=>{$('erro').hidden=true;pinta()};
  $('lado').onclick=()=>{costas=!costas;pinta()};
  $('tirar').onclick=()=>{tira();$('mudar').focus({preventScroll:true})};
  $('mudar').onclick=()=>{$('com').checked=true;pinta();mostraEtapa(2)};
  pinta();
}
SITE.then(mostrarCamiseta);
