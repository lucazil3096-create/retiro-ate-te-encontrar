const $ = i => document.getElementById(i), av = t => { $('av').textContent = t; };
const C = [['nome', 'Nome'], ['nasc', 'Idade'], ['fone', 'WhatsApp'], ['resp', 'Responsável'], ['resp_fone', 'WhatsApp do responsável'], ['aut', 'Responsável autorizou'], ['emerg', 'Contato de emergência'], ['emerg_fone', 'Telefone de emergência'], ['saude', 'Saúde'], ['escolha', 'Forma de pagamento'], ['status', 'Situação']];
const FORMAS = { '': 'não informado', online: 'Pix ou cartão', pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
const falta = r => r.status === 'Devolvido' ? 'Pagamento devolvido' : r.escolha === 'dinheiro' ? 'Vai pagar em dinheiro' : (r.avisou ? 'Avisou que pagou, confira' : 'Falta pagar') + (r.escolha ? ', ' + FORMAS[r.escolha] : '');
const nz = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const idade = n => /^\d{1,3}$/.test(n) ? +n : 2027 - n.slice(0, 4) - (n.slice(5, 7) + n.slice(8) > '0206' ? 1 : 0); // as primeiras fichas têm a data de nascimento
const el = (t, c, x) => { const e = document.createElement(t); if (c) e.className = c; if (x !== undefined) e.textContent = x; return e; };
let pronto = false, rows = [], site = {}, preco = 0, edit = null, conf = false;
const api = async (rota, method = 'GET', b) => {
  let r; try { r = await fetch('/api/admin/' + rota, { method, headers: b ? { 'content-type': 'application/json' } : {}, body: b && JSON.stringify(b) }); } catch { throw Error('Sem conexão. Confira a internet.'); }
  const d = await r.json().catch(() => ({})); if (r.status === 401 && rota !== 'entrar') fora(); if (!r.ok) throw Error(d.erro || 'Algo deu errado.'); return d;
};
const esconde = () => { for (const b of document.querySelectorAll('.ver[aria-pressed=true]')) b.click(); };
const fora = () => { esconde(); rows = []; $('lista').replaceChildren(); $('app').hidden = true; $('ed').hidden = true; $('login').hidden = false; };
const carregaSite = async () => {
  site = await api('ajustes'); for (const k of ['camiseta','preco', 'parcelas', 'quando', 'onde', 'musica', 'youtube']) $('s-' + k).value = site[k];
  $('vender').value=site.vender?'sim':'nao';
  fotosSite();
  $('s-abertas').value = site.abertas ? 'sim' : 'nao'; mostraErro(); $('tquando').textContent = site.quando;
  $('mpconta').textContent = site.mp ? 'Conectado: ' + site.mp + '. ' + 'Para trocar, cole outro token.' : 'Não conectado. Conecte o Mercado Pago para receber Pix e cartão automaticamente.';
};
const carregaPag = async () => { pronto = !!site.mp; $('conf').hidden = !pronto; };
const mostraErro = () => { $('mperro').hidden = !site.erro; if (site.erro) $('mperro').textContent = 'Último erro, ' + new Date(site.erro.quando).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) + '. ' + site.erro.texto; };
const aba = n => { for (const i of [1, 2]) { $('t' + i).hidden = i !== n; $('tab' + i).className = i === n ? 'f' : ''; $('tab' + i).setAttribute('aria-pressed', i === n); } av(''); };
$('tab1').onclick = () => aba(1); $('tab2').onclick = () => aba(2);
const envia = (id, f) => { $(id).onsubmit = async e => { e.preventDefault(); const b = $(id).querySelector('button.f'), m = $(id).querySelector('.msg'); b.disabled = true; m.className = 'msg'; m.textContent = 'Aguarde...'; try { m.textContent = await f(); } catch (x) { m.className = 'msg ruim'; m.textContent = x.message; } b.disabled = false; m.scrollIntoView({ block: 'nearest' }); }; };
envia('fsite', async () => { const o = Object.fromEntries(['quando', 'onde', 'musica', 'youtube'].map(k => [k, $('s-' + k).value])); await api('ajustes', 'POST', { ...o, fotos:site.fotos, camiseta:+$('s-camiseta').value, vender:$('vender').value==='sim', preco: +$('s-preco').value, parcelas: +$('s-parcelas').value, abertas: $('s-abertas').value === 'sim' }); await carregaSite(); return 'Site atualizado.'; });
envia('fmp', async () => { const d = await api('mercadopago', 'POST', { token: $('token').value }); $('token').value = ''; await carregaSite(); await carregaPag(); return 'Mercado Pago conectado: ' + d.conta + '. Pix e cartão agora confirmam sozinhos.'; });
envia('fsenha', async () => { await api('senha', 'POST', { atual: $('atual').value, nova: $('nova').value }); $('fsenha').reset(); return 'Senha trocada.'; });
const carrega = async () => { const d = await api('inscritos'); preco = d.preco; rows = d.inscritos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')); $('login').hidden = true; $('app').hidden = false; pinta(); };
const visiveis = () => { const q = nz($('busca').value), d = q.replace(/\D/g, ''), f = $('filtro').value; return rows.filter(r => !(f === 'pago' && r.status !== 'Pago' || f === 'falta' && r.status === 'Pago' || f === 'dinheiro' && !(r.status === 'Pendente' && r.escolha === 'dinheiro') || f === 'avisou' && !(r.status === 'Pendente' && r.avisou) || f === 'menor' && idade(r.nasc) >= 18) && (!q || nz(r.nome).includes(q) || d.length > 2 && r.fone.replace(/\D/g, '').includes(d))); };
const conta = () => ({ pg: rows.filter(r => r.status === 'Pago').length, pe: rows.filter(r => r.status !== 'Pago').length, din: rows.filter(r => r.status === 'Pendente' && r.escolha === 'dinheiro').length, men: rows.filter(r => idade(r.nasc) < 18) });
const pinta = () => {
  const k = conta(), vs = visiveis(); $('n1').textContent = k.pg; $('n2').textContent = k.din; $('n3').textContent = k.pe; $('n4').textContent = k.men.length;
  const cartao = r => {
    const p = el('div', 'p'), a = el('div'), b = el('div'), c = el('div', 'a'), i = idade(r.nasc);
    a.append(el('strong', '', r.nome), el('p', '', i + ' anos' + (r.fone ? ', ' + r.fone : '')), el('p', r.status === 'Devolvido' || r.status === 'Pendente' && r.avisou ? 'dev' : 's', r.status === 'Pago' ? 'Pago: ' + (r.forma || 'sem detalhe') : falta(r)));
    if(r.camisa) a.append(el('strong','','Camisetas: '+pedidoDe(r)+' · Total '+Number(r.valor).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})));
    if (i < 18) b.append(el('p', r.aut ? '' : 'al', 'Responsável: ' + (r.resp || 'não informado') + (r.resp_fone ? ', ' + r.resp_fone : '') + (r.aut ? ' (autorizou)' : ' (sem autorização)')));
    b.append(el('p', '', 'Emergência: ' + (r.emerg || 'não informado') + (r.emerg_fone ? ', ' + r.emerg_fone : '')), el('p', '', 'Saúde: ' + (r.saude || 'não informado')));
    if (r.status === 'Pendente' && (r.escolha === 'dinheiro' || r.avisou)) { const s = el('button', '', 'Marcar pago'); s.setAttribute('aria-label', 'Marcar como pago: ' + r.nome); s.onclick = async () => { s.disabled = true; try { await api('inscritos/' + r.id, 'PATCH', { status: 'Pago' }); await carrega(); av(r.nome + ' agora está em Inscritos.'); } catch (e) { av(e.message); s.disabled = false; } }; c.append(s); }
    const e = el('button', '', 'Editar'); e.setAttribute('aria-label', 'Editar ' + r.nome); e.onclick = () => abre(r); c.append(e); p.append(a, b, c); return p;
  };
  const grupo = (t, l) => l.length ? [el('h2', 'gr', t + ' (' + l.length + ')'), ...l.map(cartao)] : [];
  $('lista').replaceChildren(...grupo('Inscritos', vs.filter(r => r.status === 'Pago')), ...grupo('Pendentes', vs.filter(r => r.status !== 'Pago')));
  if (!vs.length) $('lista').append(el('p', 's', rows.length ? 'Ninguém encontrado com essa busca.' : 'Ninguém se inscreveu ainda.'));
};
const abre = r => {
  edit = r; conf = false; $('edt').textContent = r ? 'Editar inscrição' : 'Nova inscrição'; $('del').hidden = !r; $('del').textContent = 'Excluir';
  $('campos').replaceChildren(...C.map(([k, n]) => {
    const l = el('label', '', n), ops = { status: ['Pendente', 'Pago', 'Devolvido'], aut: ['não', 'sim'], escolha: Object.keys(FORMAS) }[k]; let i;
    if (ops) { i = el('select'); for (const o of ops) { const x = el('option', '', k === 'escolha' ? FORMAS[o] : o); x.value = o; i.append(x); } i.value = k === 'aut' ? (r?.aut ? 'sim' : 'não') : k === 'escolha' ? r?.escolha || '' : r?.status || 'Pendente'; }
    else { i = el('input'); i.maxLength = 500; i.value = r?.[k] || ''; if (k === 'nasc') { i.inputMode = 'numeric'; i.maxLength = 3; i.value = r ? idade(r.nasc) : ''; } }
    i.id = 'c-' + k; l.htmlFor = i.id; l.append(i); return l;
  }));
  $('ed').hidden = false; $('ed').scrollIntoView({ block: 'center' }); $('c-nome').focus({ preventScroll: true });
};
$('mao').onclick = () => abre(null); $('canc').onclick = () => { $('ed').hidden = true; };
$('ed').onsubmit = async e => { e.preventDefault(); const o = Object.fromEntries(C.map(([k]) => [k, $('c-' + k).value.trim()])); o.aut = o.aut === 'sim'; try { await api('inscritos' + (edit ? '/' + edit.id : ''), edit ? 'PATCH' : 'POST', o); $('ed').hidden = true; await carrega(); av('Inscrição salva.'); } catch (x) { av(x.message); } };
$('del').onclick = async () => { if (!conf) { conf = true; $('del').textContent = edit.status === 'Pago' ? 'Já pagou. Toque de novo para excluir' : 'Toque de novo para excluir'; return; } try { await api('inscritos/' + edit.id, 'DELETE'); $('ed').hidden = true; await carrega(); av('Inscrição excluída.'); } catch (x) { av(x.message); } };
$('conf').onclick = async () => { $('conf').disabled = true; av('Conferindo no Mercado Pago...'); try { const v = Math.ceil(conta().pe / 10); for (let i = 0; i < v; i++) await api('conferir', 'POST'); await carrega(); av(v ? 'Pagamentos conferidos.' : 'Nenhum pagamento pendente.'); } catch (x) { av(x.message); } $('conf').disabled = false; };
$('busca').oninput = pinta; $('filtro').onchange = pinta;
$('login').onsubmit = async e => { e.preventDefault(); $('lerro').textContent = ''; $('lbt').disabled = true; try { await api('entrar', 'POST', { senha: $('senha').value.trim() }); $('senha').value = ''; esconde(); await carrega(); await carregaSite(); await carregaPag(); aba(pronto ? 1 : 2); } catch (x) { $('lerro').textContent = x.message; } $('lbt').disabled = false; };
for (const b of document.querySelectorAll('.ver')) b.onclick = () => { const i = $(b.getAttribute('aria-controls')), v = i.type === 'password'; i.type = v ? 'text' : 'password'; b.textContent = v ? 'Esconder senha' : 'Mostrar senha'; b.setAttribute('aria-pressed', v); };
$('sair').onclick = async () => { try { await api('sair', 'POST'); fora(); } catch (x) { av(x.message); } };
const lim = s => String(s ?? '').normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\n\x20-\x7e\xa0-\xff]/g, '');
const junta = (...a) => a.filter(Boolean).join('\n');
(async () => { try { await carrega(); await carregaSite(); await carregaPag(); av(''); } catch (x) { fora(); if (x.message !== 'Entre com a senha.') $('lerro').textContent = x.message;} })();

