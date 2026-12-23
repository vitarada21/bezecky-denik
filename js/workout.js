/* Detail tréninku ze Stravy: graf workoutu, průběh tempa a tepu se společným ukazatelem, úseky se sjednocováním a botami, kilometrové splity. */
OS.workout = (() => {
const {$, esc, nf, pd, longDate} = OS;
const ZC = ['var(--z1)','var(--z2)','var(--z3)','var(--z4)','var(--z5)'];
const DEFZ = [[0,127],[128,145],[146,167],[168,180],[181,-1]];
let curId = null, checked = new Set();
const fd = s => OS.strava.fdur(s);
const pace = (d, t) => d>0 && t>0 ? fd(t/d*1000) : '–';
const B = () => OS.beh;

function zoneOf(hr){ if(!hr) return -1; const z = (OS.strava.hrz || DEFZ); for(let i=z.length-1;i>=0;i--) if(hr >= z[i][0]) return Math.min(i,4); return 0; }
// pojmenuje úseky: rozklus, úseky, pauzy, vyklus
function labels(L){
  const n = L.length, sp = L.map(l=>l[1] ? l[0]/l[1] : 0), srt = [...sp].sort((a,b)=>a-b), med = srt[Math.floor(n/2)] || 0;
  const fast = sp.map((v,i)=>L[i][0]>=100 && v >= med*1.12);
  if(n<3 || !fast.some(Boolean)) return L.map((_,i)=>'Úsek '+(i+1));
  let k = 0;
  return L.map((l,i)=>{
    if(fast[i]) return 'Úsek '+(++k);
    if(i===0 && l[1]>=300) return 'Rozklus';
    if(i===n-1 && l[1]>=300) return 'Vyklus';
    return i>0 && fast[i-1] ? 'Pauza' : 'Klus';
  });
}
function groupOf(sg, i){ return sg.findIndex(g=>g.l.includes(i)); }

function chart(r){
  const L = r.sv.laps, sg = r.sg || [], tot = L.reduce((a,l)=>a+l[1],0) || 1, sp = L.map(l=>l[1] ? l[0]/l[1] : 0);
  const mx = Math.max(...sp), mn = Math.min(...sp.filter(Boolean)) * 0.9, lb = labels(L);
  const bars = L.map((l,i)=>{ const z = zoneOf(l[3]), h = mx>mn ? 22 + 78*(sp[i]-mn)/(mx-mn) : 60, w = l[1]/tot;
    const c = z>=0 ? ZC[z] : 'var(--c-beh)';
    return '<div class="wb'+(checked.has(i)?' on':'')+'" data-lap="'+i+'" style="flex:'+l[1]+' 1 0;height:'+h+'%;background:'+c+'" title="'+esc(lb[i]+' · '+nf(l[0]/1000,2)+' km · '+fd(l[1])+' · '+pace(l[0],l[1])+'/km'+(l[3]?' · '+l[3]+' tep':''))+'">'+(w>0.07 ? '<span>'+(l[0]>=1000 ? nf(l[0]/1000,1)+' km' : l[0]+' m')+'<br>'+pace(l[0],l[1])+'</span>' : '')+'</div>'; }).join('');
  const band = L.map((l,i)=>{ const g = sg[groupOf(sg,i)], s = g && g.s; return '<i style="flex:'+l[1]+' 1 0;background:'+(s ? B().shoeCol(s) : 'var(--plane)')+'" title="'+esc(s ? B().shoeName(s) : 'bez bot')+'"></i>'; }).join('');
  const ticks = []; const step = tot>5400 ? 1200 : tot>2400 ? 600 : 300; for(let t=0; t<=tot; t+=step) ticks.push('<span style="left:'+(t/tot*100)+'%">'+Math.round(t/60)+'′</span>');
  const shoes = [...new Set(sg.map(g=>g.s).filter(Boolean))];
  return `<div class="card wcard"><div class="wtop"><h3>Průběh tréninku</h3><span class="mut">šířka = čas · výška = tempo · barva = tepová zóna</span></div>
   <div class="wo">${bars}</div><div class="wsh">${band}</div><div class="wax">${ticks.join('')}</div>
   <div class="wleg">${['Z1','Z2','Z3','Z4','Z5'].map((z,i)=>'<span><i style="background:'+ZC[i]+'"></i>'+z+'</span>').join('')}${shoes.map(s=>'<span><i class="sq" style="background:'+B().shoeCol(s)+'"></i>'+esc(B().shoeName(s))+'</span>').join('')}</div></div>`;
}

/* ---------- tempo a tep pod sebou, společný ukazatel ---------- */
let G = null, gi = -1; // vykreslená data a pozice ukazatele
const q = (a, p) => { const s = a.filter(x=>x!=null).sort((x,y)=>x-y); return s[Math.min(s.length-1, Math.floor(p*s.length))]; };
function ticks(lo, hi, steps, max){ const st = steps.find(s=>(hi-lo)/s <= max) || steps[steps.length-1], o = []; for(let x=Math.ceil(lo/st)*st; x<=hi; x+=st) o.push(x); return o; }
function path(t, y, T){ let s = '', pen = false; y.forEach((v,i)=>{ if(v==null){ pen = false; return; } s += (pen?'L':'M')+(t[i]/T*1000).toFixed(1)+' '+v.toFixed(1); pen = true; }); return s; }
function loadStreams(r){
  const el = $('#wst'); if(!el) return; const id = r.strava, s = OS.strava.streamsNow(id);
  if(s !== undefined){ drawStreams(el, r, s); return; }
  el.innerHTML = '<p class="mut">Načítám průběh tempa a tepu…</p>';
  OS.strava.streams(id).then(x=>{ const e = $('#wst'); if(e && e.dataset.id===String(id)) drawStreams(e, r, x); }).catch(x=>{
    const e = $('#wst'); if(!e || e.dataset.id!==String(id)) return;
    e.innerHTML = '<p class="mut">'+(x.message==='nepripojeno' ? 'Graf tempa a tepu se načítá přímo ze Stravy. Na tomto zařízení ji nejdřív připoj v Nastavení.' : x.message==='stary-server' ? 'Graf tempa a tepu potřebuje novou verzi Strava serveru. Vlož do Workeru aktuální <a class="lnk" href="https://github.com/vitarada21/bezecky-denik/blob/main/strava/worker.js" target="_blank" rel="noopener">worker.js</a> a dej Deploy.' : 'Graf tempa a tepu se nepovedlo načíst. '+esc(x.message||''))+'</p>'+(x.message==='nepripojeno' ? '<button type="button" data-settings>Otevřít Nastavení</button>' : '<button type="button" id="wsRe">Zkusit znovu</button>');
    const b = $('#wsRe'); if(b) b.onclick = ()=>loadStreams(r);
  });
}
function drawStreams(el, r, s){
  G = null; gi = -1; if(!s){ el.innerHTML = '<p class="mut">Strava u tohoto tréninku nemá podrobný průběh.</p>'; return; }
  const T = s.t[s.t.length-1] || 1, med = q(s.p,.5), pLo = Math.floor(q(s.p,.01)/15)*15 - 5, pHi = Math.max(pLo+60, Math.min(Math.ceil(q(s.p,.97)/15)*15, Math.round(med*1.7)) + 5);
  const Y = (v,lo,hi) => v==null ? null : 100*(Math.min(hi,Math.max(lo,v))-lo)/(hi-lo);
  const py = s.p.map(v=>Y(v,pLo,pHi)), hasH = s.h && s.h.some(Boolean), hLo = hasH ? Math.floor(q(s.h,0)/10)*10 : 0, hHi = hasH ? Math.ceil(q(s.h,1)/10)*10+2 : 1, hy = hasH ? s.h.map(v=>v ? 100-Y(v,hLo,hHi) : null) : null;
  const L = r.sv && r.sv.laps || [], lb = labels(L), mixed = lb.some(x=>/^(Pauza|Klus|Rozklus|Vyklus)$/.test(x)); let c = 0;
  const laps = L.map((l,i)=>{ const a = c; c += l[2]||l[1]; return {a, b:c, n:lb[i], hard:mixed && /^Úsek/.test(lb[i])}; });
  const shade = laps.filter(l=>l.hard && l.a<T).map(l=>'<i class="gsh" style="left:'+l.a/T*100+'%;width:'+(Math.min(T,l.b)-l.a)/T*100+'%"></i>').join('');
  const pan = (cls, name, unit, d, tk) => '<div class="gt"><b>'+name+'</b> '+unit+'</div><div class="gp '+cls+'">'+shade+tk.map(([y,t])=>'<span class="gy" style="top:'+y+'%"><em>'+t+'</em></span>').join('')+'<svg viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true"><path d="'+d+'"/></svg><i class="gd"></i><span class="gv"></span></div>';
  const xs = ticks(0, T, [120,300,600,900,1200,1800,3600], 8);
  el.innerHTML = '<div class="wtop"><h3>Tempo a tep</h3><span class="mut">'+(mixed ? 'podbarvené jsou rychlé úseky' : 'přejeď po grafu')+'</span></div><div class="gr" aria-live="polite"></div>'
    + '<div class="gbox" tabindex="0" role="group" aria-label="Graf tempa a tepu, šipkami vlevo a vpravo posuneš ukazatel">'
    + pan('gpace','Tempo','min/km, nahoře rychlejší', path(s.t,py,T), ticks(pLo,pHi,[15,30,60,120,300],5).map(v=>[Y(v,pLo,pHi), fd(v)]))
    + (hasH ? pan('ghr','Tep','tepů/min', path(s.t,hy,T), ticks(hLo,hHi,[10,20,40],5).map(v=>[100-Y(v,hLo,hHi), v])) : '<p class="mut">Tep u tohoto tréninku není.</p>')
    + '<div class="gx">'+xs.map(x=>'<span style="left:'+x/T*100+'%">'+Math.round(x/60)+'′</span>').join('')+'</div><i class="gcur"></i></div>';
  G = {s, T, py, hy, laps, el}; show(-1);
}
function show(i){
  if(!G || !G.el.isConnected) return; gi = i; const {s, T, py, hy, laps, el} = G, on = i>=0; el.classList.toggle('on', on);
  document.querySelectorAll('.wb.hov').forEach(b=>b.classList.remove('hov'));
  const ro = el.querySelector('.gr');
  if(!on){ ro.innerHTML = '<span class="mut">Najeď na graf (na telefonu přejeď prstem) a uvidíš tempo i tep ve stejném okamžiku.</span>'; return; }
  const x = s.t[i]/T, li = laps.findIndex(l=>s.t[i] >= l.a && s.t[i] < l.b), z = s.h ? zoneOf(s.h[i]) : -1;
  ro.innerHTML = '<span><small>Čas</small><b>'+fd(s.t[i])+'</b></span><span><small>Km</small><b>'+nf(s.d[i]/1000,2)+'</b></span><span><small>Tempo</small><b>'+(s.p[i] ? fd(s.p[i]) : 'stojíš')+'</b></span>'+(s.h ? '<span><small>Tep</small><b>'+(s.h[i]||'–')+(z>=0 ? ' <small>Z'+(z+1)+'</small>' : '')+'</b></span>' : '')+(li>=0 ? '<span class="glap"><small>Úsek</small><b>'+esc(laps[li].n)+'</b></span>' : '');
  const box = el.querySelector('.gbox'), p = el.querySelector('.gp'); el.querySelector(".gcur").style.left = (p.offsetLeft + x*p.clientWidth)+'px';
  [['.gpace',py,s.p[i] ? fd(s.p[i]) : ''],['.ghr',hy,s.h ? s.h[i] : '']].forEach(([k,y,t])=>{ const e = el.querySelector(k); if(!e) return; const v = y[i], d = e.querySelector('.gd'), g = e.querySelector('.gv'); d.hidden = g.hidden = v==null; if(v==null) return; d.style.left = g.style.left = x*100+'%'; d.style.top = v+'%'; g.style.top = Math.min(84, Math.max(16, v))+'%'; g.textContent = t; g.classList.toggle('lft', x>.8); });
  const b = li>=0 && document.querySelector('.wb[data-lap="'+li+'"]'); if(b) b.classList.add('hov');
}
function point(e){ if(!G) return; const p = G.el.querySelector('.gp'), r = p.getBoundingClientRect(), x = Math.max(0, Math.min(1, (e.clientX-r.left)/r.width)), t = x*G.T, st = G.s.t[1]-G.s.t[0]; show(Math.min(G.s.t.length-1, Math.round(t/st))); }
document.addEventListener('pointermove', e=>{ if(e.target.closest && e.target.closest('.gbox')) point(e); else if(gi>=0 && e.pointerType==='mouse') show(-1); });
document.addEventListener('pointerdown', e=>{ if(e.target.closest && e.target.closest('.gbox')) point(e); });
document.addEventListener('keydown', e=>{ if(!G || !e.target.classList || !e.target.classList.contains('gbox') || !/^Arrow(Left|Right)$/.test(e.key)) return; e.preventDefault(); const k = (e.key==='ArrowRight'?1:-1)*(e.shiftKey?10:1); show(Math.max(0, Math.min(G.s.t.length-1, (gi<0?0:gi+k)))); });

function lapTable(r){
  const L = r.sv.laps, lb = labels(L), all = B().shoesAll(), sg = (r.sg||[]).map((g,gi)=>({...g, gi})).sort((a,b)=>Math.min(...a.l)-Math.min(...b.l));
  const opts = cur => '<option value="">— bez bot —</option>'+all.filter(x=>!x.retired || x.id===cur).map(x=>'<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+(x.retired?' (vyřazené)':'')+'</option>').join('');
  const n = checked.size;
  const groups = sg.map(g=>{
    const ls = [...g.l].sort((a,b)=>a-b), d = ls.reduce((a,i)=>a+L[i][0],0), t = ls.reduce((a,i)=>a+L[i][1],0);
    return '<div class="lgrp" style="--gc:'+(g.s ? B().shoeCol(g.s) : 'var(--line2)')+'"><div class="lgh"><select data-gs="'+g.gi+'" aria-label="Boty pro tuto skupinu úseků">'+opts(g.s)+'</select><span class="mut">'+(ls.length>1 ? ls.length+' úseků · ' : '')+fd(t)+' · '+nf(d/1000,2)+' km</span>'+(ls.length>1 ? '<button type="button" class="lnk" data-split="'+g.gi+'">rozdělit</button>' : '')+'</div>'
      + ls.map(i=>{ const l = L[i]; return '<label class="lrow'+(checked.has(i)?' on':'')+'"><input type="checkbox" data-lc="'+i+'"'+(checked.has(i)?' checked':'')+'><span class="ln">'+esc(lb[i])+'</span><span>'+(l[0]>=1000 ? nf(l[0]/1000,2)+' km' : l[0]+' m')+'</span><span>'+fd(l[1])+'</span><span>'+pace(l[0],l[1])+'</span><span class="mut">'+(l[3] ? l[3]+' tep' : '')+'</span></label>'; }).join('')
      + '</div>';
  }).join('');
  return `<div class="card ltab"><div class="wtop"><h3>Úseky a boty</h3><div class="lact"><button type="button" id="lMerge"${n>=2?'':' disabled'}>Sjednotit vybrané${n?' ('+n+')':''}</button><button type="button" id="lAll">Vše v jedněch botách</button></div></div>
   <p class="hint">Zaškrtni úseky, které jsi běžel ve stejných botách, a dej Sjednotit. Čas a km bot se berou přímo z úseků.</p>
   <div class="lhead"><span></span><span>Úsek</span><span>Vzdálenost</span><span>Čas</span><span>Tempo</span><span>Tep</span></div>${groups}
   ${all.length ? '' : '<p class="hint">Zatím nemáš žádné boty. Přidej je v Tréninky → Boty.</p>'}</div>`;
}

function splits(r){
  const S = r.sv.spl || []; if(!S.length) return '';
  const sp = S.map(s=>s[1] ? s[0]/s[1] : 0), mx = Math.max(...sp), mn = Math.min(...sp.filter(Boolean))*0.92;
  return `<div class="card spl"><div class="wtop"><h3>Kilometry</h3><span class="mut">delší pruh = rychlejší</span></div>
   ${S.map((s,i)=>{ const z = zoneOf(s[2]); return '<div class="srow"><b>'+(s[0]<950 ? nf(s[0]/1000,2) : i+1)+'</b><div class="sbar"><i style="width:'+(mx>mn ? 15+85*(sp[i]-mn)/(mx-mn) : 60)+'%;background:'+(z>=0?ZC[z]:'var(--c-beh)')+'"></i></div><span>'+pace(s[0],s[1])+'</span><span class="mut">'+(s[2]?s[2]+' tep':'')+'</span><span class="mut">'+(s[3]!=null ? (s[3]>0?'+':'')+s[3]+' m' : '')+'</span></div>'; }).join('')}</div>`;
}

const stBox = r => r.strava ? '<div class="card wcard" id="wst" data-id="'+esc(String(r.strava))+'"></div>' : '';
function render(v, id){
  const r = OS.runs.get(id) || OS.others.get(id);
  if(curId !== id){ curId = id; checked = new Set(); }
  if(!r){ v.innerHTML = '<div class="wrap" style="padding:40px 0"><p class="mut">Trénink nenalezen.</p><button type="button" data-go="treninky">← Tréninky</button></div>'; return; }
  const d = pd(r.date), link = r.strava ? '<a class="lnk" href="https://www.strava.com/activities/'+encodeURIComponent(r.strava)+'" target="_blank" rel="noopener">otevřít ve Stravě</a>' : '';
  if(r.sport){
    v.innerHTML = `<header class="band" style="--mc:var(--c-beh)"><div class="wrap"><div><p class="kick"><button type="button" class="lnk" data-go="treninky">Tréninky</button> · ${esc(r.sportName||r.sport)}</p><h1>${esc(r.name||r.sportName)}</h1><p>${esc(longDate(d))} ${link}</p></div>
     <div class="stats">${r.actualKm?'<div class="stat"><span>Vzdálenost</span><b>'+(r.sport==='Swim'?nf(r.actualKm*1000,0)+' <small>m</small>':nf(r.actualKm,2)+' <small>km</small>')+'</b></div>':''}<div class="stat"><span>Čas</span><b>${esc(B().fmin(r.actualMin))}</b></div>${r.avgHr?'<div class="stat"><span>Prům. tep</span><b>'+r.avgHr+'</b></div>':''}</div></div></header>
     <section class="wrap wv"><p class="mut">Jiné sporty se ukládají jako souhrn a nepočítají se do běžeckých km ani do 80/20.</p><button type="button" class="del" id="oDel">Odebrat z deníku</button></section>`;
    $('#oDel').onclick = ()=>{ OS.D.runs[id] = {deleted:true, updated:Date.now()}; OS.saveRuns(); OS.go('treninky'); OS.toast('Odebráno z deníku. Ve Stravě zůstává.'); };
    return;
  }
  const ty = B().TYPES[r.type] || B().TYPES.easy, zt = (r.z||[]).reduce((a,b)=>a+(b||0),0), low = zt ? ((r.z[0]||0)+(r.z[1]||0))/zt*100 : null;
  v.innerHTML = `<header class="band" style="--mc:var(--c-beh)"><div class="wrap"><div><p class="kick"><button type="button" class="lnk" data-go="treninky">Tréninky</button> · ${esc(longDate(d))}</p><h1>${esc(r.sv && r.sv.n || ty[0])}</h1><p><span class="pill" style="background:${ty[1]}">${ty[0]}</span> ${r.plannedText?esc(r.plannedText)+' · ':''}${link}</p></div>
   <div class="stats"><div class="stat"><span>Vzdálenost</span><b>${nf(r.actualKm,2)} <small>km</small></b></div><div class="stat"><span>Čas</span><b>${fd((r.actualMin||0)*60)}</b></div><div class="stat"><span>Tempo</span><b>${pace((r.actualKm||0)*1000,(r.actualMin||0)*60)} <small>/km</small></b></div>${r.avgHr?'<div class="stat"><span>Prům. tep</span><b>'+r.avgHr+'</b></div>':''}${low!=null?'<div class="stat"><span>Z1–2</span><b>'+Math.round(low)+' <small>%</small></b></div>':''}</div></div></header>
  <section class="wrap wv">
   ${r.sv && r.sv.laps && r.sv.laps.length ? chart(r) + stBox(r) + '<div class="wgrid">'+lapTable(r)+splits(r)+'</div>' : stBox(r) + '<p class="mut">U tohoto tréninku nejsou úseky ze Stravy.</p>'}
   ${r.feel||r.pain ? '<div class="card"><h3>Poznámky</h3>'+(r.feel?'<p>'+esc(r.feel)+'</p>':'')+(r.pain?'<p class="pain">Bolest: '+esc(r.pain)+'</p>':'')+'</div>' : ''}
   <div class="acts" style="margin-top:16px"><button type="button" id="wEdit">Upravit údaje a pocity</button><button type="button" data-go="treninky">Zpět na týden</button></div>
  </section>`;
  $('#wEdit').onclick = ()=>B().openEd(OS.runs.get(id));
  if(r.strava) loadStreams(r);
}

function save(sg){
  const doc = OS.D.runs[curId]; if(!doc) return;
  doc.sg = sg.filter(g=>g.l.length); B().applyGroups(doc); doc.updated = Date.now(); OS.saveRuns(); OS.render();
}
const groups = () => OS.clone((OS.D.runs[curId] && OS.D.runs[curId].sg) || []);
document.addEventListener('change', e=>{
  const c = e.target.closest('[data-lc]'); if(c){ const i = +c.dataset.lc; c.checked ? checked.add(i) : checked.delete(i); OS.render(); return; }
  const g = e.target.closest('[data-gs]'); if(g){ const sg = groups(); sg[+g.dataset.gs].s = g.value; save(sg); OS.toast(g.value ? 'Boty uloženy, čas a km se počítají z úseků.' : 'Úseky jsou bez bot.'); }
});
document.addEventListener('click', e=>{
  if(!curId || OS.cur!=='treninky') return;
  const b = e.target.closest('.wb[data-lap]'); if(b){ const i = +b.dataset.lap; checked.has(i) ? checked.delete(i) : checked.add(i); OS.render(); return; }
  if(e.target.closest('#lMerge')){
    const sel = [...checked].sort((a,b)=>a-b); if(sel.length<2) return; const sg = groups(), first = sg[groupOf(sg, sel[0])];
    const s = first ? first.s : ''; sg.forEach(g=>g.l = g.l.filter(i=>!checked.has(i))); sg.push({l:sel, s}); checked = new Set(); save(sg); OS.toast('Úseky sjednoceny, vyber pro ně boty.'); return;
  }
  if(e.target.closest('#lAll')){ const r = OS.D.runs[curId], sg = groups(); const s = (sg.find(g=>g.s)||{}).s || B().suggestShoe(r.type); checked = new Set(); save([{l:r.sv.laps.map((_,i)=>i), s}]); return; }
  const sp = e.target.closest('[data-split]'); if(sp){ const sg = groups(), g = sg[+sp.dataset.split]; sg.splice(+sp.dataset.split, 1, ...g.l.map(i=>({l:[i], s:g.s}))); save(sg); return; }
});

const api = {render, labels};
return api;
})();
