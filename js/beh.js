/* Tréninky – převzatý Běžecký deník jako modul systému. */
OS.beh = (() => {
const {$, $$, esc, nf, pad, ymd, pd, addD, mon, todayS} = OS;
const ZC = ['var(--z1)','var(--z2)','var(--z3)','var(--z4)','var(--z5)'];
const TYPES = {easy:['Easy run','var(--z2)'],tempo:['Tempo','var(--z4)'],int:['Intervaly','var(--z5)'],long:['Long run','var(--long)']};
const DN = ['Po','Út','St','Čt','Pá','So','Ne'];
const num = v => { v = String(v ?? '').trim().replace(',','.'); if(!v) return null; const n = parseFloat(v); return isFinite(n) ? n : null; };
const dur = v => { v = String(v ?? '').trim().replace(',','.'); if(!v) return null; if(v.includes(':')){ const p = v.split(':').map(Number); if(p.some(isNaN)) return null; return p.length===3 ? p[0]*60+p[1]+p[2]/60 : p[0]+p[1]/60; } return num(v); };
const fdur = m => { if(m==null) return ''; const s = Math.round(m*60), h = Math.floor(s/3600), mm = Math.floor(s%3600/60), ss = s%60; return h ? h+':'+pad(mm)+':'+pad(ss) : mm+':'+pad(ss); };
const fmin = m => { m = Math.round(m||0); return m>=60 ? Math.floor(m/60)+' h '+(m%60)+' min' : m+' min'; };
const pace = (min,km) => (min>0 && km>0) ? fdur(min/km)+'/km' : '';
const zsum = r => (r.z||[]).reduce((a,b)=>a+(b||0),0);
const isDone = r => (r.actualKm>0)||(r.actualMin>0)||zsum(r)>0;
let week = mon(new Date()), editing = null, tab = '', per = OS.ls.get('os_boty_per') || 'mesic', pOff = 0, pFrom = '', pTo = '', editShoe = null, rowsSh = [];

/* ---------- boty ---------- */
const SHC = ['#ff5b35','#3b6fe0','#1fa463','#8a63e8','#e19b06','#0aa2b4','#d6457a','#6b7280'];
const shoesAll = () => Object.entries(OS.SH.shoes).filter(([,x])=>!x.deleted).map(([id,x])=>({...x, id}));
const shoeName = id => { const x = OS.SH.shoes[id]; return x && !x.deleted ? x.name : 'Smazané boty'; };
const shoeCol = id => { const x = OS.SH.shoes[id]; return SHC[(x && x.c) || 0] || SHC[0]; };
// rozpočítá trénink na boty: minuty zapsané, km poměrem minut (u jedněch bot celé km)
function shoeUse(r){
  const e = (r.shoes||[]).filter(x=>x && x.s); if(!e.length || !isDone(r)) return [];
  const mins = e.map(x=>x.min!=null ? x.min : (e.length===1 ? (r.actualMin||0) : 0)), tot = mins.reduce((a,b)=>a+b,0);
  return e.map((x,i)=>({s:x.s, min:mins[i], km: x.km!=null ? x.km : e.length===1 ? (r.actualKm||0) : tot ? (r.actualKm||0)*mins[i]/tot : 0}));
}
function shoeTotals(from, to){
  const m = {};
  for(const r of OS.runs.values()){ if((from && r.date<from) || (to && r.date>to)) continue;
    for(const u of shoeUse(r)){ const t = m[u.s] || (m[u.s] = {min:0, km:0, n:0, first:r.date, last:r.date}); t.min += u.min; t.km += u.km; t.n++; if(r.date<t.first) t.first = r.date; if(r.date>t.last) t.last = r.date; } }
  return m;
}
function suggestShoe(type){ // naposledy použité boty pro stejný typ tréninku, jinak naposledy použité vůbec
  const act = new Set(shoesAll().filter(x=>!x.retired).map(x=>x.id)); if(!act.size) return '';
  const rs = [...OS.runs.values()].filter(r=>r.shoes && r.shoes.length).sort((a,b)=>b.date.localeCompare(a.date));
  const pick = l => { for(const r of l) for(const x of r.shoes) if(act.has(x.s)) return x.s; return ''; };
  return pick(rs.filter(r=>r.type===type)) || pick(rs) || [...act][0];
}
const shoeForGear = g => { if(!g) return ''; const x = shoesAll().find(s=>s.stravaGear===g && !s.retired) || shoesAll().find(s=>s.stravaGear===g); return x ? x.id : ''; };
// boty z úseků: každá skupina úseků má jedny boty, čas a km se sečtou z úseků (pohybový čas)
function applyGroups(doc){
  const L = doc.sv && doc.sv.laps; if(!L || !L.length || !doc.sg){ return doc; }
  const m = {};
  for(const g of doc.sg){ if(!g.s) continue; const t = m[g.s] || (m[g.s] = {s:g.s, min:0, km:0}); for(const i of g.l){ const l = L[i]; if(!l) continue; t.min += l[1]/60; t.km += l[0]/1000; } }
  const out = Object.values(m).map(x=>({s:x.s, min:Math.round(x.min*10)/10, km:Math.round(x.km*100)/100}));
  if(out.length) doc.shoes = out; else delete doc.shoes;
  return doc;
}
const costKm = x => x && x.price && x.limitKm ? x.price/x.limitKm : null;
const kc = v => nf(v, v<100 ? 2 : 0)+' Kč';
const wearOf = (x, tot) => { const km = (x.startKm||0) + (tot ? tot.km : 0), lim = x.limitKm || 700; return {km, lim, p:km/lim, cls: km>=lim ? 'bad' : km>=lim*0.85 ? 'warn' : 'ok'}; };

function stats(list){
  const s = {plan:0,done:0,min:0,z:[0,0,0,0,0],n:list.length,nd:0,planToDate:0}; const t = todayS();
  for(const r of list){
    s.plan += r.plannedKm||0; if(r.date<=t) s.planToDate += r.plannedKm||0;
    if(isDone(r)){ s.nd++; s.done += r.actualKm||0; s.min += r.actualMin||0; (r.z||[]).forEach((v,i)=>s.z[i]+=v||0); }
  }
  s.zt = s.z.reduce((a,b)=>a+b,0); s.low = s.z[0]+s.z[1]; s.high = s.zt-s.low; s.hp = s.zt ? s.high/s.zt*100 : null;
  return s;
}
function runsIn(ws){ const a = ymd(ws), b = ymd(addD(ws,6)); return [...OS.runs.values()].filter(r=>r.date>=a && r.date<=b).sort((x,y)=>x.date.localeCompare(y.date)||(x.created||0)-(y.created||0)); }
const wkLabel = ws => { const we = addD(ws,6); return ws.getDate()+'. '+(ws.getMonth()!==we.getMonth()?(ws.getMonth()+1)+'. ':'')+'– '+we.getDate()+'. '+(we.getMonth()+1)+'. '+we.getFullYear(); };
const totalKm = () => [...OS.runs.values()].reduce((a,r)=>a+(isDone(r)?r.actualKm||0:0),0);
function raceInfo(){
  const st = OS.race; if(!st.raceDate) return null;
  const days = Math.round((pd(st.raceDate) - pd(todayS()))/864e5), d = pd(st.raceDate);
  return {days, html: days>0 ? days+' <small>dní do závodu</small>' : days===0 ? 'Dnes <small>je závod</small>' : 'Po <small>závodě</small>',
    text:(st.raceName||'Závod')+' · '+d.getDate()+'. '+(d.getMonth()+1)+'. '+d.getFullYear()+(days>0?' · '+nf(days/7,1)+' týdne':'')+(st.raceGoal?' · cíl '+st.raceGoal:'')};
}
function runRow(r, cls='run'){
  const d = pd(r.date), ty = TYPES[r.type]||TYPES.easy, dn = isDone(r), zt = zsum(r), t = todayS();
  const plan = [r.plannedKm?'plán <b>'+nf(r.plannedKm)+' km</b>':'', r.plannedMin?'<b>'+esc(fdur(r.plannedMin))+'</b> min':''].filter(Boolean).join(' · ');
  const act = dn ? [r.actualKm?'<b>'+nf(r.actualKm,2)+' km</b>':'', r.actualMin?'<b>'+esc(fdur(r.actualMin))+'</b>':'', pace(r.actualMin,r.actualKm), r.avgHr?r.avgHr+' tep':''].filter(Boolean).join(' · ') : '';
  return '<button type="button" class="'+cls+(dn?' done':'')+'" data-run="'+esc(r.id)+'"><div class="day'+(r.date===t?' today':'')+'">'+DN[(d.getDay()+6)%7]+'<small>'+d.getDate()+'. '+(d.getMonth()+1)+'.</small></div><div>'
    +'<span class="pill" style="background:'+ty[1]+'">'+ty[0]+'</span>'+(dn?'<span class="mut" style="font-size:14px;font-weight:600">Odběhnuto</span>':'<span class="mut" style="font-size:14px">Naplánováno</span>')+(r.sv?'<span class="stv">Strava'+(r.sv.laps&&r.sv.laps.length>1?' · '+r.sv.laps.length+' úseků':'')+'</span>':'')
    +(r.plannedText?'<div class="pt">'+esc(r.plannedText)+'</div>':'')
    +'<div class="meta">'+(plan?'<span>'+plan+'</span>':'')+(act?'<span>'+act+'</span>':'')+(r.shoes&&r.shoes.length?'<span class="shcs">'+r.shoes.filter(x=>x&&x.s).map(x=>'<span class="shc"><i style="background:'+shoeCol(x.s)+'"></i>'+esc(shoeName(x.s))+(r.shoes.length>1&&x.min?' · '+Math.round(x.min)+' min':'')+'</span>').join('')+'</span>':'')+'</div>'
    +(zt?'<div class="mz">'+(r.z||[]).map((v,i)=>'<i style="width:'+((v||0)/zt*100)+'%;background:'+ZC[i]+'"></i>').join('')+'</div>':'')
    +(r.pain?'<div class="pain">Bolest: '+esc(r.pain)+'</div>':'')
    +'</div></button>';
}
function othersIn(a, b){ return [...OS.others.values()].filter(r=>r.date>=a && r.date<=b).sort((x,y)=>x.date.localeCompare(y.date)); }
// posilovna z aplikace + sporty ze Stravy; stejné posilování ze Stravy se neukazuje dvakrát, jen se z něj vezme tep
function othersHtml(a, b){
  const st = othersIn(a, b), g = OS.gym.inRange(a, b).sort((a,b)=>a.start-b.start), used = new Set();
  const rows = g.map(w=>{ const m = st.find(r=>r.sport==='WeightTraining' && r.date===w.date && !used.has(r.id)); if(m) used.add(m.id); return [w.date, OS.gym.row(w, m && m.avgHr)]; }).concat(st.filter(r=>!used.has(r.id)).map(r=>[r.date, otherRow(r)])).sort((x,y)=>x[0].localeCompare(y[0])).reverse(); // nejnovější nahoře
  return rows.length ? '<div class="oth"><h3>Další sporty</h3>'+rows.map(x=>x[1]).join('')+'</div>' : '';
}
function otherRow(r){
  const d = pd(r.date), km = r.actualKm;
  return '<button type="button" class="orow" data-run="'+esc(r.id)+'"><span class="day">'+DN[(d.getDay()+6)%7]+' <small>'+d.getDate()+'. '+(d.getMonth()+1)+'.</small></span><span><b>'+esc(r.sportName||r.sport)+'</b> <span class="mut">'+esc(r.name||'')+'</span></span><span class="mut">'+[km ? (r.sport==='Swim' ? nf(km*1000,0)+' m' : nf(km,1)+' km') : '', r.actualMin ? fmin(r.actualMin) : '', r.avgHr ? r.avgHr+' tep' : ''].filter(Boolean).join(' · ')+'</span></button>';
}
function alerts(s, list, cur){
  const out = [], t = todayS();
  if(s.hp!=null && s.zt>=20){
    const need = Math.max(0, Math.round(4*s.high - s.low));
    const left = list.filter(r=>!isDone(r) && r.date>=t && (r.type==='tempo'||r.type==='int'));
    const leftTxt = left.length ? ' Ještě tě čeká '+left.map(r=>(TYPES[r.type][0]).toLowerCase()+' ('+DN[(pd(r.date).getDay()+6)%7]+')').join(', ')+': zvaž zkrácení intenzivní části nebo ho změň na easy run.' : '';
    if(s.hp>25) out.push(['bad','Intenzita výrazně nad plánem: '+Math.round(s.hp)+' % v Z3–Z5 (cíl 20 %).', (cur?'Zbylé tréninky týdne běž opravdu volně v Z1–Z2. Na návrat k 80/20 chybí asi '+need+' min nízké intenzity.'+leftTxt:'Tento týden skončil s příliš vysokou intenzitou. Příští týden hlídej klidné běhy.')]);
    else if(s.hp>20) out.push(['warn','Lehce nad 20 %: '+Math.round(s.hp)+' % v Z3–Z5.', cur?'Easy běhy drž dole v Z2. Na 80/20 chybí asi '+need+' min nízké intenzity.':'Mírně intenzivnější týden.']);
    else out.push(['ok','Intenzita v pořádku: '+Math.round(100-s.hp)+' / '+Math.round(s.hp)+'.', 'Držíš pravidlo 80/20.']);
  }
  if(s.plan>0){
    const past = ymd(addD(week,6)) < t;
    if(past){ const p = s.done/s.plan*100; if(p<85) out.push(['warn','Objem splněn na '+Math.round(p)+' %.','Odběhnuto '+nf(s.done)+' z '+nf(s.plan)+' km.']); else if(p>115) out.push(['warn','Objem překročen: '+Math.round(p)+' % plánu.','Pozor na přetížení.']); }
    else if(cur && s.planToDate>0 && s.done < s.planToDate*0.85) out.push(['warn','Mírně za plánem.','Do dneška bylo v plánu '+nf(s.planToDate)+' km, odběhnuto '+nf(s.done)+' km.']);
  }
  return out.map(a=>'<div class="alert '+a[0]+'"><strong>'+esc(a[1])+'</strong>'+esc(a[2])+'</div>').join('');
}

const tabsHtml = t => [['','Týden'],['posilovna','Posilovna'],['strava','Strava'],['boty','Boty']].map(([k,l])=>'<button type="button" data-bt="'+k+'" class="'+(t===k?'on':'')+'">'+l+'</button>').join('');
function head(ri, sNow){
  return `<header class="band" style="--mc:var(--c-beh)"><div class="wrap"><div><p class="kick">Tréninky</p><h1>${ri?(ri.days>0?ri.days+' dní do závodu':ri.days===0?'Dnes je závod':'Po závodě'):'Tréninky'}</h1><p>${esc(ri?ri.text:'Nastav si cílový závod a uvidíš odpočet.')} <button type="button" class="lnk" id="raceBtn">${ri?'upravit závod':'nastavit závod'}</button></p><div class="sub">${tabsHtml(tab)}</div></div>
  <div class="stats"><div class="stat"><span>Tento týden</span><b>${nf(sNow.done)} <small>/ ${nf(sNow.plan)} km</small></b></div><div class="stat"><span>Celá příprava</span><b>${nf(totalKm(),0)} <small>km</small></b></div><div class="stat"><span>Intenzita 80/20</span><b>${sNow.hp==null?'–':Math.round(100-sNow.hp)+' / '+Math.round(sNow.hp)}</b></div></div></div></header>`;
}
function range(){
  const t = new Date(), y = t.getFullYear(), m = t.getMonth();
  if(per==='tyden') return [ymd(mon(t)), ymd(addD(mon(t),6)), 'Tento týden'];
  if(per==='mesic'){ const d = new Date(y,m+pOff,1), n = OS.MES1[d.getMonth()]; return [ymd(d), ymd(new Date(y,m+pOff+1,0)), n[0].toUpperCase()+n.slice(1)+' '+d.getFullYear()]; }
  if(per==='p15'){ const s = m + pOff - (t.getDate()<15 ? 1 : 0); return [ymd(new Date(y,s,15)), ymd(new Date(y,s+1,14)), pOff===0 ? 'Aktuální období' : pOff===-1 ? 'Minulé období' : 'Období']; } // 15. patří vždy do nového období, ať se nepočítá dvakrát
  if(per==='d30') return [ymd(addD(t,-29)), ymd(t), 'Posledních 30 dní'];
  if(per==='rok') return [y+'-01-01', y+'-12-31', 'Rok '+y];
  if(per==='vlastni'){ if(!pFrom) pFrom = ymd(addD(t,-90)); if(!pTo) pTo = ymd(t); return [pFrom, pTo, 'Vlastní období']; }
  return ['', '', 'Celkem'];
}
function renderShoes(v){
  const ri = raceInfo(), sNow = stats(runsIn(mon(new Date())));
  const all = shoesAll(), [a, b, lbl] = range(), pt = shoeTotals(a, b), life = shoeTotals('', '');
  const used = Object.entries(pt).sort((x,y)=>y[1].km-x[1].km), sumMin = used.reduce((s,[,t])=>s+t.min,0), sumKm = used.reduce((s,[,t])=>s+t.km,0);
  const save = id => { const c = costKm(OS.SH.shoes[id]); return c==null ? null : pt[id].km*c; };
  const saveSum = used.reduce((s,[id])=>s+(save(id)||0),0), noPrice = used.filter(([id])=>save(id)==null).length;
  const missing = [...OS.runs.values()].filter(r=>isDone(r) && (!a || r.date>=a) && (!b || r.date<=b) && !(r.shoes&&r.shoes.length)).sort((x,y)=>y.date.localeCompare(x.date));
  const PER = [['tyden','Týden'],['mesic','Měsíc'],['p15','Od 15. do 15.'],['d30','30 dní'],['rok','Letos'],['vse','Celkem'],['vlastni','Vlastní']];
  const card = x => { const t = life[x.id], w = wearOf(x, x.since ? shoeTotals(x.since, '')[x.id] : t), ck = costKm(x);
    return '<div class="card shcard"><div class="shtop"><i style="background:'+SHC[x.c||0]+'"></i><h3>'+esc(x.name)+'</h3><button type="button" class="lnk" data-shoe="'+esc(x.id)+'">upravit</button></div>'
      +'<div class="num">'+nf(w.km,0)+' <small>/ '+nf(w.lim,0)+' km</small></div><div class="bar wear '+w.cls+'"><i style="width:'+Math.min(100,w.p*100)+'%"></i></div>'
      +'<div class="mut">'+(w.cls==='bad' ? 'Za hranicí životnosti, zvaž nové boty.' : w.cls==='warn' ? 'Blíží se konec životnosti, zbývá asi '+nf(w.lim-w.km,0)+' km.' : 'Zbývá asi '+nf(w.lim-w.km,0)+' km.')+'</div>'
      +'<div class="shmeta"><span><b>'+(t?t.n:0)+'</b> běhů</span><span><b>'+fmin(t?t.min:0)+'</b></span>'+(t?'<span>naposledy '+pd(t.last).getDate()+'. '+(pd(t.last).getMonth()+1)+'.</span>':'')+(x.startKm?'<span>z toho '+nf(x.startKm,0)+' km '+(x.since?'ze Stravy':'před zapsáním')+'</span>':'')+'</div>'
      +'<div class="shcost">'+(ck ? '<b>'+kc(ck)+'</b> za km · cena '+nf(x.price,0)+' Kč' : '<button type="button" class="lnk" data-shoe="'+esc(x.id)+'">doplnit cenu</button> a uvidíš cenu za km')+'</div></div>'; };
  const act = all.filter(x=>!x.retired), ret = all.filter(x=>x.retired);
  v.innerHTML = head(ri, sNow)+`<section class="wrap shv">
   <div class="rh"><h2>Naběháno v botách</h2><div style="display:flex;gap:8px;flex-wrap:wrap">${OS.strava && OS.strava.gear.length ? '<button type="button" data-gearimp>Načíst boty ze Stravy</button>' : ''}<button class="add" type="button" data-shoe="">+ Přidat boty</button></div></div>
   <div class="per">${PER.map(([k,l])=>'<button type="button" data-per="'+k+'" class="'+(k===per?'on':'')+'">'+l+'</button>').join('')}</div>
   ${per==='vlastni'?'<div class="two prange"><label class="f">Od<input type="date" id="pFrom" value="'+pFrom+'"></label><label class="f">Do<input type="date" id="pTo" value="'+pTo+'"></label></div>':''}
   <div class="card shtab"><div class="shph"><h3>${esc(lbl)}${a&&b?' · '+pd(a).getDate()+'. '+(pd(a).getMonth()+1)+'. – '+pd(b).getDate()+'. '+(pd(b).getMonth()+1)+'. '+pd(b).getFullYear():''}</h3>${per==='p15'||per==='mesic' ? '<div class="ynav"><button type="button" data-poff="-1" aria-label="Předchozí období">‹</button><button type="button" data-poff="1" aria-label="Další období"'+(pOff>=0?' disabled':'')+'>›</button></div>' : ''}</div>
    ${used.length ? '<table><thead><tr><th>Boty</th><th>Běhů</th><th>Čas</th><th>Km</th><th>Odložit</th><th class="shpc">Podíl času</th></tr></thead><tbody>'+used.map(([id,t])=>'<tr><td><span class="shc"><i style="background:'+shoeCol(id)+'"></i>'+esc(shoeName(id))+'</span></td><td>'+t.n+'</td><td>'+fmin(t.min)+'</td><td>'+nf(t.km)+'</td><td>'+(save(id)==null?'<span class="mut">bez ceny</span>':kc(save(id)))+'</td><td class="shpc"><div class="bar"><i style="width:'+(sumMin?t.min/sumMin*100:0)+'%;background:'+shoeCol(id)+'"></i></div><small>'+(sumMin?Math.round(t.min/sumMin*100):0)+' %</small></td></tr>').join('')+'</tbody><tfoot><tr><td>Celkem</td><td>'+used.reduce((s,[,t])=>s+t.n,0)+'</td><td>'+fmin(sumMin)+'</td><td>'+nf(sumKm)+'</td><td>'+kc(saveSum)+'</td><td class="shpc"></td></tr></tfoot></table>'
      +'<div class="save"><span>Na nové boty si za toto období odlož</span><b>'+kc(saveSum)+'</b><small>'+nf(sumKm,1)+' km × cena za km jednotlivých bot'+(noPrice?' · u '+noPrice+' bot chybí cena, nejsou započtené':'')+'</small></div>'
      : '<p class="mut">'+(all.length ? 'V tomto období nemáš u žádného tréninku zapsané boty.' : 'Přidej svoje boty a pak je u každého tréninku vyber. Tady uvidíš, kolik jsi v kterých naběhal.')+'</p>'}
    ${missing.length && all.length ? '<p class="hint shmiss">'+missing.length+' '+(missing.length===1?'trénink':missing.length<5?'tréninky':'tréninků')+' v tomto období nemá zapsané boty. <button type="button" class="lnk" data-run="'+esc(missing[0].id)+'">doplnit nejnovější</button></p>' : ''}
    <p class="hint">Km se u tréninku ve více botách rozpočítají podle minut.</p></div>
   ${act.length ? '<h2 class="sh">Moje boty</h2><div class="shoes">'+act.map(card).join('')+'</div>' : ''}
   ${ret.length ? '<details class="shret"><summary>Vyřazené boty ('+ret.length+')</summary><div class="shoes">'+ret.map(card).join('')+'</div></details>' : ''}
  </section>`;
  $('#raceBtn').onclick = openRace;
  const f = $('#pFrom'), t2 = $('#pTo'); if(f){ f.onchange = ()=>{ pFrom = f.value; renderShoes(v); }; t2.onchange = ()=>{ pTo = t2.value; renderShoes(v); }; }
}
document.addEventListener('click', e=>{
  const bt = e.target.closest('[data-bt]'); if(bt){ tab = bt.dataset.bt; OS.setSub(tab); OS.render(); return; }
  const pe = e.target.closest('[data-per]'); if(pe){ per = pe.dataset.per; pOff = 0; OS.ls.set('os_boty_per', per); OS.render(); return; }
  const po = e.target.closest('[data-poff]'); if(po){ pOff = Math.min(0, pOff + +po.dataset.poff); OS.render(); return; }
  const sh = e.target.closest('[data-shoe]'); if(sh){ openShoe(sh.dataset.shoe || null); return; }
  if(e.target.closest('[data-gearimp]')){ importGear(); return; }
});

function render(v, sub){
  if(sub && sub.startsWith('t-') && OS.workout){ tab = ''; return OS.workout.render(v, sub.slice(2)); }
  if(sub && sub.startsWith('posilovna')){ tab = 'posilovna'; return OS.gym.render(v, sub.slice(10)); }
  if(sub==='boty' || sub==='strava') tab = sub; else if(OS.cur==='treninky') tab = '';
  if(tab==='boty') return renderShoes(v);
  if(tab==='strava'){ const ri = raceInfo(), sNow = stats(runsIn(mon(new Date()))); v.innerHTML = head(ri, sNow)+'<section class="wrap shv">'+OS.strava.renderImport()+'</section>'; $('#raceBtn').onclick = openRace; return; }
  const ri = raceInfo(), sNow = stats(runsIn(mon(new Date())));
  const list = runsIn(week), s = stats(list), cur = ymd(week)===ymd(mon(new Date()));
  // trend
  const end = mon(new Date()) > week ? mon(new Date()) : week;
  const ws = []; for(let i=11;i>=0;i--) ws.push(addD(end,-7*i));
  const st = ws.map(w=>({w, s:stats(runsIn(w))}));
  const mx = Math.max(10, ...st.map(x=>Math.max(x.s.plan,x.s.done)));
  const cols = 'grid-template-columns:repeat('+ws.length+',minmax(0,1fr))';
  const last4 = []; const cw = mon(new Date()); for(let i=0;i<4;i++) last4.push(stats(runsIn(addD(cw,-7*i))));
  const done4 = last4.reduce((a,x)=>a+x.done,0), zt4 = last4.reduce((a,x)=>a+x.zt,0), hi4 = last4.reduce((a,x)=>a+x.high,0);
  v.innerHTML = head(ri, sNow)+`
  <section class="wk wrap">
   <div class="nav"><h2>${(cur?'Tento týden · ':'')+wkLabel(week)}</h2><button id="prev" type="button" aria-label="Předchozí týden">‹</button><button id="today" type="button">Dnes</button><button id="next" type="button" aria-label="Další týden">›</button></div>
   <div class="runs"><div class="rh"><h2>Tréninky týdne</h2><div style="display:flex;gap:8px;flex-wrap:wrap"><button class="add" id="addBtn" type="button">+ Přidat trénink</button></div></div>
   <div id="runList">${list.length ? [...list].reverse().map(r=>runRow(r)).join('') : '<div class="empty">V tomto týdnu zatím nejsou žádné tréninky. Přidej je z plánu Kiprun Pacer nebo ze Stravy.</div>'}</div>
   ${othersHtml(ymd(week), ymd(addD(week,6)))}</div>
   <h2 class="sh">Vyhodnocení týdne</h2>
   <div class="grid">
    <div class="card"><h3>Objem</h3><div class="num">${nf(s.done)} <small>/ ${nf(s.plan)} km</small></div><div class="bar"><i style="background:var(--track);width:${s.plan?Math.min(100,s.done/s.plan*100):0}%"></i></div><div class="mut">${s.plan?'Splněno '+Math.round(s.done/s.plan*100)+' % plánu':'Plán zatím prázdný'}</div></div>
    <div class="card"><h3>Čas v pohybu</h3><div class="num">${esc(fmin(s.min)).replace(/(h|min)/g,'<small>$1</small>')}</div><div class="mut">${s.nd} z ${s.n} tréninků odběhnuto</div></div>
    <div class="card c8020"><h3>Intenzita 80/20</h3><div class="num">${s.hp==null?'– <small>Z1–2 / Z3–5</small>':Math.round(100-s.hp)+' / '+Math.round(s.hp)+' <small>%</small>'}</div><div class="bar"><i style="background:var(--z2);width:${s.hp==null?0:100-s.hp}%"></i><i style="background:var(--z5);width:${s.hp==null?0:s.hp}%"></i><span class="mark" style="left:80%"></span></div><div class="mut">Čára = cíl 80 % v nízké intenzitě</div></div>
    <div class="card zones"><h3>Minuty v zónách</h3>${s.z.map((m,i)=>{ const p = s.zt ? m/s.zt*100 : 0; return '<div class="zrow"><b style="color:'+ZC[i]+'">Z'+(i+1)+'</b><div class="t"><i style="width:'+p+'%;background:'+ZC[i]+'"></i></div><span>'+fmin(m)+'</span><span>'+Math.round(p)+' %</span></div>'; }).join('')}${alerts(s, list, cur)}</div>
   </div>
  </section>
  <section class="trend"><div class="wrap"><h2>Vývoj po týdnech</h2>
   <div class="kf"><div class="card"><h3>Ø objem, poslední 4 týdny</h3><div class="num">${nf(done4/4)} <small>km/týden</small></div></div><div class="card"><h3>Z3–5, poslední 4 týdny</h3><div class="num">${zt4?Math.round(hi4/zt4*100):'–'} <small>%</small></div></div><div class="card"><h3>Celkem naběháno</h3><div class="num">${nf(totalKm(),0)} <small>km</small></div></div></div>
   <div class="chartbox"><div class="chart" id="chart" style="${cols}">${st.map(x=>'<div class="col'+(ymd(x.w)===ymd(week)?' sel':'')+'" data-w="'+ymd(x.w)+'" title="'+nf(x.s.done)+' / '+nf(x.s.plan)+' km"><i class="g" style="height:'+(x.s.plan/mx*100)+'%"></i><i class="d" style="height:'+(x.s.done/mx*100)+'%"></i></div>').join('')}</div>
   <div class="lab" style="${cols}">${st.map(x=>'<span>'+x.w.getDate()+'.'+(x.w.getMonth()+1)+'.<br><b style="color:var(--ink)">'+Math.round(x.s.done)+'</b></span>').join('')}</div>
   <div class="lab hp" style="${cols}">${st.map(x=>{ const h = x.s.hp; const c = h==null?'var(--mut)':h>25?'var(--bad)':h>20?'var(--warn)':'var(--ok)'; return '<b style="color:'+c+'">'+(h==null?'–':Math.round(h)+'%')+'</b>'; }).join('')}</div>
   <div class="leg"><span><i class="sw" style="background:var(--line)"></i>plán km</span><span><i class="sw" style="background:var(--track)"></i>odběhnuto km</span><span>Spodní řádek: podíl Z3–5 (cíl ≤ 20 %)</span><span>Klepnutím na týden ho otevřeš.</span></div></div>
  </div></section>`;
  $('#prev').onclick = ()=>{ week = addD(week,-7); render(v); };
  $('#next').onclick = ()=>{ week = addD(week,7); render(v); };
  $('#today').onclick = ()=>{ week = mon(new Date()); render(v); };
  $('#addBtn').onclick = ()=>openEd(null);
  $('#raceBtn').onclick = openRace;
  $('#chart').onclick = e=>{ const c = e.target.closest('.col'); if(c){ week = pd(c.dataset.w); render(v); scrollTo({top:0,behavior:'smooth'}); } };
}
document.addEventListener('click', e=>{ const b = e.target.closest('[data-run]'); if(!b) return; const id = b.dataset.run, r = OS.runs.get(id) || OS.others.get(id); if(r && (r.sv || r.sport)) OS.go('treninky', 't-'+id); else openEd(r); });

/* --- editor --- */
const F = {date:$('#fDate'),plan:$('#fPlan'),pkm:$('#fPKm'),pmin:$('#fPMin'),km:$('#fKm'),min:$('#fMin'),hr:$('#fHr'),feel:$('#fFeel'),pain:$('#fPain')};
const Z = [0,1,2,3,4].map(i=>$('#z'+i));
function openEd(r, date){
  OS.closeOv(); editing = r ? r.id : null;
  $('#edTitle').textContent = r ? 'Trénink' : 'Nový trénink';
  if(!r){
    let d = date;
    if(!d){ const t = todayS(), a = ymd(week), b = ymd(addD(week,6)); const used = new Set(runsIn(week).map(x=>x.date)); d = (t>=a && t<=b) ? t : a; for(let i=0;i<7 && used.has(d);i++){ const n = addD(pd(d),1); if(ymd(n)>b) break; d = ymd(n); } }
    r = {date:d,type:'easy'};
  }
  F.date.value = r.date; document.querySelector('input[name=type][value='+(TYPES[r.type]?r.type:'easy')+']').checked = true;
  F.plan.value = r.plannedText||''; F.pkm.value = r.plannedKm ?? ''; F.pmin.value = r.plannedMin!=null ? fdur(r.plannedMin) : '';
  F.km.value = r.actualKm ?? ''; F.min.value = r.actualMin!=null ? fdur(r.actualMin) : ''; F.hr.value = r.avgHr ?? '';
  Z.forEach((z,i)=>z.value = (r.z&&r.z[i]!=null) ? fdur(r.z[i]) : '');
  F.feel.value = r.feel||''; F.pain.value = r.pain||'';
  const recent = !editing || !isDone(r) || r.date >= ymd(addD(new Date(),-3));
  const lapMode = !!(r.sv && r.sv.laps && r.sv.laps.length);
  $('#fShoes').hidden = lapMode; $('#shHint').innerHTML = lapMode ? 'Boty se u tohoto tréninku přiřazují k úsekům v <button type="button" class="lnk" data-go="treninky" data-sub="t-'+esc(editing)+'">detailu tréninku</button>.' : '';
  rowsSh = lapMode ? [] : r.shoes && r.shoes.length ? r.shoes.map(x=>({s:x.s, min:x.min!=null && r.shoes.length>1 ? fdur(x.min) : (x.min!=null && x.min!==r.actualMin ? fdur(x.min) : '')})) : [{s: recent ? suggestShoe(r.type||'easy') : '', min:''}];
  if(!lapMode) shRows();
  $('#delBtn').style.display = editing ? '' : 'none'; $('#delBtn').textContent = 'Smazat'; $('#delBtn').dataset.c = '';
  $('#edErr').textContent = ''; $('#saveBtn').disabled = false; $('#saveBtn').textContent = 'Uložit';
  hints(); OS.openOv('#ov');
}
function shRows(){
  const all = shoesAll(), multi = rowsSh.length>1;
  const opts = cur => '<option value="">— bez bot —</option>'+all.filter(x=>!x.retired || x.id===cur).map(x=>'<option value="'+esc(x.id)+'"'+(x.id===cur?' selected':'')+'>'+esc(x.name)+(x.retired?' (vyřazené)':'')+'</option>').join('')+'<option value="__new">+ Nové boty…</option>';
  $('#fShoes').innerHTML = rowsSh.map((x,i)=>'<div class="shrow"><select data-shs="'+i+'" aria-label="Boty">'+opts(x.s)+'</select><input data-shm="'+i+'" inputmode="decimal" value="'+esc(x.min)+'" placeholder="'+(multi?'min':'celý čas')+'" aria-label="Minuty v těchto botách">'+(multi?'<button type="button" data-shx="'+i+'" aria-label="Odebrat">✕</button>':'<span></span>')+'</div>').join('')
    +'<div class="shnew" id="shNew" hidden><input id="shNewName" placeholder="Název, např. Asics Novablast 4" aria-label="Název nových bot"><button type="button" id="shNewGo">Přidat</button></div>'
    +'<button type="button" class="lnk" id="shAdd">+ Běžel jsem ve více botách</button>';
  shHint();
}
function shHint(){ if($('#fShoes').hidden) return;
  const m = dur(F.min.value), mins = rowsSh.map(x=>dur(x.min)), filled = mins.filter(x=>x!=null), sum = filled.reduce((a,b)=>a+b,0);
  let h = rowsSh.length>1 ? 'U každých bot napiš minuty. Jedno políčko můžeš nechat prázdné, dopočítá se ze zbytku času.' : 'Minuty nech prázdné, pokud jsi v botách běžel celý trénink.';
  if(rowsSh.length>1 && m && sum > m + 1) h = 'Součet minut v botách ('+fdur(sum)+') je víc než čas tréninku.';
  $('#shHint').textContent = h;
}
$('#fShoes').addEventListener('change', e=>{
  const s = e.target.closest('[data-shs]'); if(!s) return; const i = +s.dataset.shs;
  if(s.value==='__new'){ s.value = rowsSh[i].s; $('#shNew').hidden = false; $('#shNew').dataset.i = i; $('#shNewName').focus(); return; }
  rowsSh[i].s = s.value;
});
$('#fShoes').addEventListener('input', e=>{ const m = e.target.closest('[data-shm]'); if(m){ rowsSh[+m.dataset.shm].min = m.value; shHint(); } });
$('#fShoes').addEventListener('click', e=>{
  const x = e.target.closest('[data-shx]'); if(x){ rowsSh.splice(+x.dataset.shx, 1); shRows(); return; }
  if(e.target.closest('#shAdd')){ rowsSh.push({s:'', min:''}); shRows(); return; }
  if(e.target.closest('#shNewGo')) addShoeInline();
});
$('#fShoes').addEventListener('keydown', e=>{ if(e.key==='Enter' && e.target.id==='shNewName'){ e.preventDefault(); addShoeInline(); } });
function newShoe(name, extra){ const id = 's'+Date.now().toString(36)+Math.random().toString(36).slice(2,5); OS.SH.shoes[id] = {name, startKm:0, limitKm:700, retired:false, c:Object.keys(OS.SH.shoes).length % SHC.length, created:Date.now(), updated:Date.now(), ...(extra||{})}; OS.saveShoes(); return id; }
function addShoeInline(){
  const n = $('#shNewName').value.trim(); if(!n){ $('#shNewName').focus(); return; }
  const id = newShoe(n), i = +($('#shNew').dataset.i||0); if(rowsSh[i]) rowsSh[i].s = id; shRows(); OS.toast('Boty „'+n+'“ přidány. Životnost a už naběhané km nastavíš v Tréninky → Boty.');
}
function shoesDoc(actualMin){
  const rows = rowsSh.map(x=>({s:x.s, min:dur(x.min)})).filter(x=>x.s && x.s!=='__new');
  const m = {}; for(const x of rows){ if(m[x.s]) m[x.s].min = (m[x.s].min==null && x.min==null) ? null : (m[x.s].min||0) + (x.min||0); else m[x.s] = {...x}; }
  const out = Object.values(m); if(!out.length) return {shoes:null};
  if(out.length===1){ return {shoes:[{s:out[0].s, min: out[0].min!=null ? out[0].min : actualMin}]}; }
  const empty = out.filter(x=>x.min==null);
  if(empty.length>1) return {err:'U více bot vyplň minuty, prázdné může zůstat jen jedno políčko.'};
  if(empty.length===1){ const rest = (actualMin||0) - out.reduce((a,x)=>a+(x.min||0),0); if(!actualMin || rest<=0) return {err:'Doplň minuty u všech bot nebo celkový čas tréninku.'}; empty[0].min = rest; }
  return {shoes:out};
}
function hints(){
  const km = num(F.km.value), m = dur(F.min.value), zs = Z.map(z=>dur(z.value)||0), t = zs.reduce((a,b)=>a+b,0);
  $('#pace').textContent = pace(m,km) ? 'Tempo: '+pace(m,km) : ' ';
  let h = 'Minuty v zónách, klidně i jako 12:30.';
  if(t){ h = 'Součet zón: '+fdur(t)+(m?' z '+fdur(m):'')+' · Z1–2: '+Math.round((zs[0]+zs[1])/t*100)+' %'; if(m && Math.abs(t-m)>Math.max(2,m*0.05)) h += ' · součet nesedí s časem'; }
  $('#zsum').textContent = h;
}
$('#ed').addEventListener('input', e=>{ hints(); if(e.target===F.min) shHint(); });
$$('input[name=type]').forEach(i=>i.addEventListener('change', ()=>{ if(!editing && rowsSh.length===1 && !rowsSh[0].min){ const s = suggestShoe(i.value); if(s){ rowsSh[0].s = s; shRows(); } } }));
$('#ed').addEventListener('submit', e=>{
  e.preventDefault();
  if(!F.date.value){ $('#edErr').textContent = 'Vyplň datum.'; return; }
  const old = editing ? OS.runs.get(editing) : null;
  const id = editing || ('r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  const zs = Z.map(z=>dur(z.value)), sd = (OS.runs.get(editing)||{}).sv ? {shoes:null} : shoesDoc(dur(F.min.value));
  if(sd.err){ $('#edErr').textContent = sd.err; return; }
  const doc = {date:F.date.value, type:document.querySelector('input[name=type]:checked').value, plannedText:F.plan.value.trim(), plannedKm:num(F.pkm.value), plannedMin:dur(F.pmin.value),
    actualKm:num(F.km.value), actualMin:dur(F.min.value), avgHr:num(F.hr.value), z:zs.some(x=>x!=null)?zs:null, feel:F.feel.value.trim(), pain:F.pain.value.trim(),
    created:old?.created||Date.now(), updated:Date.now()};
  if(old && old.sv){ doc.sv = old.sv; doc.sg = old.sg; doc.strava = old.strava; applyGroups(doc); }
  else if(sd.shoes) doc.shoes = sd.shoes;
  OS.D.runs[id] = doc; week = mon(pd(doc.date)); OS.saveRuns(); OS.closeOv(); OS.render();
});
$('#delBtn').addEventListener('click', e=>{
  const b = e.currentTarget;
  if(!b.dataset.c){ b.dataset.c = '1'; b.textContent = 'Opravdu smazat?'; return; }
  OS.D.runs[editing] = {deleted:true, updated:Date.now()}; OS.saveRuns(); OS.closeOv(); OS.render();
});

/* --- editor bot --- */
function openShoe(id){
  editShoe = id; const x = id ? OS.SH.shoes[id] : {name:'', startKm:0, limitKm:700, retired:false};
  $('#bTitle').textContent = id ? 'Boty' : 'Nové boty';
  $('#bName').value = x.name||''; $('#bStart').value = x.startKm ? nf(x.startKm) : ''; $('#bLimit').value = x.limitKm||700; $('#bRet').checked = !!x.retired; $('#bErr').textContent = '';
  $('#bPrice').value = x.price ? nf(x.price,0) : ''; costHint();
  const g = (OS.strava && OS.strava.gear) || []; $('#bGearL').hidden = !g.length;
  $('#bGear').innerHTML = '<option value="">— nepropojeno —</option>'+g.map(s=>'<option value="'+esc(s.id)+'"'+(s.id===x.stravaGear?' selected':'')+'>'+esc(s.name)+' ('+nf(s.km,0)+' km ve Stravě)</option>').join('');
  const n = id ? [...OS.runs.values()].filter(r=>(r.shoes||[]).some(s=>s.s===id)).length : 0;
  $('#bDel').style.display = id ? '' : 'none'; $('#bDel').disabled = n>0; $('#bDel').title = n ? 'Boty jsou zapsané u '+n+' tréninků. Místo smazání je vyřaď.' : '';
  $('#bInfo').textContent = n ? 'Zapsané u '+n+' tréninků. Smazat jdou jen boty bez tréninků, ostatní stačí vyřadit.' : '';
  OS.openOv('#ovB'); setTimeout(()=>$('#bName').focus(), 40);
}
$('#bf').addEventListener('submit', e=>{
  e.preventDefault(); const n = $('#bName').value.trim(); if(!n){ $('#bErr').textContent = 'Napiš název bot.'; return; }
  const d = {name:n, startKm:num($('#bStart').value)||0, limitKm:num($('#bLimit').value)||700, retired:$('#bRet').checked, price:num(String($('#bPrice').value).replace(/\s/g,''))||null, stravaGear:$('#bGear').value||null};
  if(editShoe) OS.SH.shoes[editShoe] = {...OS.SH.shoes[editShoe], ...d, updated:Date.now()}; else newShoe(n, d);
  OS.saveShoes(); OS.closeOv(); OS.render(); OS.toast('Boty uloženy.');
});
$('#bDel').addEventListener('click', ()=>{ const id = editShoe, before = OS.clone(OS.SH.shoes[id]); OS.SH.shoes[id] = {deleted:true, updated:Date.now()}; OS.saveShoes(); OS.closeOv(); OS.render(); OS.toast('Boty smazány', ()=>{ OS.SH.shoes[id] = {...before, updated:Date.now()}; OS.saveShoes(); OS.render(); }); });

function costHint(){ const p = num(String($('#bPrice').value).replace(/\s/g,'')), l = num($('#bLimit').value)||700; $('#bCost').textContent = p ? 'Jeden kilometr tě v nich vyjde na '+kc(p/l)+'.' : 'Zadej cenu a aplikace spočítá, kolik tě stojí jeden kilometr.'; }
['#bPrice','#bLimit'].forEach(q=>$(q).addEventListener('input', costHint));
function importGear(){ // boty ze Stravy, které ještě nejsou v aplikaci
  const g = (OS.strava && OS.strava.gear) || [], have = new Set(shoesAll().map(x=>x.stravaGear).filter(Boolean)); let n = 0;
  for(const s of g){ if(have.has(s.id)) continue; newShoe(s.name, {startKm:s.km, retired:s.retired, stravaGear:s.id, since:todayS()}); n++; }
  OS.render(); OS.toast(n ? 'Přidáno '+n+' bot ze Stravy. Doplň u nich cenu a předpokládaný nájezd.' : 'Všechny boty ze Stravy už v aplikaci máš.');
}

/* --- závod --- */
function openRace(){ const s = OS.race; $('#rName').value = s.raceName||''; $('#rDate').value = s.raceDate||''; $('#rGoal').value = s.raceGoal||''; OS.openOv('#ovR'); }
$('#rf').addEventListener('submit', e=>{ e.preventDefault(); OS.D.settings = {raceName:$('#rName').value.trim(), raceDate:$('#rDate').value, raceGoal:$('#rGoal').value.trim(), updated:Date.now()}; OS.saveRuns(); OS.closeOv(); OS.render(); });

const api = {othersIn, othersHtml, tabs:tabsHtml, DN, render, openEd, stats, runsIn, isDone, runRow, raceInfo, fmin, shoeTotals, shoeName, shoeCol, shoesAll, suggestShoe, shoeForGear, applyGroups, wearOf, costKm, kc, TYPES, head:()=>head(raceInfo(), stats(runsIn(mon(new Date())))), openRace:()=>openRace()};
OS.mods.treninky = api;
return api;
})();