// Um PDF só, em A4 de pé: recepção e dados principais de cada inscrição.
const tel = s => { const n = String(s || '').replace(/\D/g, ''), m = /^(\d\d)(\d{4,5})(\d{4})$/.exec(n); return m ? '(' + m[1] + ') ' + m[2] + '-' + m[3] : String(s || ''); };
const contato = r => {
  const so = t => String(t || '').replace(/\D/g, ''), menor = idade(r.nasc) < 18;
  const em = junta(r.emerg, tel(r.emerg_fone));
  const re = menor && (r.resp || r.resp_fone) && so(r.resp_fone) !== so(r.emerg_fone) ? junta('Resp.: ' + (r.resp || ''), tel(r.resp_fone)) : '';
  return junta(em, re, menor && !r.aut ? 'SEM AUTORIZAÇÃO' : '') || 'Não informado';
};
$('pdf').onclick = async () => {
  try { await carrega(); } catch (err) { return av(err.message); }
  if (!rows.length) return av('A lista está vazia.');
  const doc = new window.jspdf.jsPDF({ format: 'a4' });
  const grupos = [rows.filter(r => r.status === 'Pago'), rows.filter(r => r.status !== 'Pago')];
  const arte = new Image(); arte.src = 'arte.jpg';
  try {
    await arte.decode();
    for (const [x, y, w, h, left, width] of [[86, 1099, 215, 210, 12, 17], [140, 477, 920, 405, 32, 38]]) {
      const c = document.createElement('canvas'); c.width = w; c.height = h;
      c.getContext('2d').drawImage(arte, x, y, w, h, 0, 0, w, h);
      doc.addImage(c.toDataURL('image/jpeg', .96), 'JPEG', left, 10, width, width * h / w);
    }
  } catch { av('Não foi possível carregar a arte.'); }
  doc.setTextColor(29, 23, 20).setFont('helvetica', 'bold').setFontSize(17).text('Lista de inscrições', 198, 16, { align: 'right' });
  doc.setFont('helvetica', 'normal').setFontSize(10).text(lim(site.quando), 198, 22, { align: 'right' });
  doc.text('Gerada em ' + new Date().toLocaleDateString('pt-BR'), 198, 27, { align: 'right' });
  const saldo = grupos[1].filter(r => r.status === 'Pendente').reduce((s, r) => s + Number(r.valor ?? preco), 0);
  doc.setFont('helvetica', 'bold').setFontSize(11);
  ['Total: ' + rows.length, 'Pagos: ' + grupos[0].length, 'Pendentes: ' + grupos[1].length, 'A receber: ' + saldo.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }).replace(/\s/g, ' ')].forEach((t, i) => doc.text(t, [12, 48, 84, 134][i], 38));
  let y = 43;
  grupos.forEach((lista, g) => {
    if (!lista.length) return;
    if (y > 250) { doc.addPage(); y = 13; }
    doc.autoTable({ startY: y, margin: { left: 12, right: 12, top: 13, bottom: 16 }, theme: 'grid', rowPageBreak: 'avoid',
      head: [['Nº', g ? 'Pendentes' : 'Pagos', 'Emergência / responsável', 'Alergia e saúde', 'Pagamento', 'Presença']],
      body: lista.map((r, i) => [i + 1, junta(r.nome, tel(r.fone), idade(r.nasc) + ' anos'), contato(r), r.saude || '-', g ? (r.status === 'Devolvido' ? 'Devolvido' : r.avisou ? 'Conferir' : r.escolha === 'dinheiro' ? 'Dinheiro' : 'Pendente') : junta('Pago', r.forma), ''].map(lim)),
      styles: { font: 'helvetica', fontSize: 9.5, cellPadding: 1.8, valign: 'middle', textColor: [29, 23, 20], lineColor: [160, 150, 142], lineWidth: .1, overflow: 'linebreak' },
      headStyles: { fillColor: g ? [151, 62, 15] : [44, 36, 32], textColor: 255, fontStyle: 'bold' },
      columnStyles: { 0: { cellWidth: 9 }, 1: { cellWidth: 50 }, 2: { cellWidth: 47 }, 4: { cellWidth: 28 }, 5: { cellWidth: 19 } },
      didParseCell: ({ section, column, cell }) => { if (section === 'body' && column.index === 1) cell.styles.fontStyle = 'bold'; },
      didDrawCell: ({ section, column, cell }) => {
        if (section === 'body' && (column.index === 5 || (g && column.index === 4)))
          doc.setDrawColor(50).setLineWidth(.3).rect(cell.x + cell.width - (column.index === 5 ? 12.5 : 7.5), cell.y + cell.height / 2 - 3, 6, 6);
      }
    });
    y = doc.lastAutoTable.finalY + 6;
  });
  const n = doc.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    doc.setPage(i).setFont('helvetica', 'normal').setFontSize(9).setTextColor(65);
    doc.text('Contém dados pessoais e de saúde. Uso só da equipe do retiro.', 12, 289);
    doc.text(i + ' / ' + n, 198, 289, { align: 'right' });
  }
  doc.save('inscricoes-retiro.pdf'); av('PDF gerado.');
};

