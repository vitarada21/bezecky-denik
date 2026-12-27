/* Rok – velký kalendář (celý rok na jedné obrazovce, ve stylu Big A## Calendar), mapa roku a rok v číslech.
   Události a „velká věc roku“ jsou v šifrovaném trezoru, tréninky a závod se ukazují vždy. */
OS.rok = (() => {
const {$, $$, esc, nf, ymd, pd, addD, mon, todayS, longDate, MES1, uid} = OS;
const MS = ['led','úno','bře','dub','kvě','čvn','čvc','srp','zář','říj','lis','pro'];
const WD = ['Ne','Po','Út','St','Čt','Pá','So'];
const CATS = {zavod:['Závod','#ff5b35'], dovolena:['Dovolená','#0aa2b4'], prace:['Práce','#3b6fe0'], rodina:['Rodina','#8a63e8'], osobni:['Osobní','#1fa463'], jine:['Ostatní','#8d8d95']};
let year = Math.max(2027, new Date().getFullYear()), tab = 'kalendar', editEv = null;
const B = () => OS.beh;
const events = () => OS.V ? Object.entries(OS.V.events||{}).filter(([,e])=>!e.deleted).map(([id,e])=>({...e,id})) : [];
const runsOn = d => [...OS.runs.values()].filter(r=>r.date===d);
const jr = d => OS.V && OS.V.journal[d] && (OS.V.journal[d].text||'').trim() ? OS.V.journal[d] : null;
const allEvents = () => { const ev = events(); const r = OS.race; if(r.raceDate && !ev.some(e=>e.cat==='zavod' && e.from===r.raceDate)) ev.push({id:'race', title:r.raceName||'Závod', from:r.raceDate, to:r.raceDate, cat:'zavod', auto:true}); return ev; };

/* ---------- velký kalendář ---------- */
function bigCal(){
  const t = todayS(), ev = allEvents();
  const QR = [year+'-03-31', year+'-06-30', year+'-09-30', year+'-12-31'];
  let rows = '';
  for(let m=0;m<12;m++){
    const n = new Date(year,m+1,0).getDate(), mStart = ymd(new Date(year,m,1)), mEnd = ymd(new Date(year,m,n));
    let cells = '';
    for(let d=1; d<=31; d++){
      if(d>n){ cells += '<div class="bd none"></div>'; continue; }
      const dt = new Date(year,m,d), ds = ymd(dt), wd = dt.getDay(), rs = runsOn(ds), done = rs.filter(B().isDone), km = done.reduce((a,r)=>a+(r.actualKm||0),0);
      const mk = (done.length?'':rs.length?'<i style="box-shadow:inset 0 0 0 1.5px var(--c-beh)"></i>':'')+(jr(ds)?'<i style="background:var(--c-denik)"></i>':'')+(QR.includes(ds)?'<i style="background:var(--c-plan)" title="Čtvrtletní revize"></i>':'');
      cells += '<button type="button" class="bd'+(wd===0||wd===6?' we':'')+(ds===t?' tdy':'')+(ds<t?' past':'')+'" data-day="'+ds+'" aria-label="'+esc(longDate(dt))+'"><span><span class="dn">'+d+'</span><span class="wdl">'+WD[wd]+'</span></span><span class="mk">'+(km?'<span class="km">'+nf(km)+'</span>':'')+mk+'</span></button>';
    }
    // události jako pruhy přes dny měsíce, max. 2 řady
    const lanes = [[],[]]; let bars = '';
    ev.filter(e=>e.from<=mEnd && (e.to||e.from)>=mStart).sort((a,b)=>a.from.localeCompare(b.from)).forEach(e=>{
      const s = Math.max(1, e.from<mStart ? 1 : pd(e.from).getDate()), en = Math.min(n, (e.to||e.from)>mEnd ? n : pd(e.to||e.from).getDate());
      // krátká událost: barevný pruh jen přes skutečné dny, název pokračuje vedle něj (a zabere místo v řadě)
      const need = Math.ceil((e.title.length*6.3+14)/34), short = en-s+1 < need, vis = Math.min(31, short ? en+need : en);
      const lane = lanes.findIndex(l=>!l.some(([a,b])=>!(vis<a||s>b))); if(lane<0) return; lanes[lane].push([s,vis]);
      const c = (CATS[e.cat]||CATS.jine)[1], cl = 'ev'+(lane?' l2':''), tip = esc(e.title)+(e.auto?' (cílový závod)':'');
      bars += short
        ? '<span class="'+cl+' evs" style="left:calc('+(s-1)+'/31*100% + 2px);width:calc('+(en-s+1)+'/31*100% - 4px);background:'+c+'" title="'+tip+'" ></span><span class="'+cl+' evl" style="left:calc('+en+'/31*100% + 1px);color:'+c+'" aria-hidden="true">'+esc(e.title)+'</span>'
        : '<span class="'+cl+'" style="left:calc('+(s-1)+'/31*100% + 2px);width:calc('+(en-s+1)+'/31*100% - 4px);background:'+c+'" title="'+tip+'">'+esc(e.title)+'</span>';
    });
    rows += '<div class="brow"><div class="ml">'+MS[m]+'</div><div class="bdays">'+cells+bars+'</div></div>';
  }
  return `<div class="bac"><div class="bacin">${rows}</div></div>
  <div class="bleg"><span><i style="background:var(--c-beh)"></i>km odběhnuto</span><span><i style="box-shadow:inset 0 0 0 1.5px var(--c-beh)"></i>naplánovaný trénink</span><span><i style="background:var(--c-denik)"></i>zápis v deníku</span><span><i style="background:var(--c-plan)"></i>čtvrtletní revize</span>${Object.values(CATS).map(([l,c])=>'<span><i style="background:'+c+';border-radius:3px"></i>'+l+'</span>').join('')}<span>Klepnutím na den otevřeš jeho detail a přidáš událost.</span></div>`;
}

/* ---------- mapa roku (heatmapa) ---------- */
function heat(kind){
  const start = new Date(year,0,1), off = (start.getDay()+6)%7, days = (new Date(year+1,0,1)-start)/864e5, t = todayS();
  let cells = '', mons = '', lastM = -1;
  for(let i=0;i<off;i++) cells += '<i class="o"></i>';
  const weeks = Math.ceil((off+days)/7);
  for(let w=0; w<weeks; w++){ const d = addD(start, w*7-off); const m = d.getFullYear()<year ? 0 : d.getMonth(); mons += '<span>'+(m!==lastM ? MS[m] : '')+'</span>'; lastM = m; }
  for(let i=0;i<days;i++){
    const d = addD(start,i), ds = ymd(d); let c = '', tip = longDate(d);
    if(kind==='beh'){ const km = runsOn(ds).filter(B().isDone).reduce((a,r)=>a+(r.actualKm||0),0); if(km){ const l = km<5?.3:km<10?.5:km<15?.75:1; c = 'background:color-mix(in srgb,var(--c-beh) '+Math.round(l*100)+'%,var(--plane))'; tip += ': '+nf(km)+' km'; } }
    else { const e = jr(ds); if(e){ const l = e.energy ? .25+e.energy/10*.75 : .7; c = 'background:color-mix(in srgb,var(--c-denik) '+Math.round(l*100)+'%,var(--plane))'; tip += ': zápis'+(e.energy?', energie '+e.energy:''); } }
    if(ds===t) c += ';outline:1.5px solid var(--ink);outline-offset:1px';
    cells += '<i style="'+c+'" title="'+esc(tip)+'"></i>';
  }
  const mc = kind==='beh' ? 'var(--c-beh)' : 'var(--c-denik)';
  return `<div class="heat" style="--mc:${mc}"><h3>${kind==='beh'?'Běh: km za den':'Deník: zápisy'+(OS.V?'':' (zamčeno)')}</h3><div class="hmon">${mons}</div><div class="hgrid">${cells}</div>
   <div class="hleg">méně ${[0,.3,.5,.75,1].map(l=>'<i style="background:'+(l?'color-mix(in srgb,'+mc+' '+l*100+'%,var(--plane))':'var(--plane)')+'"></i>').join('')} více${kind==='denik'?' · sytější barva = vyšší energie':''}</div></div>`;
}

/* ---------- rok v číslech ---------- */
function numbers(){
  const ys = String(year), all = [...OS.runs.values()].filter(r=>r.date.startsWith(ys) && B().isDone(r));
  const km = all.reduce((a,r)=>a+(r.actualKm||0),0), longest = all.reduce((a,r)=>Math.max(a,r.actualKm||0),0), min = all.reduce((a,r)=>a+(r.actualMin||0),0);
  const z = all.reduce((a,r)=>{ (r.z||[]).forEach((v,i)=>a[i]+=v||0); return a; },[0,0,0,0,0]), zt = z.reduce((a,b)=>a+b,0);
  const J = OS.V ? Object.entries(OS.V.journal).filter(([d,e])=>d.startsWith(ys) && (e.text||'').trim()) : [];
  const words = J.reduce((a,[,e])=>a+((e.text||'').trim().match(/\S+/g)||[]).length,0);
  let best = 0, curS = 0; for(let d=new Date(year,0,1); d.getFullYear()===year; d=addD(d,1)){ if(jr(ymd(d))){ curS++; best = Math.max(best,curS); } else curS = 0; }
  const en = J.filter(([,e])=>e.energy), avgE = en.length ? en.reduce((a,[,e])=>a+e.energy,0)/en.length : null;
  const N = OS.V ? Object.values(OS.V.notes).filter(n=>!n.deleted && new Date(n.created||0).getFullYear()===year) : [];
  const tags = {}; N.forEach(n=>(n.tags||[]).forEach(t=>tags[t]=(tags[t]||0)+1)); const top = Object.entries(tags).sort((a,b)=>b[1]-a[1]).slice(0,5);
  const gs = OS.V && OS.plan.P ? OS.plan.active().filter(g=>g.title) : [], gp = gs.map(OS.plan.progress).filter(p=>p!=null);
  // týdny: km a průměrná energie
  const w0 = mon(new Date(year,0,1)); const wk = []; for(let i=0;i<53;i++){ const ws = addD(w0,i*7); let k = 0, es = [], n = 0; for(let j=0;j<7;j++){ const ds = ymd(addD(ws,j)); if(!ds.startsWith(ys)) continue; n++; k += runsOn(ds).filter(B().isDone).reduce((a,r)=>a+(r.actualKm||0),0); const e = jr(ds); if(e&&e.energy) es.push(e.energy); } wk.push({k, e: es.length ? es.reduce((a,b)=>a+b,0)/es.length : null}); }
  const mk = Math.max(10, ...wk.map(x=>x.k));
  const pts = wk.map((x,i)=>x.e==null?null:[(i+.5)/53*100, 100-x.e/10*100]).filter(Boolean);
  const card = (l,v,u,s) => '<div class="card"><span>'+l+'</span><b>'+v+(u?' <small>'+u+'</small>':'')+'</b>'+(s?'<span>'+s+'</span>':'')+'</div>';
  return `<p class="ysec" style="--mc:var(--c-beh)">Tréninky</p><div class="ystats">${card('Naběháno',nf(km,0),'km')}${card('Tréninků',all.length,'')}${card('Nejdelší běh',nf(longest),'km')}${card('Čas v pohybu',Math.round(min/60),'h', zt?'Z1–2: '+Math.round((z[0]+z[1])/zt*100)+' %':'')}</div>
  <div class="chartbox"><div class="row" style="display:flex;justify-content:space-between;gap:10px;margin-bottom:10px;font-size:13px;color:var(--mut)"><span><i class="sw" style="background:var(--c-beh)"></i>km za týden</span><span><i class="sw" style="background:var(--c-denik);border-radius:50%"></i>průměrná energie z deníku (1–10)</span></div>
   <div class="ech">${wk.map(x=>'<i style="height:'+(x.k/mk*100)+'%" title="'+nf(x.k)+' km"></i>').join('')}${pts.length>1?'<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="'+pts.map(p=>p.join(',')).join(' ')+'" fill="none" stroke="var(--c-denik)" stroke-width="2.5" vector-effect="non-scaling-stroke" stroke-linejoin="round"/></svg>':''}</div>
   <div class="lab" style="grid-template-columns:repeat(12,minmax(0,1fr))">${MS.map(m=>'<span>'+m+'</span>').join('')}</div></div>
  ${OS.V ? `<p class="ysec" style="--mc:var(--c-denik)">Deník</p><div class="ystats">${card('Zápisů',J.length,'')}${card('Slov',nf(words,0),'')}${card('Nejdelší série',best,'dní')}${card('Průměrná energie',avgE==null?'–':nf(avgE),'/ 10')}</div>
  <p class="ysec" style="--mc:var(--c-pozn)">Poznámky a cíle</p><div class="ystats">${card('Nových poznámek',N.length,'')}${card('Nejčastější štítky',top.length?'<span style="font-size:16px;letter-spacing:0">'+top.map(([t])=>'#'+esc(t)).join(' ')+'</span>':'–','')}${card('Hlavních cílů',gs.length,'')}${card('Průměrný pokrok cílů',gp.length?Math.round(gp.reduce((a,b)=>a+b,0)/gp.length*100):'–',gp.length?'%':'')}</div>` : '<div class="lock" style="margin-top:14px"><p class="mut">Statistiky deníku, poznámek a cílů uvidíš po odemknutí.</p><button type="button" class="pri" data-unlock>Odemknout</button></div>'}`;
}

/* ---------- vykreslení ---------- */
function render(v, sub){
  if(sub && ['kalendar','mapa','cisla'].includes(sub)) tab = sub;
  OS.setSub(tab==='kalendar'?'':tab);
  const yd = OS.V && OS.V.years && OS.V.years[year] || {};
  const tabs = [['kalendar','Kalendář'],['mapa','Mapa roku'],['cisla','V číslech']];
  v.innerHTML = `<header class="band" style="--mc:var(--c-rok)"><div class="wrap"><div><p class="kick">Rok</p><h1>Rok ${year} na jedné obrazovce</h1><div class="sub">${tabs.map(([k,l])=>'<button type="button" data-yt="'+k+'" class="'+(k===tab?'on':'')+'">'+l+'</button>').join('')}</div></div>
    <div class="ynav"><button type="button" data-yn="-1" aria-label="Předchozí rok">‹</button><b>${year}</b><button type="button" data-yn="1" aria-label="Další rok">›</button></div></div></header>
  <div class="wrap"><div class="yhead"><div class="bigthing"><span>Velká věc roku</span>${OS.V?'<input id="bigthing" value="'+esc(yd.big||'')+'" placeholder="Jedna věc, podle které si tenhle rok zapamatuješ">':'<button type="button" class="link" data-unlock style="border:0;background:none;color:var(--mut);text-decoration:underline">Odemkni a napiš ji</button>'}</div>
   ${tab==='kalendar'?'<button type="button" class="pri" data-newev>+ Událost</button>':''}</div>
   ${tab==='kalendar' ? bigCal() : tab==='mapa' ? heat('beh')+heat('denik') : numbers()}</div>`;
  const bt = v.querySelector('#bigthing'); if(bt) bt.oninput = ()=>{ OS.V.years = OS.V.years||{}; OS.V.years[year] = {big:bt.value, updated:Date.now()}; OS.vaultChanged(); };
  const bac = v.querySelector('.bac'); if(bac && year===new Date().getFullYear()){ const td = bac.querySelector('.bd.tdy'); if(td && bac.scrollWidth>bac.clientWidth) bac.scrollLeft = td.offsetLeft - 120; }
}
document.addEventListener('click', e=>{
  const yt = e.target.closest('[data-yt]'); if(yt){ tab = yt.dataset.yt; OS.setSub(tab==='kalendar'?'':tab); OS.render(); return; }
  const yn = e.target.closest('[data-yn]'); if(yn){ year += +yn.dataset.yn; OS.render(); return; }
  if(e.target.closest('[data-newev]')){ openEvent(null, year===new Date().getFullYear() ? todayS() : year+'-01-01'); return; }
  const ee = e.target.closest('[data-ev]'); if(ee){ openEvent(ee.dataset.ev); return; }
  const de = e.target.closest('[data-dayact]'); if(de){ const a = de.dataset.dayact, d = de.dataset.d; OS.closeOv();
    if(a==='run') OS.beh.openEd(null, d); else if(a==='ev') openEvent(null, d); else if(a==='jr'){ OS.denik.setDate(d); OS.go('denik'); } return; }
  const d = e.target.closest('.bd[data-day]'); if(d){ openDay(d.dataset.day); }
});

/* ---------- detail dne ---------- */
function openDay(d){
  const rs = runsOn(d), e = OS.V ? OS.V.journal[d] : null, ev = allEvents().filter(x=>x.from<=d && (x.to||x.from)>=d);
  const ns = OS.V ? Object.entries(OS.V.notes).filter(([,n])=>!n.deleted && n.created && ymd(new Date(n.created))===d).map(([id,n])=>({...n,id})) : [];
  $('#dayBody').innerHTML = `<div style="display:flex;justify-content:space-between;align-items:start;gap:10px"><h2 id="dTitle" style="margin:0">${esc(longDate(pd(d)))}</h2><button type="button" data-close aria-label="Zavřít">✕</button></div>
   <div class="dsec" style="--mc:var(--c-beh)"><h3>Tréninky</h3>${rs.length ? rs.map(r=>OS.beh.runRow(r)).join('') : '<p class="mut" style="margin:0 0 8px">Žádný trénink.</p>'}<button type="button" data-dayact="run" data-d="${d}">+ Trénink</button></div>
   ${OS.gym.inRange(d,d).length ? '<div class="dsec" style="--mc:var(--c-gym)"><h3>Posilovna</h3>'+OS.gym.inRange(d,d).map(w=>OS.gym.row(w)).join('')+'</div>' : ''}
   <div class="dsec" style="--mc:var(--c-rok)"><h3>Události</h3>${OS.V ? ev.map(x=>x.auto ? '<div class="evrow" style="border:1px solid var(--line);border-radius:12px;padding:0 14px"><i style="background:'+CATS.zavod[1]+'"></i>'+esc(x.title)+' <span class="mut">(cílový závod z Tréninků)</span></div>' : '<button type="button" class="evrow" data-ev="'+esc(x.id)+'"><i style="background:'+(CATS[x.cat]||CATS.jine)[1]+'"></i><span>'+esc(x.title)+(x.to&&x.to!==x.from?' <span class="mut">('+pd(x.from).getDate()+'. '+(pd(x.from).getMonth()+1)+'. – '+pd(x.to).getDate()+'. '+(pd(x.to).getMonth()+1)+'.)</span>':'')+'</span></button>').join('') + '<button type="button" data-dayact="ev" data-d="'+d+'">+ Událost</button>' : '<p class="mut">Události jsou zamčené.</p>'}</div>
   <div class="dsec" style="--mc:var(--c-denik)"><h3>Deník</h3>${OS.V ? (e && (e.text||'').trim() ? '<p class="mut" style="margin:0 0 4px;font-size:14px">'+esc(e.q||'')+'</p><p style="font-family:var(--serif);font-size:17px;white-space:pre-wrap;margin:0 0 10px">'+esc(e.text.length>400 ? e.text.slice(0,400)+'…' : e.text)+'</p>' : '<p class="mut" style="margin:0 0 8px">'+esc(OS.denik.question(d))+'</p>')+'<button type="button" data-dayact="jr" data-d="'+d+'">'+(e&&(e.text||'').trim()?'Otevřít v deníku':'Napsat zápis')+'</button>' : '<p class="mut">Deník je zamčený.</p>'}</div>
   ${ns.length?'<div class="dsec" style="--mc:var(--c-pozn)"><h3>Poznámky z tohoto dne</h3><ul class="nl" style="margin:0">'+ns.map(n=>'<li><button type="button" data-nid="'+esc(n.id)+'"><b>'+esc(OS.pozn.titleOf(n))+'</b></button></li>').join('')+'</ul></div>':''}`;
  OS.openOv('#ovD');
}

/* ---------- editor události ---------- */
$('#eCat').innerHTML = Object.entries(CATS).map(([k,[l,c]])=>'<label><input type="radio" name="ecat" value="'+k+'"><i style="background:'+c+'"></i>'+l+'</label>').join('');
function openEvent(id, date){
  if(!OS.V){ OS.closeOv(); OS.askUnlock(); return; }
  editEv = id; const e = id ? OS.V.events[id] : {title:'', from:date, to:date, cat:'osobni', note:''};
  $('#eTitle').textContent = id ? 'Upravit událost' : 'Nová událost';
  $('#eName').value = e.title||''; $('#eFrom').value = e.from||date; $('#eTo').value = e.to||e.from||date; $('#eNote').value = e.note||''; $('#eErr').textContent = '';
  $$('#eCat input').forEach(i=>i.checked = i.value===(e.cat||'osobni'));
  $('#eDel').style.display = id ? '' : 'none';
  OS.closeOv(); OS.openOv('#ovE'); setTimeout(()=>$('#eName').focus(), 40);
}
$('#ef').addEventListener('submit', e=>{
  e.preventDefault(); const t = $('#eName').value.trim(), f = $('#eFrom').value; let to = $('#eTo').value || f;
  if(!t || !f){ $('#eErr').textContent = 'Vyplň název a datum.'; return; }
  if(to < f) to = f;
  const id = editEv || 'e'+uid(), old = OS.V.events[id] || {};
  OS.V.events[id] = {...old, title:t, from:f, to, cat:(document.querySelector('#eCat input:checked')||{}).value||'jine', note:$('#eNote').value.trim(), updated:Date.now(), created:old.created||Date.now()};
  OS.vaultChanged(); OS.closeOv(); OS.toast('Událost uložena.'); if(pd(f).getFullYear()!==year && OS.cur==='rok') year = pd(f).getFullYear(); OS.render();
});
$('#eDel').addEventListener('click', ()=>{ const id = editEv, before = OS.clone(OS.V.events[id]); OS.V.events[id] = {deleted:true, updated:Date.now()}; OS.vaultChanged(); OS.closeOv(); OS.render(); OS.toast('Událost smazána', ()=>{ OS.V.events[id] = {...before, updated:Date.now()}; OS.vaultChanged(); OS.render(); }); });

const api = {render, openDay, openEvent, CATS};
OS.mods.rok = api;
return api;
})();
