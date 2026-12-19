/* Poznámky – rychlý zápis, štítky, vyhledávání, propojení s oblastmi a cíli z plánu, formátování v Markdownu. */
OS.pozn = (() => {
const {esc, uid, fold, pd} = OS;
let editId = null, preview = false, flt = {q:'', tag:'', area:'', inbox:false};
const notes = () => OS.V ? Object.entries(OS.V.notes).filter(([,n])=>!n.deleted).map(([id,n])=>({...n,id})) : [];
const DEF_AREAS = [{id:'prace',name:'Práce a kariéra'},{id:'zdravi',name:'Zdraví a sport'},{id:'finance',name:'Finance'},{id:'vztahy',name:'Vztahy a osobní rozvoj'}];
const areas = () => { const p = OS.V && OS.V.plan; return p && p.areas && p.areas.length ? p.areas : DEF_AREAS; };
const goals = () => { const p = OS.V && OS.V.plan; return p && p.goals ? p.goals.filter(g=>g.status!=='dropped' && g.title) : []; };
const areaName = id => (areas().find(a=>a.id===id)||{}).name || '';
const goalName = id => (goals().find(g=>g.id===id)||{}).title || '';
const fdate = t => { const d = new Date(t||0); return d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear(); };
const titleOf = n => n.title || (n.body||'').split('\n').find(l=>l.trim())?.replace(/^[#>\-*\s\[\]x]+/,'').slice(0,80) || 'Bez názvu';

/* ---- Markdown (bezpečně: nejdřív escapovat) ---- */
const byTitle = t => { const f = fold(t).trim(); return notes().find(n=>fold(titleOf(n)).trim()===f); };
function inline(s){
  s = esc(s);
  s = s.replace(/\[\[([^\]]{1,120})\]\]/g, (m,t)=>'<button type="button" class="wl'+(byTitle(t.replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;/g,"'"))?'':' new')+'" data-wl="'+t+'">'+t+'</button>');
  s = s.replace(/`([^`]+)`/g, '<code>$1</code>');
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*([^*\s][^*]*)\*/g, '$1<i>$2</i>');
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
  return s;
}
function md(src){
  const L = String(src||'').split('\n'); let h = '', list = null, i = 0;
  const close = () => { if(list){ h += '</'+list+'>'; list = null; } };
  while(i < L.length){
    const l = L[i];
    if(/^```/.test(l)){ close(); let c = ''; i++; while(i<L.length && !/^```/.test(L[i])){ c += L[i]+'\n'; i++; } h += '<pre><code>'+esc(c)+'</code></pre>'; i++; continue; }
    let m;
    if((m = l.match(/^(#{1,3})\s+(.*)/))){ close(); h += '<h'+m[1].length+'>'+inline(m[2])+'</h'+m[1].length+'>'; }
    else if((m = l.match(/^\s*[-*]\s+\[( |x|X)\]\s?(.*)/))){ if(list!=='ul'){ close(); h += '<ul>'; list = 'ul'; } const done = m[1]!==' '; h += '<li class="task'+(done?' done':'')+'"><label><input type="checkbox" data-task="'+i+'"'+(done?' checked':'')+'><span>'+inline(m[2])+'</span></label></li>'; }
    else if((m = l.match(/^\s*[-*]\s+(.*)/))){ if(list!=='ul'){ close(); h += '<ul>'; list = 'ul'; } h += '<li>'+inline(m[1])+'</li>'; }
    else if((m = l.match(/^\s*\d+[.)]\s+(.*)/))){ if(list!=='ol'){ close(); h += '<ol>'; list = 'ol'; } h += '<li>'+inline(m[1])+'</li>'; }
    else if((m = l.match(/^>\s?(.*)/))){ close(); h += '<blockquote>'+inline(m[1])+'</blockquote>'; }
    else if(!l.trim()){ close(); }
    else { close(); let p = inline(l); while(i+1<L.length && L[i+1].trim() && !/^(#{1,3}\s|\s*[-*]\s|\s*\d+[.)]\s|>|```)/.test(L[i+1])){ i++; p += '<br>'+inline(L[i]); } h += '<p>'+p+'</p>'; }
    i++;
  }
  close(); return h || '<p class="mut">Prázdná poznámka.</p>';
}

