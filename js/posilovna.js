/* Posilovna – jednoduchý zápis posilování: cviky, série, kg × opakování, „minule“, pauza mezi sériemi, rutiny a rekordy.
   Data jsou v šifrovaném trezoru: V.gym (tréninky) a V.routines (rutiny). Funguje i bez internetu. */
OS.gym = (() => {
const {$, esc, nf, pd, ymd, addD, mon, todayS, uid, fold, clone, longDate, ls} = OS;
const LIST = ['Dřep s činkou','Přední dřep','Goblet dřep','Bulharský dřep','Výpady','Leg press','Mrtvý tah','Rumunský mrtvý tah','Hip thrust','Předkopávání','Zakopávání','Výpony na lýtka','Bench press','Bench press s jednoručkami','Šikmý bench press','Kliky','Kliky na bradlech','Rozpažky','Tlak nad hlavu','Tlak s jednoručkami','Upažování','Shyby','Shyby podhmatem','Stahování kladky','Přítahy v předklonu','Přítahy jednoručky','Přítahy na kladce','Face pull','Bicepsový zdvih','Kladivový zdvih','Triceps na kladce','Francouzský tlak','Zvedání nohou ve visu','Sklapovačky','Russian twist','Kettlebell swing','Plank','Boční plank','Výdrž ve visu'];
const SAMPLE = [['Celé tělo A',['Dřep s činkou','Bench press','Přítahy v předklonu','Výpony na lýtka','Plank']],['Celé tělo B',['Mrtvý tah','Tlak nad hlavu','Shyby','Bulharský dřep','Zvedání nohou ve visu']]];
const timed = n => /plank|vydrz/.test(fold(n)), key = n => fold(n).trim();
const num = v => { v = String(v ?? '').trim().replace(',','.'); if(!v) return null; const n = parseFloat(v); return isFinite(n) && n>=0 ? n : null; };
const all = () => OS.V ? Object.entries(OS.V.gym).filter(([,w])=>!w.deleted).map(([id,w])=>({...w,id})) : [];
const done = () => all().filter(w=>!w.on).sort((a,b)=>b.start-a.start);
const active = () => all().find(w=>w.on);
const routines = () => OS.V ? Object.entries(OS.V.routines).filter(([,r])=>!r.deleted).map(([id,r])=>({...r,id})).sort((a,b)=>(a.created||0)-(b.created||0)) : [];
const inRange = (a, b) => done().filter(w=>w.date>=a && w.date<=b);
const nSets = w => w.ex.reduce((a,x)=>a+x.s.length,0);
const vol = w => w.ex.reduce((a,x)=>a+(timed(x.n) ? 0 : x.s.reduce((b,s)=>b+(s.w||0)*(s.r||0),0)),0);
const mins = w => w.end ? Math.max(1, Math.round((w.end-w.start)/6e4)) : null;
const pl = (n,a,b,c) => n+' '+(n===1?a:n>1&&n<5?b:c);
const setT = (s, n) => timed(n) ? (s.w ? nf(s.w,2)+' kg × ' : '')+(s.r||0)+' s' : s.w ? nf(s.w,2)+' kg × '+(s.r||0) : (s.r||0)+'×';
const dShort = d => pd(d).getDate()+'. '+(pd(d).getMonth()+1)+'.';
const touch = w => { w.updated = Date.now(); OS.vaultChanged(); };
// předchozí série téhož cviku (před daným tréninkem)
function history(n, before){ const k = key(n), o = []; for(const w of done()) if(before==null || w.start < before) for(const x of w.ex) if(key(x.n)===k && x.s.length) o.push({w, s:x.s}); return o; }
const better = (a, b) => !b || (a.w||0) > (b.w||0) || ((a.w||0)===(b.w||0) && (a.r||0) > (b.r||0)); // těžší váha, při stejné víc opakování
const bestOf = l => l.reduce((b,s)=>better(s,b)?s:b, null);
const best = (n, before) => bestOf(history(n,before).flatMap(h=>h.s));

/* ---------- přehled ---------- */
function nav(){ return '<div class="sub">'+OS.beh.tabs('posilovna')+'</div>'; }
function home(v){
  const D = done(), t = todayS(), m = mon(new Date()), wk = inRange(ymd(m), ymd(addD(m,6))).length, mo = D.filter(w=>w.date.slice(0,7)===t.slice(0,7)).length, a = active(), R = routines();
  const names = new Map(); D.forEach(w=>w.ex.forEach(x=>{ const k = key(x.n); if(!names.has(k)) names.set(k, x.n); }));
  v.innerHTML = `<header class="band" style="--mc:var(--c-gym)"><div class="wrap"><div><p class="kick">Tréninky</p><h1>Posilovna</h1><p>${D[0] ? 'Naposledy '+esc(longDate(pd(D[0].date)))+' · '+esc(D[0].name) : 'Začni trénink, přidej cvik a odškrtávej série.'}</p>${nav()}</div>
    <div class="stats"><div class="stat"><span>Tento týden</span><b>${wk} <small>×</small></b></div><div class="stat"><span>Tento měsíc</span><b>${mo} <small>×</small></b></div></div></div></header>
  <section class="wrap shv">
   ${a ? '<div class="stnew gnow"><div><b>Rozdělaný trénink</b><span>'+esc(a.name)+' · '+pl(nDone(a),'série','série','sérií')+' hotovo</span></div><button type="button" class="pri" data-go="treninky" data-sub="posilovna-w-'+esc(a.id)+'">Pokračovat</button></div>' : '<button type="button" class="pri gstart" data-gnew="">Začít trénink</button>'}
   <div class="rh"><h2>Rutiny</h2><button type="button" data-rnew>+ Nová rutina</button></div>
   ${R.length ? '<div class="shoes">'+R.map(r=>{ const l = D.find(w=>w.rid===r.id); return '<div class="card grt"><h3>'+esc(r.name)+'</h3><p>'+esc(r.ex.map(x=>x.n).join(', ')||'Bez cviků')+'</p><p class="mut">'+(l ? 'Naposledy '+dShort(l.date) : 'Ještě necvičeno')+'</p><div class="acts"><button type="button" class="pri" data-gnew="'+esc(r.id)+'"'+(a?' disabled':'')+'>Začít</button><button type="button" data-go="treninky" data-sub="posilovna-r-'+esc(r.id)+'">Upravit</button></div></div>'; }).join('')+'</div>'
     : '<div class="empty">Rutina je připravený seznam cviků, ať ho nemusíš pokaždé skládat.<br><button type="button" class="lnk" data-rsample>Přidat dvě ukázkové (Celé tělo A a B)</button></div>'}
   ${D.length ? '<h2 class="sh">Historie</h2>'+D.slice(0, hist).map(w=>row(w)).join('')+(D.length>hist ? '<button type="button" data-gmore>Starší tréninky</button>' : '')
     +'<h2 class="sh">Moje cviky</h2><div class="gexs">'+[...names].sort((x,y)=>x[1].localeCompare(y[1],'cs')).map(([k,n])=>{ const b = best(n); return '<button type="button" class="orow gexr" data-go="treninky" data-sub="posilovna-c-'+encodeURIComponent(k)+'"><b>'+esc(n)+'</b><span class="mut">nejlepší '+esc(setT(b,n))+'</span></button>'; }).join('')+'</div>' : ''}
  </section>`;
}
let hist = 10;
const nDone = w => w.ex.reduce((a,x)=>a+x.s.filter(s=>s.d).length,0);
function row(w, hr){
  const d = pd(w.date);
  return '<button type="button" class="orow" data-go="treninky" data-sub="posilovna-w-'+esc(w.id)+'"><span class="day">'+OS.beh.DN[(d.getDay()+6)%7]+' <small>'+dShort(w.date)+'</small></span><span><b>'+esc(w.name)+'</b> <span class="mut">'+esc(w.ex.map(x=>x.n).join(', '))+'</span></span><span class="mut">'+[pl(nSets(w),'série','série','sérií'), vol(w) ? nf(vol(w),0)+' kg' : '', mins(w) ? mins(w)+' min' : '', typeof hr==='number' ? hr+' tep' : ''].filter(Boolean).join(' · ')+'</span></button>';
}

/* ---------- trénink (rozdělaný i hotový) ---------- */
function start(rid){
  const a = active(); if(a){ OS.go('treninky','posilovna-w-'+a.id); return; }
  const r = rid && OS.V.routines[rid], now = Date.now(), id = 'g'+uid(), h = new Date().getHours();
  OS.V.gym[id] = {name: r ? r.name : h<11 ? 'Ranní posilování' : h<17 ? 'Posilování' : 'Večerní posilování', rid: r ? rid : '', date:todayS(), start:now, on:true, updated:now,
    ex: r ? r.ex.map(x=>({n:x.n, s:Array.from({length:x.s||3},()=>({w:null,r:null,d:false}))})) : []};
  OS.vaultChanged(); OS.go('treninky','posilovna-w-'+id);
}
// co se zapíše, když se odškrtne prázdná série: minulý trénink, jinak předchozí série
function hint(w, x, i){ const h = history(x.n, w.start)[0], p = h && (h.s[i] || h.s[h.s.length-1]); return {last: h && h.s[i] || null, fill: x.s.slice(0,i).reverse().find(s=>s.r!=null && !h) || p || null}; }
function isRec(w, x, i){ const s = x.s[i]; if(!s.d && w.on) return false; const b = best(x.n, w.start); if(!b || !s.r) return false; return better(s,b) && bestOf(x.s.filter(y=>!w.on||y.d))===s; }
function workout(v, id){
  const w = OS.V.gym[id]; if(!w || w.deleted){ v.innerHTML = '<div class="wrap" style="padding-top:40px"><p class="mut">Trénink nenalezen.</p><button type="button" data-go="treninky" data-sub="posilovna">← Posilovna</button></div>'; return; }
  v.innerHTML = `<header class="band" style="--mc:var(--c-gym)"><div class="wrap"><div><p class="kick"><button type="button" class="lnk" data-go="treninky" data-sub="posilovna">Posilovna</button> · ${esc(longDate(pd(w.date)))}</p>
     <input class="gname" data-gname value="${esc(w.name)}" aria-label="Název tréninku" maxlength="80"></div>
     <div class="stats">${w.on ? '<div class="stat"><span>Čas</span><b id="gclock">'+clock(Date.now()-w.start)+'</b></div>' : '<div class="stat"><span>Čas</span><b>'+(mins(w)||'–')+' <small>min</small></b></div><div class="stat"><span>Nazvedáno</span><b>'+nf(vol(w),0)+' <small>kg</small></b></div>'}</div></div></header>
  <section class="wrap shv gw${w.on?' gon':''}" data-gid="${esc(id)}">
   ${w.ex.map((x,xi)=>{ const T = timed(x.n); return '<div class="card gex"><div class="gexh"><button type="button" class="lnk" data-go="treninky" data-sub="posilovna-c-'+encodeURIComponent(key(x.n))+'">'+esc(x.n)+'</button>'+(xi ? '<button type="button" class="gic" data-gup="'+xi+'" aria-label="Posunout cvik nahoru" title="Posunout nahoru">↑</button>' : '')+'<button type="button" class="gic" data-gxd="'+xi+'" aria-label="Odebrat cvik" title="Odebrat cvik">✕</button></div>'
     +'<div class="gsr gsth"><span>Série</span><span>Minule</span><span>kg</span><span>'+(T?'sekundy':'opak.')+'</span><span></span></div>'
     +x.s.map((s,i)=>{ const h = hint(w,x,i), f = h.fill||{}; return '<div class="gsr'+(s.d&&w.on?' ok':'')+'"><button type="button" class="gno" data-gsd="'+xi+','+i+'" title="Odebrat sérii" aria-label="Odebrat '+(i+1)+'. sérii">'+(i+1)+'</button><span class="mut">'+(h.last ? esc(setT(h.last,x.n)) : '–')+(isRec(w,x,i) ? ' <em>rekord</em>' : '')+'</span>'
       +'<input data-gi="'+xi+','+i+',w" inputmode="decimal" value="'+(s.w==null?'':String(s.w).replace('.',','))+'" placeholder="'+(f.w!=null?String(f.w).replace('.',','):'–')+'" aria-label="Váha v kg, '+(i+1)+'. série, '+esc(x.n)+'"><input data-gi="'+xi+','+i+',r" inputmode="numeric" value="'+(s.r==null?'':s.r)+'" placeholder="'+(f.r!=null?f.r:'–')+'" aria-label="'+(T?'Sekundy':'Opakování')+', '+(i+1)+'. série, '+esc(x.n)+'">'
       +(w.on ? '<button type="button" class="gck" data-gck="'+xi+','+i+'" aria-pressed="'+!!s.d+'" aria-label="Hotovo, '+(i+1)+'. série, '+esc(x.n)+'">✓</button>' : '<span></span>')+'</div>'; }).join('')
     +'<button type="button" class="gadd" data-gsa="'+xi+'">+ Série</button></div>'; }).join('')}
   ${adder(w.ex.length ? 'Další cvik' : 'První cvik')}
   ${w.on ? '<p class="hint">Váhu nech prázdnou, když cvičíš s vlastní vahou. Odškrtnutím prázdné série se zapíše to, co je v ní šedě.</p><div class="grest"><span>Pauza</span>'+[0,60,90,120,180].map(s=>'<button type="button" data-grs="'+s+'" class="'+(s===restLen()?'on':'')+'">'+(s ? clock(s*1000) : 'vyp.')+'</button>').join('')+'</div><div class="acts"><button type="button" class="pri" data-gfin>Dokončit trénink</button><button type="button" class="del" data-gdel>Zahodit</button></div>'
     : '<div class="acts"><label class="f gdt">Datum<input type="date" data-gdate value="'+esc(w.date)+'"></label><button type="button" data-gagain'+(active()?' disabled':'')+'>Zopakovat</button><button type="button" data-grt>Uložit jako rutinu</button><button type="button" class="del" data-gdel>Smazat</button></div>'}
  </section>`;
}
const adder = lbl => '<form class="gaf" data-gaf><input class="inp" list="gexl" data-gan placeholder="'+lbl+', např. Shyby" aria-label="'+lbl+'" autocomplete="off" maxlength="60"><datalist id="gexl">'+exNames().map(n=>'<option value="'+esc(n)+'">').join('')+'</datalist><button type="submit">Přidat cvik</button></form>';
function exNames(){ const m = new Map(); done().forEach(w=>w.ex.forEach(x=>{ if(!m.has(key(x.n))) m.set(key(x.n), x.n); })); LIST.forEach(n=>{ if(!m.has(key(n))) m.set(key(n), n); }); return [...m.values()]; }
const clock = ms => { const s = Math.max(0, Math.round(ms/1000)), h = Math.floor(s/3600); return (h ? h+':'+OS.pad(Math.floor(s%3600/60)) : Math.floor(s/60))+':'+OS.pad(s%60); };
function finish(id){
  const w = OS.V.gym[id], ex = w.ex.map(x=>({n:x.n, s:x.s.filter(s=>s.r!=null).map(s=>({w:s.w, r:s.r}))})).filter(x=>x.s.length); // i vyplněná, ale neodškrtnutá série se počítá
  if(!ex.length){ OS.toast('Odškrtni nebo vyplň aspoň jednu sérii.'); return; }
  const rec = ex.filter(x=>{ const b = best(x.n, w.start); return b && better(bestOf(x.s), b); }).length;
  w.ex = ex; delete w.on; w.end = Date.now(); if(w.end-w.start > 4*36e5) w.end = null; // zapomenutý trénink nemá smysluplný čas
  stopRest(); touch(w); OS.go('treninky','posilovna'); OS.toast('Hotovo: '+pl(nSets(w),'série','série','sérií')+(vol(w)?', '+nf(vol(w),0)+' kg':'')+(rec?', '+pl(rec,'nový rekord','nové rekordy','nových rekordů'):'')+'.');
}

/* ---------- rutina ---------- */
function routine(v, id){
  const r = OS.V.routines[id]; if(!r || r.deleted){ OS.go('treninky','posilovna'); return; }
  v.innerHTML = `<header class="band" style="--mc:var(--c-gym)"><div class="wrap"><div><p class="kick"><button type="button" class="lnk" data-go="treninky" data-sub="posilovna">Posilovna</button> · Rutina</p><input class="gname" data-gname value="${esc(r.name)}" aria-label="Název rutiny" maxlength="80"></div></div></header>
  <section class="wrap shv grw" data-rid="${esc(id)}">${r.ex.map((x,i)=>'<div class="card grx"><b>'+esc(x.n)+'</b><label>série <input data-rs="'+i+'" inputmode="numeric" value="'+(x.s||3)+'"></label>'+(i ? '<button type="button" class="gic" data-gup="'+i+'" aria-label="Posunout nahoru">↑</button>' : '<span></span>')+'<button type="button" class="gic" data-gxd="'+i+'" aria-label="Odebrat cvik">✕</button></div>').join('')}
   ${adder(r.ex.length ? 'Další cvik' : 'První cvik')}
   <div class="acts"><button type="button" class="pri" data-go="treninky" data-sub="posilovna">Hotovo</button><button type="button" class="del" data-rdel>Smazat rutinu</button></div></section>`;
}

/* ---------- cvik: vývoj a historie ---------- */
function exercise(v, k){
  const H = history(k), n = H[0] ? H[0].w.ex.find(x=>key(x.n)===k).n : (exNames().find(x=>key(x)===k) || k), b = best(k), T = timed(n);
  const P = H.slice(0,30).reverse().map(h=>({d:h.w.date, s:bestOf(h.s)})), W = P.some(p=>p.s.w), val = p => W ? (p.s.w||0) : (p.s.r||0);
  let g = '';
  if(P.length>1){ const mx = Math.max(...P.map(val)), mn = Math.min(...P.map(val)), pad = (mx-mn)*.15 || 1, y = p => 100-(val(p)-mn+pad)/(mx-mn+2*pad)*100, x = i => i/(P.length-1)*100, u = W ? ' kg' : T ? ' s' : '×';
    g = '<div class="card gch"><h3>'+(W ? 'Nejtěžší série' : T ? 'Nejdelší výdrž' : 'Nejvíc opakování v sérii')+'</h3><div class="gcp"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><polyline points="'+P.map((p,i)=>x(i)+','+y(p)).join(' ')+'"/></svg>'+P.map((p,i)=>'<i style="left:'+x(i)+'%;top:'+y(p)+'%" title="'+esc(dShort(p.d)+' · '+setT(p.s,n))+'"></i>').join('')+'<span style="left:0;top:'+y(P[0])+'%">'+nf(val(P[0]),2)+u+'</span><span class="r" style="left:100%;top:'+y(P[P.length-1])+'%">'+nf(val(P[P.length-1]),2)+u+'</span></div><div class="gcx"><span>'+dShort(P[0].d)+'</span><span>'+dShort(P[P.length-1].d)+'</span></div></div>'; }
  v.innerHTML = `<header class="band" style="--mc:var(--c-gym)"><div class="wrap"><div><p class="kick"><button type="button" class="lnk" data-go="treninky" data-sub="posilovna">Posilovna</button> · Cvik</p><h1>${esc(n)}</h1></div><div class="stats">${b?'<div class="stat"><span>Nejlepší série</span><b>'+esc(setT(b,n))+'</b></div>':''}<div class="stat"><span>Tréninků</span><b>${H.length}</b></div></div></div></header>
  <section class="wrap shv">${g}${H.length ? H.slice(0,40).map(h=>'<button type="button" class="orow gexr" data-go="treninky" data-sub="posilovna-w-'+esc(h.w.id)+'"><span class="day">'+dShort(h.w.date)+' <small>'+h.w.date.slice(0,4)+'</small></span><span>'+esc(h.s.map(s=>setT(s,n)).join(', '))+'</span></button>').join('') : '<div class="empty">Tenhle cvik zatím nemáš zapsaný v žádném dokončeném tréninku.</div>'}</section>`;
}

/* ---------- pauza ---------- */
const restLen = () => { const v = ls.get('os_rest'); return v==null ? 120 : +v; };
let rEnd = 0, rT = 0, ac = null, wl = null;
function startRest(){ const s = restLen(); if(!s) return; rEnd = Date.now()+s*1000; clearInterval(rT); rT = setInterval(tick, 500); tick();
  try{ ac = ac || new (window.AudioContext||window.webkitAudioContext)(); ac.resume(); }catch(e){}
  if(navigator.wakeLock) navigator.wakeLock.request('screen').then(x=>{ if(rEnd) wl = x; else x.release(); }).catch(()=>{}); }
function stopRest(){ rEnd = 0; clearInterval(rT); const b = $('#rest'); if(b) b.hidden = true; if(wl){ wl.release().catch(()=>{}); wl = null; } }
function tick(){
  const b = $('#rest'); if(!rEnd || !b) return; const left = rEnd-Date.now();
  if(left<=0){ const late = left < -3000; stopRest(); if(!late){ beep(); if(navigator.vibrate) navigator.vibrate([200,100,200]); } if(!document.body.classList.contains('locked')) OS.toast('Pauza skončila, další série.'); return; }
  b.hidden = false; $('#restT').textContent = clock(left);
}
function beep(){ try{ [0,.25].forEach(t=>{ const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 880; g.gain.setValueAtTime(.25, ac.currentTime+t); g.gain.exponentialRampToValueAtTime(.001, ac.currentTime+t+.2); o.connect(g).connect(ac.destination); o.start(ac.currentTime+t); o.stop(ac.currentTime+t+.21); }); }catch(e){} }
$('#rest').addEventListener('click', e=>{ if(e.target.closest('[data-rskip]')) stopRest(); else if(e.target.closest('[data-rplus]')){ rEnd += 30000; tick(); } });
setInterval(()=>{ const c = $('#gclock'), el = $('.gw.gon'); if(c && el && OS.V){ const w = OS.V.gym[el.dataset.gid]; if(w) c.textContent = clock(Date.now()-w.start); } }, 1000);

/* ---------- ovládání ---------- */
const ctx = () => { const g = $('.gw'), r = $('.grw'); return !OS.V ? null : g ? {o:OS.V.gym[g.dataset.gid], id:g.dataset.gid} : r ? {o:OS.V.routines[r.dataset.rid], id:r.dataset.rid, r:true} : null; };
document.addEventListener('input', e=>{
  const c = ctx(), t = e.target; if(!c || !c.o || !t.dataset) return;
  if('gname' in t.dataset){ c.o.name = t.value.trim() || (c.r ? 'Rutina' : 'Posilování'); touch(c.o); }
  else if(t.dataset.gi){ const [x,i,f] = t.dataset.gi.split(','); const n = num(t.value); c.o.ex[x].s[i][f] = f==='r' && n!=null ? Math.round(n) : n; touch(c.o); }
  else if(t.dataset.rs){ c.o.ex[t.dataset.rs].s = Math.min(20, Math.max(1, Math.round(num(t.value)||3))); touch(c.o); }
  else if('gdate' in t.dataset && t.value){ const w = c.o, d = pd(t.value), s = new Date(w.start), ns = new Date(d.getFullYear(), d.getMonth(), d.getDate(), s.getHours(), s.getMinutes()).getTime(); if(w.end) w.end += ns-w.start; w.start = ns; w.date = t.value; touch(w); }
});
document.addEventListener('submit', e=>{
  if(!e.target.closest('[data-gaf]')) return; e.preventDefault(); const c = ctx(), i = $('[data-gan]'), v = i.value.trim(); if(!c || !v){ i.focus(); return; }
  const n = exNames().find(x=>key(x)===key(v)) || v;
  if(c.r) c.o.ex.push({n, s:3}); else { const h = history(n, c.o.start)[0]; c.o.ex.push({n, s:Array.from({length:h ? h.s.length : 1},()=>({w:null,r:null,d:false}))}); }
  touch(c.o); i.blur(); OS.render();
});
document.addEventListener('click', e=>{
  const q = s => e.target.closest(s); if(!OS.V) return; let t;
  if(t = q('[data-gnew]')){ OS.closeOv(); start(t.dataset.gnew); return; }
  if(q('[data-rnew]')){ const id = 'u'+uid(), n = Date.now(); OS.V.routines[id] = {name:'Nová rutina', ex:[], created:n, updated:n}; OS.vaultChanged(); OS.go('treninky','posilovna-r-'+id); const i = $('.gname'); if(i){ i.focus(); i.select(); } return; }
  if(q('[data-rsample]')){ SAMPLE.forEach(([name,l],i)=>{ OS.V.routines['u'+uid()] = {name, ex:l.map(n=>({n, s:3})), created:Date.now()+i, updated:Date.now()}; }); OS.vaultChanged(); OS.render(); return; }
  if(q('[data-gmore]')){ hist += 20; OS.render(); return; }
  const c = ctx(); if(!c || !c.o) return; const o = c.o;
  const undo = (msg, fn) => { const before = clone(o), box = c.r ? 'routines' : 'gym'; fn(); OS.toast(msg, ()=>{ OS.V[box][c.id] = {...before, updated:Date.now()}; OS.vaultChanged(); OS.render(); }); };
  if(t = q('[data-gck]')){ const [x,i] = t.dataset.gck.split(',').map(Number), s = o.ex[x].s[i];
    if(!s.d){ const f = hint(o, o.ex[x], i).fill; if(s.r==null && f) s.r = f.r; if(s.w==null && f && f.w!=null) s.w = f.w; if(s.r==null){ OS.toast(timed(o.ex[x].n) ? 'Napiš sekundy.' : 'Napiš počet opakování.'); const inp = $('[data-gi="'+x+','+i+',r"]'); inp && inp.focus(); return; } s.d = true; startRest(); } else s.d = false;
    touch(o); OS.render(); return; }
  if(t = q('[data-gsa]')){ const x = o.ex[t.dataset.gsa]; if(o.on) x.s.push({w:null,r:null,d:false}); else x.s.push(x.s.length ? {...x.s[x.s.length-1]} : {w:null,r:null}); touch(o); OS.render(); return; }
  if(t = q('[data-gsd]')){ const [x,i] = t.dataset.gsd.split(',').map(Number); undo('Série odebrána', ()=>{ o.ex[x].s.splice(i,1); touch(o); OS.render(); }); return; }
  if(t = q('[data-gxd]')){ undo('Cvik odebrán', ()=>{ o.ex.splice(+t.dataset.gxd,1); touch(o); OS.render(); }); return; }
  if(t = q('[data-gup]')){ const i = +t.dataset.gup; [o.ex[i-1],o.ex[i]] = [o.ex[i],o.ex[i-1]]; touch(o); OS.render(); return; }
  if(t = q('[data-grs]')){ ls.set('os_rest', t.dataset.grs); if(t.dataset.grs==='0') stopRest(); OS.render(); return; }
  if(q('[data-gfin]')){ finish(c.id); return; }
  if(q('[data-gdel]') || q('[data-rdel]')){ stopRest(); undo(c.r ? 'Rutina smazána' : 'Trénink smazán', ()=>{ OS.V[c.r?'routines':'gym'][c.id] = {deleted:true, updated:Date.now()}; OS.vaultChanged(); OS.go('treninky','posilovna'); }); return; }
  if(q('[data-gagain]')){ const now = Date.now(), id = 'g'+uid(); OS.V.gym[id] = {name:o.name, rid:o.rid||'', date:todayS(), start:now, on:true, updated:now, ex:o.ex.map(x=>({n:x.n, s:x.s.map(()=>({w:null,r:null,d:false}))}))}; OS.vaultChanged(); OS.go('treninky','posilovna-w-'+id); return; }
  if(q('[data-grt]')){ const n = Date.now(); OS.V.routines['u'+uid()] = {name:o.name, ex:o.ex.map(x=>({n:x.n, s:x.s.length||3})), created:n, updated:n}; OS.vaultChanged(); OS.toast('Rutina „'+o.name+'“ uložena.'); }
});

function render(v, sub){
  if(!OS.V){ v.innerHTML = OS.lockCard('Posilovna').replace('je zamčený','je zamčená'); return; }
  const [k, ...r] = (sub||'').split('-'), id = r.join('-');
  if(k==='w') workout(v, id); else if(k==='r') routine(v, id); else if(k==='c') exercise(v, (()=>{ try{ return decodeURIComponent(id); }catch(e){ return id; } })()); else home(v);
}
function banner(){ const a = active(); return a ? '<div class="wrap"><div class="stnew gnow"><div><b>Rozdělané posilování</b><span>'+esc(a.name)+'</span></div><button type="button" class="pri" data-go="treninky" data-sub="posilovna-w-'+esc(a.id)+'">Pokračovat</button></div></div>' : ''; }
OS.onVaultHook(()=>{ if(!OS.V) stopRest(); });
return {render, start, inRange, row, banner, active};
})();