function fotosSite(){
  $('fotos').replaceChildren();
  for(const k of ['bege','begeVerso']){
    const label=el('label','',k==='bege'?'Foto da camiseta, frente':'Foto da camiseta, costas');
    const input=el('input'),img=el('img'),reset=el('button','','Restaurar');
    input.type='file';input.accept='image/*';reset.type='button';img.width=96;
    function mostra(){
      const src=site.fotos[k]||(k==='bege'?'camiseta.webp':'');
      img.hidden=!src;if(src)img.src=src;
    }
    mostra();
    reset.onclick=()=>{delete site.fotos[k];input.value='';mostra()};
    input.onchange=async()=>{
      if(!input.files.length)return;
      const save=$('fsite').querySelector('.f');
      save.disabled=true;
      try{
        const bitmap=await createImageBitmap(input.files[0]),cv=el('canvas');
        const escala=Math.min(1,900/Math.max(bitmap.width,bitmap.height));
        cv.width=bitmap.width*escala;cv.height=bitmap.height*escala;
        cv.getContext('2d').drawImage(bitmap,0,0,cv.width,cv.height);
        bitmap.close();
        const foto=cv.toDataURL('image/webp',.82);
        if(!foto.startsWith('data:image/webp')||foto.length>200000)throw Error();
        site.fotos[k]=foto;mostra();
      }catch{av('Use uma foto menor em um navegador com suporte a WebP.')}
      finally{save.disabled=false}
    };
    label.append(input);$('fotos').append(label,img,reset);
  }
}

