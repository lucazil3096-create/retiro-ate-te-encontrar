const $ = i => document.getElementById(i), av = t => { $('av').textContent = t; };
const C = [['nome', 'Nome'], ['nasc', 'Nascimento'], ['fone', 'WhatsApp'], ['resp', 'Responsável'], ['resp_fone', 'WhatsApp do responsável'], ['aut', 'Responsável autorizou'], ['emerg', 'Contato de emergência'], ['emerg_fone', 'Telefone de emergência'], ['saude', 'Saúde'], ['escolha', 'Forma de pagamento'], ['status', 'Situação']];
const FORMAS = { '': 'não informado', online: 'Pix ou cartão', pix: 'Pix', cartao: 'Cartão', dinheiro: 'Dinheiro' };
const falta = r => r.status === 'Devolvido' ? 'Pagamento devolvido' : r.escolha === 'dinheiro' ? 'Vai pagar em dinheiro' : (r.avisou ? 'Avisou que pagou, confira' : 'Falta pagar') + (r.escolha ? ', ' + FORMAS[r.escolha] : '');
const nz = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
const idade = n => 2027 - n.slice(0, 4) - (n.slice(5, 7) + n.slice(8) > '0206' ? 1 : 0), br = n => n.split('-').reverse().join('/');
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
    a.append(el('strong', '', r.nome), el('p', '', i + ' anos no retiro' + (r.fone ? ', ' + r.fone : '')), el('p', r.status === 'Devolvido' || r.status === 'Pendente' && r.avisou ? 'dev' : 's', r.status === 'Pago' ? 'Pago: ' + (r.forma || 'sem detalhe') : falta(r)));
    if(r.camisa) a.append(el('strong','','Camiseta '+r.camisa+' · Total '+Number(r.valor).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})));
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
    else { i = el('input'); i.maxLength = 500; if (k === 'nasc') i.type = 'date'; i.value = r?.[k] || ''; }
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
const cel = s => { s = String(s ?? ''); if (/^[=+\-@]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
$('csv').onclick = () => { const u = URL.createObjectURL(new Blob(['\ufeff' + [[...C.map(c => c[1]), 'Como foi pago'], ...rows.map(r => [...C.map(([k]) => k === 'nasc' ? br(r.nasc) : k === 'aut' ? (r.aut ? 'sim' : 'não') : k === 'escolha' ? FORMAS[r.escolha] : r[k]), r.forma])].map(l => l.map(cel).join(';')).join('\r\n')], { type: 'text/csv' })), a = el('a'); a.href = u; a.download = 'inscritos-retiro.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(u), 5000); };
const lim = s => String(s ?? '').normalize('NFC').replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/[\u2013\u2014]/g, '-').replace(/[^\n\x20-\x7e\xa0-\xff]/g, '');
const junta = (...a) => a.filter(Boolean).join('\n');
$('pdf').onclick = async () => {
  try { await carrega(); } catch (x) { return av(x.message); }
  if (!rows.length) return av('A lista está vazia.');
  const doc = new window.jspdf.jsPDF({ orientation: 'landscape', format: 'a4' }), k = conta();
  doc.setProperties({ title: 'Inscrições do retiro Até Te Encontrar' });
  doc.setTextColor(29, 23, 20).setFont('helvetica', 'bold').setFontSize(20).text('Inscrições do retiro Até Te Encontrar', 12, 18);
  doc.setFont('helvetica', 'normal').setFontSize(10.5).text(lim(site.quando + '. ' + site.onde) + '. R$ ' + preco + ' por pessoa.', 12, 25);
  doc.text('Lista gerada em ' + new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).replace(',', ' às') + '.', 12, 30.5);
  const soma = f => 'R$ ' + rows.filter(r => r.status === 'Pago' && f(r)).reduce((s, r) => s + r.valor, 0).toLocaleString('pt-BR'), din = r => r.forma === 'Dinheiro';
  [['Inscritos, já pagaram', k.pg], ['Pendentes', k.pe], ['Recebido em dinheiro', soma(din)], ['Pix e cartão, sem tarifas', soma(r => !din(r))], ['Menores de 18', k.men.length], ['Sem autorização', k.men.filter(r => !r.aut).length]].forEach(([n, v], i) => { const x = 12 + i * 46; doc.setFont('helvetica', 'bold').setFontSize(18).text(String(v), x, 42); doc.setFont('helvetica', 'normal').setFontSize(10).text(n, x, 47.5); });
  let yy = 56;
  for (const [t, l] of [['Inscritos', rows.filter(r => r.status === 'Pago')], ['Pendentes', rows.filter(r => r.status !== 'Pago')]]) {
    if (yy > 165) { doc.addPage(); yy = 18; }
    doc.setTextColor(29, 23, 20).setFont('helvetica', 'bold').setFontSize(14).text(t + ' (' + l.length + ')', 12, yy);
    if (!l.length) { doc.setFont('helvetica', 'normal').setFontSize(10).text('Ninguém aqui por enquanto.', 12, yy + 6); yy += 16; continue; }
  doc.autoTable({ startY: yy + 3, margin: { left: 12, right: 12, top: 14, bottom: 16 }, theme: 'grid', rowPageBreak: 'avoid',
    head: [['Nº', 'Nome', 'Nascimento', 'WhatsApp', 'Responsável', 'Emergência', 'Saúde', 'Pagamento e camiseta']],
    body: l.map((r, i) => { const a = idade(r.nasc); return [i + 1, r.nome, junta(br(r.nasc), a + ' anos'), r.fone, a < 18 ? junta(r.resp || 'Não informado', r.resp_fone, r.aut ? 'Autorizou' : 'SEM AUTORIZAÇÃO') : '-', junta(r.emerg, r.emerg_fone), r.saude || 'Não informado', junta(r.status === 'Pago' ? junta('PAGO', r.forma) : falta(r), r.camisa && 'Camiseta ' + r.camisa)].map(lim); }),
    styles: { font: 'helvetica', fontSize: 9, cellPadding: 2, textColor: [29, 23, 20], lineColor: [143, 129, 120], lineWidth: .1, overflow: 'linebreak' }, headStyles: { fillColor: [29, 23, 20], textColor: 255, fontStyle: 'bold' },
    columnStyles: { 0: { cellWidth: 10 }, 1: { cellWidth: 45, fontStyle: 'bold' }, 2: { cellWidth: 24 }, 3: { cellWidth: 30 }, 4: { cellWidth: 42 }, 5: { cellWidth: 40 }, 7: { cellWidth: 34 } } });
    yy = doc.lastAutoTable.finalY + 12;
  }
  const n = doc.getNumberOfPages(); for (let i = 1; i <= n; i++) { doc.setPage(i).setFont('helvetica', 'normal').setFontSize(9).setTextColor(90, 77, 69); doc.text('Contém dados pessoais e de saúde. Uso só da equipe do retiro.', 12, 203); doc.text('Página ' + i + ' de ' + n, 285, 203, { align: 'right' }); }
  doc.save('inscricoes-retiro.pdf'); av('PDF gerado: ' + k.pg + (k.pg === 1 ? ' inscrito' : ' inscritos') + ' e ' + k.pe + (k.pe === 1 ? ' pendente.' : ' pendentes.'));
};
(async () => { try { await carrega(); await carregaSite(); await carregaPag(); av(''); } catch (x) { fora(); if (x.message !== 'Entre com a senha.') $('lerro').textContent = x.message;} })();

$('recepcao').onclick = async () => {
  try { await carrega(); } catch (err) { return av(err.message); }
  if (!rows.length) return av('A lista está vazia.');
  const doc = new window.jspdf.jsPDF({orientation:'landscape',format:'a4'});
  const grupos = [rows.filter(r=>r.status==='Pago'), rows.filter(r=>r.status!=='Pago')];
  const arte = new Image();
  arte.src = 'arte.jpg';
  try {
    await arte.decode();
    for (const [x,y,w,h,left,width] of [[86,1099,215,210,12,21],[140,477,920,405,36,48]]) {
      const c=document.createElement('canvas');
      c.width=w; c.height=h;
      c.getContext('2d').drawImage(arte,x,y,w,h,0,0,w,h);
      doc.addImage(c.toDataURL('image/jpeg',.96),'JPEG',left,10,width,width*h/w);
    }
  } catch { av('Não foi possível carregar a arte.'); }
  doc.setTextColor(41,31,26).setFont('helvetica','bold').setFontSize(18).text('Lista da recepção',285,17,{align:'right'});
  doc.setFontSize(10).text('Retiro Até Te Encontrar',285,23,{align:'right'});
  doc.setFont('helvetica','normal').text(lim(site.quando),285,29,{align:'right'});
  doc.setFillColor(246,239,230).roundedRect(12,35,273,15,2,2,'F');
  const saldo=grupos[1].reduce((s,r)=>s+Number(r.valor??preco),0);
  ['Total  '+rows.length,'Pagos  '+grupos[0].length,'Pendentes  '+grupos[1].length,'A receber  R$ '+saldo.toFixed(2).replace('.',',')].forEach((v,i)=>doc.setFont('helvetica','bold').setFontSize(11).text(v,[17,75,133,200][i],44));
  let y=55;
  grupos.forEach((lista,g)=>{
    if(!lista.length)return;
    if(y>165){doc.addPage();y=13;}
    doc.autoTable({startY:y,margin:{left:12,right:12,top:13,bottom:17},rowPageBreak:'avoid',
      head:[['Nº',(g?'Pendentes':'Pagos')+'  /  A a Z','Responsável','Emergência','Saúde','Camiseta','Pagamento','Presença']],
      body:lista.map((r,i)=>[i+1,lim(junta(r.nome,idade(r.nasc)+' anos',r.fone)),idade(r.nasc)<18?lim(junta(r.resp||'Não informado',r.resp_fone,r.aut?'Autorizou':'CONFERIR AUTORIZAÇÃO')):'-',lim(junta(r.emerg||'Não informado',r.emerg_fone)),lim(r.saude||'Não informado'),r.camisa||'-',g?(r.status==='Devolvido'?'Devolvido':r.avisou?'Conferir':r.escolha==='dinheiro'?'Dinheiro':'Pendente'):'Pago '+lim(r.forma||''),'']),
      styles:{fontSize:9.5,minCellHeight:10,cellPadding:2,valign:'middle',textColor:[41,31,26]},
      headStyles:{fillColor:g?[151,62,15]:[44,36,32],textColor:255},
      alternateRowStyles:{fillColor:[247,245,242]},
      columnStyles:{0:{cellWidth:10},1:{cellWidth:52,fontStyle:'bold'},2:{cellWidth:46},3:{cellWidth:44},5:{cellWidth:23},6:{cellWidth:35},7:{cellWidth:21}},
      didDrawCell:({section,column,cell})=>{
        if(section==='body'&&(column.index===7||(g&&column.index===6)))
          doc.setDrawColor(50).setLineWidth(.3).rect(cell.x+cell.width-(column.index===7?14.5:9),cell.y+cell.height/2-3,6,6);
      }
    });
    y=doc.lastAutoTable.finalY+6;
  });
  const n=doc.getNumberOfPages();
  for(let i=1;i<=n;i++){
    doc.setPage(i).setFont('helvetica','normal').setFontSize(9).setTextColor(65);
    doc.text('Marque X ao receber e registre no painel. Confirme a presença separadamente. Contém dados pessoais e de saúde, uso só da equipe.',12,203);
    doc.text(i+' / '+n,285,203,{align:'right'});
  }
  doc.save('recepcao-retiro.pdf');
};

function fotosSite(){
  $('fotos').replaceChildren();
  for(const k of ['preta','bege','pretaVerso','begeVerso']){
    const label=el('label','',k.replace('Verso',' · costas')+(k.includes('Verso')?'':' · frente'));
    const input=el('input'),img=el('img'),reset=el('button','','Restaurar');
    input.type='file';input.accept='image/*';reset.type='button';img.width=96;
    function mostra(){
      const src=site.fotos[k]||(k.includes('Verso')?'':k+'.webp');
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

function pdfCamisetas(lista){
  const doc=new window.jspdf.jsPDF({format:'a4'});
  const pedidos=lista.filter(r=>r.camisa&&['Pago','Pendente'].includes(r.status));
  if(!pedidos.length)return null;
  const pagos=pedidos.filter(r=>r.status==='Pago').length;
  const estilo={margin:{left:12,right:12,top:23,bottom:16},styles:{fontSize:10,cellPadding:2.4,valign:'middle'},bodyStyles:{textColor:[24,20,18]},headStyles:{fillColor:[64,42,32]},alternateRowStyles:{fillColor:[249,245,238]},rowPageBreak:'avoid'};
  doc.setFont('helvetica','bold').setFontSize(20).text('Pedidos de camisetas',12,30);
  doc.setFontSize(11).text(pedidos.length+' peças     /     '+pagos+' pagas     /     '+(pedidos.length-pagos)+' pendentes',12,40);
  const grade=['PP','P','M','G','GG','XG','XGG'].map(t=>{
    const conta=(cor,status)=>pedidos.filter(r=>r.camisa===cor+' '+t&&r.status===status).length;
    const linha=['Preta','Bege'].flatMap(c=>['Pago','Pendente'].map(s=>conta(c,s)));
    return [t,...linha,linha.reduce((a,b)=>a+b,0)];
  }).filter(l=>l[5]);
  doc.autoTable({...estilo,startY:47,head:[['Tam.','Preta paga','Preta pend.','Bege paga','Bege pend.','Total']],body:grade,foot:[['Total',...[1,2,3,4,5].map(i=>grade.reduce((s,l)=>s+l[i],0))]],footStyles:{fillColor:[129,68,36]}});
  doc.autoTable({...estilo,startY:doc.lastAutoTable.finalY+10,head:[['Nome','Telefone / WhatsApp','Cor','Tam.','Pagamento','Entregue']],body:pedidos.map(r=>[r.nome,r.fone||'Sem telefone',...r.camisa.split(' '),r.status,'']),columnStyles:{0:{cellWidth:58},1:{cellWidth:41}},didDrawCell:d=>{if(d.section==='body'&&d.column.index===5)doc.setDrawColor(75).rect(d.cell.x+d.cell.width/2-2.5,d.cell.y+d.cell.height/2-2.5,5,5)}});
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
