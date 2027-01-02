/* Export deníku: datum jako nadpis, pod ním zápis. Zkopírování (s formátováním), Word nebo text. Vše vzniká v prohlížeči, nikam se neposílá. */
OS.exportDenik = (() => {
const {$, $$, esc, ymd, pd, todayS, longDate} = OS;
const title = d => { const s = longDate(pd(d)); return s[0].toUpperCase()+s.slice(1); };
const list = () => { if(!OS.V) return []; const a = $('#xFrom').value, b = $('#xTo').value; return Object.entries(OS.V.journal).filter(([d,e])=>!e.deleted && (e.text||'').trim() && (!a || d>=a) && (!b || d<=b)).sort((x,y)=>x[0].localeCompare(y[0])).map(([d,e])=>({h:title(d), q:$('#xQ').checked && !e.free ? e.q||'' : '', p:e.text.trim().split(/\r?\n/)})); };
const text = L => L.map(x=>x.h+'\n\n'+(x.q ? x.q+'\n\n' : '')+x.p.join('\n')).join('\n\n\n')+'\n';
const html = L => L.map(x=>'<h2>'+esc(x.h)+'</h2>'+(x.q ? '<p><em>'+esc(x.q)+'</em></p>' : '')+x.p.join('\n').split(/\n{2,}/).map(p=>'<p>'+esc(p).replace(/\n/g,'<br>')+'</p>').join('')).join('');

/* malý .docx: zip bez komprese se třemi povinnými částmi a styly */
const te = new TextEncoder();
const CRC = (()=>{ const t = []; for(let n=0;n<256;n++){ let c = n; for(let k=0;k<8;k++) c = c&1 ? 0xEDB88320^(c>>>1) : c>>>1; t[n] = c>>>0; } return t; })();
const crc = u => { let c = ~0; for(const b of u) c = CRC[(c^b)&255]^(c>>>8); return (~c)>>>0; };
function zip(files){
  const out = [], dir = []; let off = 0, dl = 0; const le = (n,l) => Array.from({length:l},(_,i)=>(n>>>(8*i))&255);
  const now = new Date(), tm = now.getHours()<<11|now.getMinutes()<<5, dt = (now.getFullYear()-1980)<<9|(now.getMonth()+1)<<5|now.getDate();
  for(const [n,s] of files){
    const nb = te.encode(n), b = te.encode(s), h = [...le(20,2),...le(0x800,2),...le(0,2),...le(tm,2),...le(dt,2),...le(crc(b),4),...le(b.length,4),...le(b.length,4),...le(nb.length,2),...le(0,2)];
    const loc = new Uint8Array([0x50,0x4b,3,4,...h]), cen = new Uint8Array([0x50,0x4b,1,2,...le(20,2),...h,...le(0,2),...le(0,2),...le(0,2),...le(0,4),...le(off,4)]);
    out.push(loc, nb, b); dir.push(cen, nb); off += loc.length+nb.length+b.length; dl += cen.length+nb.length;
  }
  return new Blob([...out, ...dir, new Uint8Array([0x50,0x4b,5,6,0,0,0,0,...le(files.length,2),...le(files.length,2),...le(dl,4),...le(off,4),0,0])], {type:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'});
}
function docx(L){
  const x = s => esc(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g,''), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"', X = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', ct = 'application/vnd.openxmlformats-officedocument.wordprocessingml.', rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
  const par = (t, st, i) => '<w:p>'+(st ? '<w:pPr><w:pStyle w:val="'+st+'"/></w:pPr>' : '')+(t ? '<w:r>'+(i ? '<w:rPr><w:i/></w:rPr>' : '')+'<w:t xml:space="preserve">'+x(t)+'</w:t></w:r>' : '')+'</w:p>';
  const body = L.map(e=>par(e.h,'Heading1')+(e.q ? par(e.q,'',true) : '')+e.p.map(t=>par(t)).join('')).join('');
  return zip([
    ['[Content_Types].xml', X+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="'+ct+'document.main+xml"/><Override PartName="/word/styles.xml" ContentType="'+ct+'styles+xml"/></Types>'],
    ['_rels/.rels', X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'officeDocument" Target="word/document.xml"/></Relationships>'],
    ['word/_rels/document.xml.rels', X+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+rel+'styles" Target="styles.xml"/></Relationships>'],
    ['word/styles.xml', X+'<w:styles '+W+'><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="24"/><w:lang w:val="cs-CZ"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="120" w:line="288" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:spacing w:before="480" w:after="120"/><w:outlineLvl w:val="0"/></w:pPr><w:rPr><w:b/><w:sz w:val="32"/></w:rPr></w:style></w:styles>'],
    ['word/document.xml', X+'<w:document '+W+'><w:body>'+body+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1417" w:right="1417" w:bottom="1417" w:left="1417" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>']
  ]);
}
async function give(blob, name){ // na telefonu nabídka sdílení (Uložit do Souborů, jiná appka), jinak stažení
  const f = new File([blob], name, {type:blob.type});
  if(matchMedia('(pointer:coarse)').matches && navigator.canShare && navigator.canShare({files:[f]})){ try{ await navigator.share({files:[f]}); return true; }catch(e){ if(e.name==='AbortError') return false; } }
  OS.download(name, blob, blob.type); return true;
}
async function copy(L){
  const t = text(L);
  try{ await navigator.clipboard.write([new ClipboardItem({'text/html':new Blob([html(L)],{type:'text/html'}), 'text/plain':new Blob([t],{type:'text/plain'})})]); }catch(e){ await navigator.clipboard.writeText(t); }
}
const pl = n => n+' '+(n===1 ? 'zápis' : n>1&&n<5 ? 'zápisy' : 'zápisů');
function info(){ const n = list().length; $('#xInfo').textContent = n ? 'Vybráno: '+pl(n)+'.' : 'V tomto období nemáš žádný zápis.'; $$('[data-xo]').forEach(b=>b.disabled = !n); }
function preset(k){
  const t = new Date(), y = t.getFullYear(), m = t.getMonth(), [a,b] = k==='mesic' ? [new Date(y,m,1), new Date(y,m+1,0)] : k==='minuly' ? [new Date(y,m-1,1), new Date(y,m,0)] : k==='rok' ? [new Date(y,0,1), new Date(y,11,31)] : [];
  $('#xFrom').value = a ? ymd(a) : ''; $('#xTo').value = b ? ymd(b) : ''; mark(k); info();
}
const mark = k => $$('[data-xp]').forEach(b=>b.classList.toggle('on', b.dataset.xp===k));
function open(){ if(!OS.V){ OS.askUnlock(); return; } preset('mesic'); OS.openOv('#ovX'); }
$('#xf').addEventListener('submit', e=>e.preventDefault());
$('#xf').addEventListener('change', e=>{ if(e.target.type==='date') mark(''); info(); });
document.addEventListener('click', async e=>{
  if(e.target.closest('[data-jexp]')){ open(); return; }
  const p = e.target.closest('[data-xp]'); if(p){ preset(p.dataset.xp); return; }
  const o = e.target.closest('[data-xo]'); if(!o || !OS.V) return; const L = list(); if(!L.length) return;
  const name = 'denik-'+($('#xFrom').value && $('#xTo').value ? $('#xFrom').value+'-az-'+$('#xTo').value : todayS());
  try{
    if(o.dataset.xo==='copy'){ await copy(L); OS.toast('Zkopírováno: '+pl(L.length)+'. Vlož je do svého deníku.'); }
    else if(await give(o.dataset.xo==='docx' ? docx(L) : new Blob(['\ufeff'+text(L)], {type:'text/plain;charset=utf-8'}), name+(o.dataset.xo==='docx' ? '.docx' : '.txt'))) OS.toast('Hotovo: '+pl(L.length)+'.');
  }catch(x){ OS.toast('Nepovedlo se. Zkus jinou možnost exportu.'); }
});
return {open};
})();