/* ---- data ---- */
function save(id, patch){ const n = OS.V.notes[id] || {created:Date.now()}; OS.V.notes[id] = {...n, ...patch, updated:Date.now()}; OS.vaultChanged(); }
function quick(text){ text = String(text||'').trim(); if(!text || !OS.V) return null; const id = 'n'+uid(); const [first, ...rest] = text.split('\n'); save(id, {title:first.slice(0,120), body:rest.join('\n').trim(), tags:[], area:'', goal:'', inbox:true, created:Date.now()}); return id; }
function remove(id){ const before = OS.clone(OS.V.notes[id]); OS.V.notes[id] = {deleted:true, updated:Date.now()}; OS.vaultChanged(); editId = null; OS.render(); OS.toast('Poznámka smazána', ()=>{ OS.V.notes[id] = {...before, updated:Date.now()}; OS.vaultChanged(); OS.render(); }); }
const recent = n => notes().sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,n);
const snippet = n => (n.body||'').replace(/^\s*[-*]\s+\[( |x|X)\]\s*/gm,'').replace(/^\s*([-*]|\d+[.)])\s+/gm,'').replace(/\[\[([^\]]+)\]\]/g,'$1').replace(/[#>*`]/g,'').replace(/\[([^\]]*)\]\([^)]*\)/g,'$1').replace(/\n+/g,' · ').trim().slice(0,160);

/* ---- seznam ---- */
function filtered(){
  const f = fold(flt.q);
  return notes().filter(n=>(!flt.inbox || n.inbox) && (!flt.tag || (n.tags||[]).includes(flt.tag)) && (!flt.area || n.area===flt.area) && (!f || fold(titleOf(n)+' '+n.body+' '+(n.tags||[]).join(' ')).includes(f)))
    .sort((a,b)=>(b.updated||0)-(a.updated||0));
}
function card(n){
  return `<button type="button" class="ncard" data-nid="${esc(n.id)}"><b>${esc(titleOf(n))}</b>${snippet(n)?'<p>'+esc(snippet(n))+'</p>':''}<div class="tags">${n.inbox?'<span class="tag inbox">K roztřídění</span>':''}${n.area?'<span class="tag area">'+esc(areaName(n.area))+'</span>':''}${(n.tags||[]).map(t=>'<span class="tag">#'+esc(t)+'</span>').join('')}</div><span class="nmeta">${n.goal&&goalName(n.goal)?'Cíl: '+esc(goalName(n.goal))+' · ':''}${fdate(n.updated)}</span></button>`;
}
function listView(){
  const all = notes(), tags = {}; all.forEach(n=>(n.tags||[]).forEach(t=>tags[t]=(tags[t]||0)+1));
  const inb = all.filter(n=>n.inbox).length, list = filtered(), on = (k,v) => flt[k]===v ? ' on' : '';
  const ac = {}; all.forEach(n=>{ if(n.area) ac[n.area] = (ac[n.area]||0)+1; });
  return `<div class="wrap nt"><nav class="flt" aria-label="Filtry">
    <button type="button" class="${!flt.inbox&&!flt.tag&&!flt.area?'on':''}" data-nf="all">Všechny <span>${all.length}</span></button>
    <button type="button" class="${flt.inbox?'on':''}" data-nf="inbox">K roztřídění <span>${inb}</span></button>
    <h3>Oblasti</h3>${areas().map(a=>'<button type="button" class="'+on('area',a.id).trim()+'" data-nf="area" data-v="'+esc(a.id)+'">'+esc(a.name)+' <span>'+(ac[a.id]||0)+'</span></button>').join('')}
    ${Object.keys(tags).length?'<h3>Štítky</h3>'+Object.entries(tags).sort((a,b)=>b[1]-a[1]).map(([t,c])=>'<button type="button" class="'+on('tag',t).trim()+'" data-nf="tag" data-v="'+esc(t)+'">#'+esc(t)+' <span>'+c+'</span></button>').join(''):''}
  </nav><div>
    <form class="qn" data-qnf><input class="inp" data-qn placeholder="Rychlá poznámka… (Enter uloží)" aria-label="Rychlá poznámka"><button type="submit" class="pri">Uložit</button></form>
    <div style="display:flex;gap:8px;margin-top:10px"><input class="inp" type="search" id="nq" value="${esc(flt.q)}" placeholder="Hledat v poznámkách" style="margin:0;flex:1"><button type="button" class="pri" data-nnew>+ Nová poznámka</button></div>
    <div class="nlist" id="nlist">${list.length ? list.map(card).join('') : '<div class="empty" style="grid-column:1/-1">'+(all.length?'Nic neodpovídá filtru.':'Zatím žádné poznámky. Napiš první do rychlého zápisu nahoře.')+'</div>'}</div>
  </div></div>`;
}

/* ---- editor ---- */
function editView(){
  const n = OS.V.notes[editId]; if(!n || n.deleted){ editId = null; return listView(); }
  return `<div class="wrap" style="padding-top:20px;padding-bottom:40px"><div class="ned">
   <button type="button" data-nback style="margin-bottom:10px">← Všechny poznámky</button>
   <input class="ttl" data-nk="title" value="${esc(n.title||'')}" placeholder="Název poznámky" aria-label="Název">
   <div class="g3"><label class="f">Štítky (oddělené čárkou)<input data-nk="tags" value="${esc((n.tags||[]).join(', '))}" placeholder="nápady, kniha, závod"></label>
    <label class="f">Oblast<select data-nk="area"><option value="">Žádná</option>${areas().map(a=>'<option value="'+esc(a.id)+'"'+(n.area===a.id?' selected':'')+'>'+esc(a.name)+'</option>').join('')}</select></label>
    <label class="f">Cíl z plánu<select data-nk="goal"><option value="">Žádný</option>${goals().map(g=>'<option value="'+esc(g.id)+'"'+(n.goal===g.id?' selected':'')+'>'+esc(g.title)+'</option>').join('')}</select></label></div>
   <div class="tb" role="toolbar" aria-label="Formátování">${preview?'':`<button type="button" data-fmt="b" aria-label="Tučně"><b>B</b></button><button type="button" data-fmt="i" aria-label="Kurzíva"><i>I</i></button><button type="button" data-fmt="h">Nadpis</button><button type="button" data-fmt="ul" aria-label="Odrážky">• Seznam</button><button type="button" data-fmt="ol" aria-label="Číslovaný seznam">1. Seznam</button><button type="button" data-fmt="task">☐ Úkol</button><button type="button" data-fmt="a">Odkaz</button><button type="button" data-fmt="wl" title="Odkaz na jinou poznámku">[[ ]]</button>`}<span class="sp"></span><button type="button" data-prev class="${preview?'on':''}">${preview?'Upravit':'Náhled'}</button></div>
   ${preview ? '<div class="md" id="nmd">'+md(n.body)+'</div>' : '<textarea class="nbody" data-nk="body" placeholder="Piš… Formátování: # nadpis, - odrážka, - [ ] úkol, **tučně**, *kurzíva*">'+esc(n.body||'')+'</textarea>'}
   ${backlinks(n)}
   <div class="nact">${n.inbox?'<button type="button" class="pri" data-nsort>Hotovo, roztříděno</button>':''}<button type="button" class="del" data-ndel>Smazat</button><span class="mut" style="font-size:14px;margin-left:auto">Vytvořeno ${fdate(n.created)} · upraveno ${fdate(n.updated)}</span></div>
  </div></div>`;
}

function backlinks(n){
  const f = fold(titleOf(n)).trim(); if(!f) return '';
  const bl = notes().filter(x=>x.id!==editId && /\[\[/.test(x.body||'') && [...(x.body||'').matchAll(/\[\[([^\]]{1,120})\]\]/g)].some(m=>fold(m[1]).trim()===f));
  return bl.length ? '<div class="blinks"><h3>Odkazují sem</h3>'+bl.map(x=>'<button type="button" data-nid="'+esc(x.id)+'">'+esc(titleOf(x))+'</button>').join('')+'</div>' : '';
}
function render(v, sub){
  const nn = OS.V ? notes() : [], inb = nn.filter(n=>n.inbox).length;
  const band = `<header class="band" style="--mc:var(--c-pozn)"><div class="wrap"><div><p class="kick">Poznámky</p><h1>${sub&&OS.V&&OS.V.notes[sub]?'Poznámka':'Moje poznámky'}</h1><p>Odkaz na jinou poznámku napíšeš jako [[Název]].</p></div>${OS.V?'<div class="stats"><div class="stat"><span>Poznámek</span><b>'+nn.length+'</b></div><div class="stat"><span>K roztřídění</span><b>'+inb+'</b></div></div>':''}</div></header>`;
  if(!OS.V){ v.innerHTML = band+OS.lockCard('Poznámky'); return; }
  editId = (sub && OS.V.notes[sub] && !OS.V.notes[sub].deleted) ? sub : null;
  v.innerHTML = band + (editId ? editView() : listView());
  OS.setSub(editId||'');
  const q = v.querySelector('#nq'); if(q) q.oninput = ()=>{ flt.q = q.value; const l = filtered(); v.querySelector('#nlist').innerHTML = l.length ? l.map(card).join('') : '<div class="empty" style="grid-column:1/-1">Nic neodpovídá hledání.</div>'; };
}
function open(id){ editId = id; preview = false; OS.go('poznamky', id); }

/* ---- události ---- */
document.addEventListener('keydown', e=>{ if(e.key==='Enter' && (e.ctrlKey||e.metaKey) && e.target.matches('textarea[data-qn]')){ e.preventDefault(); e.target.form.requestSubmit(); } });
document.addEventListener('submit', e=>{ const f = e.target.closest('[data-qnf]'); if(!f) return; e.preventDefault(); const i = f.querySelector('[data-qn]'); if(!OS.V){ OS.askUnlock(); return; } if(quick(i.value)){ i.value = ''; if(f.closest('.ov')) OS.closeOv(); OS.toast('Poznámka uložena do „K roztřídění“.'); OS.render(); } });
document.addEventListener('input', e=>{
  const t = e.target.closest('[data-nk]'); if(!t || !editId || !OS.V) return;
  const k = t.dataset.nk; let v = t.value;
  if(k==='tags') v = v.split(',').map(x=>x.trim().replace(/^#/,'')).filter(Boolean);
  save(editId, {[k]:v});
});
document.addEventListener('click', e=>{
  const nid = e.target.closest('[data-nid]'); if(nid){ OS.closeOv(); open(nid.dataset.nid); return; }
  const wl = e.target.closest('[data-wl]'); if(wl && OS.V){ const t = wl.dataset.wl, n = byTitle(t); if(n) open(n.id); else { const id = 'n'+uid(); save(id, {title:t, body:'', tags:[], area:'', goal:'', inbox:false, created:Date.now()}); open(id); OS.toast('Nová poznámka „'+t+'“.'); } return; }
  if(OS.cur!=='poznamky' || !OS.V) return;
  const b = e.target.closest('button'); if(!b) return;
  if(b.matches('[data-nf]')){ const k = b.dataset.nf; if(k==='all') flt = {q:flt.q, tag:'', area:'', inbox:false}; else if(k==='inbox') flt.inbox = !flt.inbox; else flt[k] = flt[k]===b.dataset.v ? '' : b.dataset.v; OS.render(); }
  else if(b.matches('[data-nnew]')){ const id = 'n'+uid(); save(id, {title:'', body:'', tags:[], area:flt.area||'', goal:'', inbox:false, created:Date.now()}); open(id); setTimeout(()=>{ const t = document.querySelector('.ttl'); t && t.focus(); }, 30); }
  else if(b.matches('[data-nback]')){ editId = null; OS.setSub(''); OS.render(); }
  else if(b.matches('[data-ndel]')){ remove(editId); }
  else if(b.matches('[data-nsort]')){ save(editId, {inbox:false}); OS.render(); OS.toast('Roztříděno.'); }
  else if(b.matches('[data-prev]')){ preview = !preview; OS.render(); }
  else if(b.matches('[data-fmt]')) fmt(b.dataset.fmt);
});
document.addEventListener('change', e=>{
  const c = e.target.closest('[data-task]'); if(!c || !editId || !OS.V) return;
  const n = OS.V.notes[editId], L = (n.body||'').split('\n'), i = +c.dataset.task;
  L[i] = L[i].replace(/\[( |x|X)\]/, c.checked ? '[x]' : '[ ]'); save(editId, {body:L.join('\n')});
  const li = c.closest('li'); if(li) li.classList.toggle('done', c.checked);
});
function fmt(k){
  const t = document.querySelector('.nbody'); if(!t) return;
  const s = t.selectionStart, en = t.selectionEnd, v = t.value, sel = v.slice(s,en);
  const ls0 = v.lastIndexOf('\n', s-1)+1;
  let nv, cs, ce;
  const wrap = (a,b,ph) => { const x = sel||ph; nv = v.slice(0,s)+a+x+b+v.slice(en); cs = s+a.length; ce = cs+x.length; };
  const pre = p => { nv = v.slice(0,ls0)+p+v.slice(ls0); cs = s+p.length; ce = en+p.length; };
  if(k==='b') wrap('**','**','tučný text'); else if(k==='i') wrap('*','*','kurzíva');
  else if(k==='a') wrap('[','](https://)','text odkazu'); else if(k==='wl') wrap('[[',']]','Název poznámky');
  else if(k==='h') pre('## '); else if(k==='ul') pre('- '); else if(k==='ol') pre('1. '); else if(k==='task') pre('- [ ] ');
  t.value = nv; t.focus(); t.setSelectionRange(cs, ce); t.dispatchEvent(new Event('input', {bubbles:true}));
}

const api = {render, quick, recent, titleOf, open, md};
OS.mods.poznamky = api;
return api;
})();
