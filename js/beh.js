/* Tréninky – převzatý Běžecký deník jako modul systému. */
OS.beh = (() => {
const {$, esc, nf, pad, ymd, pd, addD, mon, todayS} = OS;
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
let week = mon(new Date()), editing = null;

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
    +'<span class="pill" style="background:'+ty[1]+'">'+ty[0]+'</span>'+(r.strava?'<span class="stv">Strava</span> ':'')+(dn?'<span class="mut" style="font-size:14px;font-weight:600">Odběhnuto</span>':'<span class="mut" style="font-size:14px">Naplánováno</span>')
    +(r.plannedText?'<div class="pt">'+esc(r.plannedText)+'</div>':'')
    +'<div class="meta">'+(plan?'<span>'+plan+'</span>':'')+(act?'<span>'+act+'</span>':'')+'</div>'
    +(zt?'<div class="mz">'+(r.z||[]).map((v,i)=>'<i style="width:'+((v||0)/zt*100)+'%;background:'+ZC[i]+'"></i>').join('')+'</div>':'')
    +(r.pain?'<div class="pain">Bolest: '+esc(r.pain)+'</div>':'')
    +'</div></button>';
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

function render(v){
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
  const stv = OS.strava && OS.strava.connected();
  v.innerHTML = `<header class="band" style="--mc:var(--c-beh)"><div class="wrap"><div><p class="kick">Tréninky</p><h1>${ri?(ri.days>0?ri.days+' dní do závodu':ri.days===0?'Dnes je závod':'Po závodě'):'Tréninky'}</h1><p>${esc(ri?ri.text:'Nastav si cílový závod a uvidíš odpočet.')}</p><div class="sub"><button type="button" id="raceBtn">${ri?'Upravit závod':'Nastavit závod'}</button></div></div>
  <div class="stats"><div class="stat"><span>Tento týden</span><b>${nf(sNow.done)} <small>/ ${nf(sNow.plan)} km</small></b></div><div class="stat"><span>Celá příprava</span><b>${nf(totalKm())} <small>km</small></b></div><div class="stat"><span>Intenzita 80/20</span><b>${sNow.hp==null?'–':Math.round(100-sNow.hp)+' / '+Math.round(sNow.hp)}</b></div></div></div></header>
  <section class="wk wrap">
   <div class="nav"><h2>${(cur?'Tento týden · ':'')+wkLabel(week)}</h2><button id="prev" type="button" aria-label="Předchozí týden">‹</button><button id="today" type="button">Dnes</button><button id="next" type="button" aria-label="Další týden">›</button></div>
   <div class="runs"><div class="rh"><h2>Tréninky týdne</h2><div style="display:flex;gap:8px;flex-wrap:wrap">${stv?'<button type="button" id="stImp">Načíst ze Stravy</button>':''}<button class="add" id="addBtn" type="button">+ Přidat trénink</button></div></div>
   <div id="runList">${list.length ? list.map(r=>runRow(r)).join('') : '<div class="empty">V tomto týdnu zatím nejsou žádné tréninky. Přidej je z plánu Kiprun Pacer.</div>'}</div></div>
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
  const si = $('#stImp'); if(si) si.onclick = async ()=>{ si.disabled = true; si.textContent = 'Načítám…'; const n = await OS.strava.importRecent(); if(n==null){ si.disabled = false; si.textContent = 'Načíst ze Stravy'; } else { OS.toast(n ? 'Ze Stravy doplněno '+n+' tréninků.' : 'Ze Stravy nic nového.'); render(v); } };
  $('#chart').onclick = e=>{ const c = e.target.closest('.col'); if(c){ week = pd(c.dataset.w); render(v); scrollTo({top:0,behavior:'smooth'}); } };
}
document.addEventListener('click', e=>{ const b = e.target.closest('[data-run]'); if(b) openEd(OS.runs.get(b.dataset.run)); });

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
  $('#delBtn').style.display = editing ? '' : 'none'; $('#delBtn').textContent = 'Smazat'; $('#delBtn').dataset.c = '';
  $('#edErr').textContent = ''; $('#saveBtn').disabled = false; $('#saveBtn').textContent = 'Uložit';
  hints(); OS.openOv('#ov');
}
function hints(){
  const km = num(F.km.value), m = dur(F.min.value), zs = Z.map(z=>dur(z.value)||0), t = zs.reduce((a,b)=>a+b,0);
  $('#pace').textContent = pace(m,km) ? 'Tempo: '+pace(m,km) : ' ';
  let h = 'Minuty v zónách, klidně i jako 12:30.';
  if(t){ h = 'Součet zón: '+fdur(t)+(m?' z '+fdur(m):'')+' · Z1–2: '+Math.round((zs[0]+zs[1])/t*100)+' %'; if(m && Math.abs(t-m)>Math.max(2,m*0.05)) h += ' · součet nesedí s časem'; }
  $('#zsum').textContent = h;
}
$('#ed').addEventListener('input', hints);
$('#ed').addEventListener('submit', e=>{
  e.preventDefault();
  if(!F.date.value){ $('#edErr').textContent = 'Vyplň datum.'; return; }
  const old = editing ? OS.runs.get(editing) : null;
  const id = editing || ('r'+Date.now().toString(36)+Math.random().toString(36).slice(2,6));
  const zs = Z.map(z=>dur(z.value));
  const doc = {date:F.date.value, type:document.querySelector('input[name=type]:checked').value, plannedText:F.plan.value.trim(), plannedKm:num(F.pkm.value), plannedMin:dur(F.pmin.value),
    actualKm:num(F.km.value), actualMin:dur(F.min.value), avgHr:num(F.hr.value), z:zs.some(x=>x!=null)?zs:null, feel:F.feel.value.trim(), pain:F.pain.value.trim(),
    created:old?.created||Date.now(), updated:Date.now()};
  if(old && old.strava) doc.strava = old.strava;
  OS.D.runs[id] = doc; week = mon(pd(doc.date)); OS.saveRuns(); OS.closeOv(); OS.render();
});
$('#delBtn').addEventListener('click', e=>{
  const b = e.currentTarget;
  if(!b.dataset.c){ b.dataset.c = '1'; b.textContent = 'Opravdu smazat?'; return; }
  OS.D.runs[editing] = {deleted:true, updated:Date.now()}; OS.saveRuns(); OS.closeOv(); OS.render();
});

/* --- závod --- */
function openRace(){ const s = OS.race; $('#rName').value = s.raceName||''; $('#rDate').value = s.raceDate||''; $('#rGoal').value = s.raceGoal||''; OS.openOv('#ovR'); }
$('#rf').addEventListener('submit', e=>{ e.preventDefault(); OS.D.settings = {raceName:$('#rName').value.trim(), raceDate:$('#rDate').value, raceGoal:$('#rGoal').value.trim(), updated:Date.now()}; OS.saveRuns(); OS.closeOv(); OS.render(); });

const api = {render, openEd, stats, runsIn, isDone, runRow, raceInfo, fmin};
OS.mods.treninky = api;
return api;
})();