// O pedido é guardado como '2 M, 1 G'. Os primeiros foram guardados como 'Bege M'.
const pecas=r=>String(r.camisa||'').split(', ').filter(Boolean).map(x=>{const a=x.split(' ');return [a.pop(),+a[0]||1]});
const pedidoDe=r=>pecas(r).map(([t,n])=>n+' '+t).join(', ');
function pdfCamisetas(lista){
  const doc=new window.jspdf.jsPDF({format:'a4'});
  const pedidos=lista.filter(r=>r.camisa&&['Pago','Pendente'].includes(r.status));
  if(!pedidos.length)return null;
  const soma=(l,t)=>l.reduce((s,r)=>s+pecas(r).reduce((a,[x,n])=>a+(!t||x===t?n:0),0),0);
  const total=soma(pedidos),pagos=soma(pedidos.filter(r=>r.status==='Pago'));
  const estilo={margin:{left:12,right:12,top:23,bottom:16},styles:{fontSize:10,cellPadding:2.4,valign:'middle'},bodyStyles:{textColor:[24,20,18]},headStyles:{fillColor:[64,42,32]},alternateRowStyles:{fillColor:[249,245,238]},rowPageBreak:'avoid'};
  doc.setFont('helvetica','bold').setFontSize(20).text('Pedidos de camisetas',12,30);
  doc.setFontSize(11).text('Camisetas: '+total+'     Pagas: '+pagos+'     Pendentes: '+(total-pagos),12,40);
  const grade=['PP','P','M','G','GG','XG','XGG'].map(t=>{
    const conta=status=>soma(pedidos.filter(r=>r.status===status),t);
    const pg=conta('Pago'),pe=conta('Pendente');
    return [t,pg,pe,pg+pe];
  }).filter(l=>l[3]);
  doc.autoTable({...estilo,startY:47,head:[['Tamanho','Pagas','Pendentes','Total']],body:grade,foot:[['Total',...[1,2,3].map(i=>grade.reduce((s,l)=>s+l[i],0))]],footStyles:{fillColor:[129,68,36]}});
  doc.autoTable({...estilo,startY:doc.lastAutoTable.finalY+10,head:[['Nome','Telefone / WhatsApp','Pedido','Pagamento','Entregue']],body:pedidos.map(r=>[r.nome,r.fone||'Sem telefone',pedidoDe(r),r.status,'']),columnStyles:{0:{cellWidth:58},1:{cellWidth:41}},didDrawCell:d=>{if(d.section==='body'&&d.column.index===4)doc.setDrawColor(75).rect(d.cell.x+d.cell.width/2-2.5,d.cell.y+d.cell.height/2-2.5,5,5)}});
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i);doc.setTextColor(96,58,34).setFontSize(10).text('ATÉ TE ENCONTRAR   /   CAMISETAS',12,14).text(new Date().toLocaleDateString('pt-BR'),198,14,{align:'right'}).text('Uso da equipe',12,288).text(i+' / '+n,198,288,{align:'right'});
  }
  return doc;
}
$('pedidos').onclick=async()=>{
  try{
    await carrega();
    const doc=pdfCamisetas(rows);
    if(!doc)return av('Ainda não há pedidos de camiseta.');
    doc.save('pedidos-camisetas.pdf');
  }catch(e){av(e.message)}
};
