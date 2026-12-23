/* Strava – připojení přes vlastní malý server (strava/worker.js na Cloudflare), výběr aktivit a import do deníku.
   Tokeny Stravy jsou jen v tomto prohlížeči (localStorage os_strava), tajný klíč aplikace jen na serveru.
   Běhy se ukládají i s úseky (laps) a kilometrovými splity, ostatní sporty jako souhrn mimo běžecké statistiky. */
OS.strava = (() => {
const {$, esc, nf, ymd, pd, todayS, ls} = OS;
const K = {url:'os_strava_url', tok:'os_strava', hrz:'os_strava_hrz', gear:'os_strava_gear'};
const get = () => { try { return JSON.parse(ls.get(K.tok)||'null'); } catch(e){ return null; } };
const url = () => (ls.get(K.url)||'').replace(/\/+$/,'');
const connected = () => !!(url() && get() && get().r);
const appUrl = () => location.origin + location.pathname;
const b64d = s => { s = s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s += '='; return new TextDecoder().decode(Uint8Array.from(atob(s), c=>c.charCodeAt(0))); };
const isRun = t => /Run$/.test(t||'');
const SPORT = {Swim:'Plavání', Ride:'Kolo', VirtualRide:'Kolo na trenažéru', GravelRide:'Gravel', MountainBikeRide:'Horské kolo', EBikeRide:'Elektrokolo', Tennis:'Tenis', Squash:'Squash', Badminton:'Badminton', WeightTraining:'Posilovna', Workout:'Trénink', Walk:'Chůze', Hike:'Turistika', Yoga:'Jóga', Pilates:'Pilates', Elliptical:'Eliptical', Rowing:'Veslování', VirtualRow:'Veslovací trenažér', NordicSki:'Běžky', AlpineSki:'Sjezdovky', Snowboard:'Snowboard', IceSkate:'Brusle', InlineSkate:'Inline', Crossfit:'Crossfit', HighIntensityIntervalTraining:'HIIT', StairStepper:'Schody', RockClimbing:'Lezení', Soccer:'Fotbal', Run:'Běh', TrailRun:'Trailový běh', VirtualRun:'Běh na pásu'};
const sportName = t => SPORT[t] || t || 'Aktivita';
let hrz = (()=>{ try { return JSON.parse(ls.get(K.hrz)||'null'); } catch(e){ return null; } })();
let gear = (()=>{ try { return JSON.parse(ls.get(K.gear)||'[]'); } catch(e){ return []; } })();

// návrat ze Stravy: #strava=<data> nebo #strava-chyba
function fromHash(){
  const h = location.hash;
  if(h.startsWith('#strava=')){
    try { const t = JSON.parse(b64d(h.slice(8))); if(t.a && t.r){ ls.set(K.tok, JSON.stringify(t)); setTimeout(()=>OS.toast('Strava připojena'+(t.n?' – ahoj, '+t.n:'')+'. Aktivity najdeš v Tréninky → Strava.'), 300); } }
    catch(e){ setTimeout(()=>OS.toast('Připojení Stravy se nepovedlo.'), 300); }
    history.replaceState(null, '', location.pathname + '#treninky-strava');
  } else if(h==='#strava-chyba' || h==='#strava-prava'){
    setTimeout(()=>OS.toast(h==='#strava-prava' ? 'Strava nepovolila čtení aktivit. Připoj se znovu a nech zaškrtnutá všechna oprávnění.' : 'Strava připojení odmítla. Zkontroluj na serveru Client ID a Client Secret.'), 300);
    history.replaceState(null, '', location.pathname + '#treninky-strava');
  }
}
fromHash(); addEventListener('hashchange', fromHash);

function info(){
  $('#stUrl').value = url(); const t = get();
  $('#stInfo').textContent = connected() ? 'Připojeno'+(t.n?' jako '+t.n:'')+'. Aktivity si vybíráš v Tréninky → Strava.' : 'Potřebuješ vlastní Strava server, návod je v README na GitHubu. Pak sem vlož jeho adresu a připoj se.';
  $('#stOff').style.display = connected() ? '' : 'none';
  $('#stConn').textContent = connected() ? 'Připojit znovu' : 'Připojit Stravu';
}
OS.onSettingsHook(info);
$('#stConn').addEventListener('click', ()=>{
  const u = $('#stUrl').value.trim().replace(/\/+$/,'');
  if(!/^https:\/\/[^\s/]+/.test(u)){ $('#stInfo').textContent = 'Zadej adresu serveru začínající https://'; return; }
  ls.set(K.url, u); location.href = u + '/auth?return=' + encodeURIComponent(appUrl());
});
$('#stOff').addEventListener('click', ()=>{ ls.del(K.tok); info(); OS.toast('Strava odpojena.'); OS.render(); });

async function token(){
  let t = get(); if(!t) throw new Error('nepřipojeno');
  if(!t.e || t.e*1000 < Date.now() + 120000){
    const r = await fetch(url()+'/refresh', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({refresh_token:t.r})});
    if(!r.ok) throw new Error('obnovení přístupu selhalo, připoj Stravu znovu');
    const n = await r.json(); t = {...t, a:n.a, r:n.r||t.r, e:n.e}; ls.set(K.tok, JSON.stringify(t));
  }
  return t.a;
}
async function api(path){
  const a = await token(), r = await fetch(url()+'/api/'+path, {headers:{Authorization:'Bearer '+a}});
  if(r.status===429) throw new Error('Strava hlásí moc dotazů, zkus to za 15 minut');
  if(r.status===403){ const b = await r.json().catch(()=>({})); if(b && b.error==='not allowed') throw new Error('stary-server'); }
  if(!r.ok) throw new Error('Strava '+r.status);
  return r.json();
}
async function loadMeta(){ // zóny tepu a boty ze Stravy, jednou za čas
  try { const z = await api('athlete/zones'); const h = z && z.heart_rate && z.heart_rate.zones; if(h && h.length){ hrz = h.map(x=>[x.min, x.max]); ls.set(K.hrz, JSON.stringify(hrz)); } } catch(e){}
  try { const a = await api('athlete'); if(a && a.shoes){ gear = a.shoes.map(s=>({id:s.id, name:s.name, km:Math.round((s.distance||0)/100)/10, retired:!!s.retired})); ls.set(K.gear, JSON.stringify(gear)); } } catch(e){}
}

/* ---------- seznam aktivit ---------- */
let acts = [], page = 0, more = true, loading = false, err = '', sel = new Set(), metaDone = false;
const imported = () => { const m = new Map(); for(const [id,r] of Object.entries(OS.D.runs)) if(r && !r.deleted && r.strava) m.set(String(r.strava), id); return m; };
/* Obnovení: nejnovějších 30 aktivit při otevření a návratu do aplikace (nejvýš jednou za 15 minut) nebo tlačítkem Obnovit. */
const EVERY = 15*60*1000, SEEN = 'os_strava_seen', aid = a => String(a.id), day = a => a.start_date_local.slice(0,10);
let lastOk = 0, saving = false; const fresh = new Set();
let seen = (()=>{ try { const x = JSON.parse(ls.get(SEEN)||'null'); return Array.isArray(x) ? new Set(x) : null; } catch(e){ return null; } })();
const daysAgo = n => ymd(new Date(Date.now()-n*864e5));
function saveSeen(){ ls.set(SEEN, JSON.stringify([...seen].slice(-300))); }
function add(l){ // přidá nové aktivity do seznamu, nové běhy rovnou zaškrtne
  const im = imported();
  for(const a of l){ const k = acts.findIndex(x=>x.id===a.id); if(k>=0){ acts[k] = a; continue; } acts.push(a); if(isRun(a.sport_type||a.type) && !im.has(aid(a)) && day(a) >= daysAgo(14)) sel.add(a.id); }
  acts.sort((a,b)=>b.start_date_local.localeCompare(a.start_date_local));
}
const onList = () => OS.cur==='treninky' && !!$('#stRef');
async function check(force){
  if(!connected() || loading || saving) return;
  if(!force && (document.visibilityState!=='visible' || document.body.classList.contains('locked') || Date.now()-lastOk < EVERY)) return;
  loading = true; err = ''; if(onList()) OS.refresh();
  try{
    if(!metaDone){ metaDone = true; loadMeta(); }
    const l = await api('athlete/activities?per_page=30&page=1');
    if(!page){ page = 1; more = l.length>=30; }
    if(l.length){ const ids = new Set(l.map(aid)), old = l[l.length-1].start_date_local; acts = acts.filter(a=>ids.has(aid(a)) || a.start_date_local < old); } // smazané ve Stravě
    add(l);
    if(!seen){ seen = new Set(l.filter(a=>day(a) < daysAgo(1)).map(aid)); saveSeen(); } // poprvé hlásit jen včerejšek a dnešek
    lastOk = Date.now();
  }catch(e){ err = e.message==='Failed to fetch' || e.name==='TypeError' ? 'Strava server neodpovídá, zkontroluj připojení k internetu.' : e.message||'Načtení se nepovedlo.'; }
  loading = false; if(OS.cur==='dnes' || onList()) OS.refresh();
}
async function loadMore(){
  if(loading || saving || !more) return; loading = true; err = ''; OS.render();
  try{ const l = await api('athlete/activities?per_page=30&page='+(page+1)); page++; if(l.length<30) more = false; add(l); if(seen){ l.forEach(a=>seen.add(aid(a))); saveSeen(); } }
  catch(e){ err = e.message||'Načtení se nepovedlo.'; }
  loading = false; OS.render();
}
const news = () => { if(!seen || !connected()) return []; const im = imported(); return acts.filter(a=>!seen.has(aid(a)) && !im.has(aid(a)) && day(a) >= daysAgo(14)); };
function markSeen(){ if(!seen) return; let n = 0; for(const a of acts) if(!seen.has(aid(a))){ seen.add(aid(a)); fresh.add(aid(a)); n++; } if(n) saveSeen(); }
function banner(){ // upozornění na obrazovce Dnes
  const l = news(), n = l.length; if(!n) return '';
  const what = l.slice(0,3).map(a=>{ const t = a.sport_type||a.type, d = a.distance||0; return sportName(t)+(d ? ' '+(t==='Swim' ? nf(d,0)+' m' : nf(d/1000,1)+' km') : ''); }).join(', ')+(n>3 ? ' a další' : '');
  return '<div class="wrap"><div class="stnew"><div><b>'+n+' '+(n===1?'nová aktivita':n<5?'nové aktivity':'nových aktivit')+' ze Stravy</b><span>'+esc(what)+'</span></div><button type="button" class="pri" data-go="treninky" data-sub="strava">Vybrat do deníku</button><button type="button" class="lnk" data-sthide>Skrýt</button></div></div>';
}
document.addEventListener('visibilitychange', ()=>check()); addEventListener('focus', ()=>check());
OS.onVaultHook(()=>setTimeout(check, 400)); setTimeout(check, 1500); setInterval(()=>check(), 5*60*1000);
const fdur = s => { s = Math.round(s||0); const h = Math.floor(s/3600), m = Math.floor(s%3600/60), x = s%60; return h ? h+':'+String(m).padStart(2,'0')+':'+String(x).padStart(2,'0') : m+':'+String(x).padStart(2,'0'); };
const paceS = (sp) => sp>0 ? fdur(1000/sp)+'/km' : '';
function actLine(a){
  const t = a.sport_type||a.type, d = a.distance||0;
  return [d ? (t==='Swim' ? nf(d,0)+' m' : nf(d/1000,2)+' km') : '', a.moving_time ? fdur(a.moving_time) : '', isRun(t) && a.average_speed ? paceS(a.average_speed) : '', a.average_heartrate ? Math.round(a.average_heartrate)+' tep' : ''].filter(Boolean).join(' · ');
}
function renderImport(){
  if(!connected()) return `<div class="card stc"><h3>Strava</h3><p>Propoj Stravu a odběhnuté tréninky si sem přeneseš i s úseky, splity, tepem a zónami. Vybíráš sám, co se do deníku uloží.</p><p class="mut">Je potřeba jednou nastavit malý server zdarma na Cloudflare, návod je v README repozitáře. Pak v Nastavení vložíš jeho adresu.</p><button type="button" class="pri" data-settings>Otevřít Nastavení</button></div>`;
  if(!lastOk && !loading && !err) setTimeout(()=>check(true), 0);
  markSeen();
  const im = imported(); let last = '', rows = '';
  for(const a of acts){
    const d = a.start_date_local.slice(0,10), t = a.sport_type||a.type, done = im.get(String(a.id));
    if(d!==last){ const dt = pd(d); rows += '<div class="stday">'+OS.DNY[dt.getDay()]+' '+dt.getDate()+'. '+(dt.getMonth()+1)+'.</div>'; last = d; }
    rows += '<label class="stact'+(done?' done':'')+(isRun(t)?' run':'')+'">'+(done?'<span class="stok">✓</span>':'<input type="checkbox" data-sa="'+a.id+'"'+(sel.has(a.id)?' checked':'')+'>')
      +'<span class="stb"><b>'+esc(a.name)+(fresh.has(aid(a)) && !done ? ' <em>nové</em>' : '')+'</b><span class="mut">'+esc(sportName(t))+(actLine(a)?' · '+esc(actLine(a)):'')+'</span></span>'
      +(done ? '<button type="button" class="lnk" data-open="'+esc(done)+'">v deníku</button>' : '')+'</label>';
  }
  const n = [...sel].filter(id=>!im.has(String(id))).length;
  return `<div class="stbar"><p class="mut">Zaškrtni, co chceš uložit do deníku. Běhy se uloží i s úseky a splity, ostatní sporty jako souhrn a do běžeckých km se nepočítají.</p><span class="sttime">${lastOk ? 'Obnoveno v '+new Date(lastOk).toLocaleTimeString('cs-CZ',{hour:'numeric',minute:'2-digit'}) : ''}</span><button type="button" id="stRef"${loading?' disabled':''}>${loading?'Načítám…':'Obnovit'}</button><button type="button" class="pri" id="stSave"${n?'':' disabled'}>Uložit vybrané${n?' ('+n+')':''}</button></div>
   ${err?'<div class="alert bad"><strong>'+esc(err)+'</strong>Zkontroluj připojení, případně Stravu připoj znovu v Nastavení.</div>':''}
   <div class="stlist">${rows || (loading ? '<p class="mut">Načítám aktivity ze Stravy…</p>' : '<p class="mut">Žádné aktivity.</p>')}</div>
   ${more && acts.length ? '<button type="button" id="stMore"'+(loading?' disabled':'')+'>'+(loading?'Načítám…':'Načíst starší')+'</button>' : ''}`;
}
document.addEventListener('change', e=>{ const c = e.target.closest('[data-sa]'); if(!c) return; const id = +c.dataset.sa; c.checked ? sel.add(id) : sel.delete(id); const b = $('#stSave'), n = [...sel].filter(x=>!imported().has(String(x))).length; if(b){ b.disabled = !n; b.textContent = 'Uložit vybrané'+(n?' ('+n+')':''); } });
document.addEventListener('click', async e=>{
  if(e.target.closest('#stMore')){ loadMore(); return; }
  if(e.target.closest('#stRef')){ check(true); return; }
  if(e.target.closest('[data-sthide]')){ markSeen(); fresh.clear(); OS.render(); return; }
  const o = e.target.closest('[data-open]'); if(o){ e.preventDefault(); OS.go('treninky', 't-'+o.dataset.open); return; }
  if(e.target.closest('#stSave')){
    const b = $('#stSave'), im = imported(), list = acts.filter(a=>sel.has(a.id) && !im.has(String(a.id)));
    b.disabled = true; saving = true; let n = 0, fail = 0, lastRun = null;
    for(const a of list){ b.textContent = 'Ukládám '+(n+fail+1)+' z '+list.length+'…'; try { const id = await importAct(a); n++; if(isRun(a.sport_type||a.type)) lastRun = id; sel.delete(a.id); } catch(x){ fail++; err = x.message; } }
    saving = false; OS.saveRuns(); OS.render();
    if(n===1 && lastRun){ OS.go('treninky', 't-'+lastRun); OS.toast('Uloženo. Zkontroluj boty u úseků.'); }
    else OS.toast(n ? 'Uloženo '+n+' '+(n<5?'aktivity':'aktivit')+(lastRun?'. Boty u úseků upravíš v detailu tréninku.':'.')+(fail?' '+fail+' se nepovedlo.':'') : 'Nic se neuložilo: '+err);
  }
});

/* ---------- průběh tempa a tepu ----------
   Stahuje se až při otevření tréninku. Do deníku ani do gistu se neukládá, jen v prohlížeči nejvýš 7 dní. */
const STR = 'os_strava_str', WEEK = 7*864e5;
const strAll = () => { try { return JSON.parse(ls.get(STR)||'{}') || {}; } catch(e){ return {}; } };
const strMem = new Map();
function streamsNow(id){ return strMem.get(String(id)); }
async function streams(id){
  id = String(id); if(strMem.has(id)) return strMem.get(id);
  const all = strAll(); for(const k in all) if(Date.now()-all[k].at > WEEK) delete all[k];
  if(all[id]){ strMem.set(id, all[id].s); return all[id].s; }
  if(!connected()) throw new Error('nepripojeno');
  const raw = await api('activities/'+id+'/streams?keys=time,distance,heartrate,altitude&key_by_type=true');
  const g = k => { const x = Array.isArray(raw) ? raw.find(y=>y.type===k) : raw[k]; return x && x.data; };
  const s = pack(g('time'), g('distance'), g('heartrate'), g('altitude')); strMem.set(id, s);
  all[id] = {at:Date.now(), s}; const ks = Object.keys(all).sort((a,b)=>all[b].at-all[a].at); ks.slice(12).forEach(k=>delete all[k]);
  ls.set(STR, JSON.stringify(all)); return s;
}
function pack(t, d, h, al){ // nejvýš asi 700 bodů; tempo z ujeté vzdálenosti v okně ±8 s
  if(!t || !d || t.length<20) return null;
  const n = t.length, tot = t[n-1], step = Math.max(2, Math.ceil(tot/700)), out = {t:[], d:[], p:[], h:h?[]:null, a:al?[]:null};
  const at = (arr, x, from) => { let i = from; while(i<n-1 && t[i+1]<=x) i++; if(i>=n-1) return [arr[n-1], n-1]; const w = (x-t[i])/((t[i+1]-t[i])||1); return [arr[i]+(arr[i+1]-arr[i])*Math.max(0,w), i]; };
  let i = 0, i0 = 0, i1 = 0;
  for(let x=0; x<=tot; x+=step){
    const m = at(d, x, i); i = m[1]; const a = Math.max(0, x-8), b = Math.min(tot, x+8), A = at(d, a, i0), Z = at(d, b, i1); i0 = A[1]; i1 = Z[1];
    const v = (Z[0]-A[0])/((b-a)||1);
    out.t.push(x); out.d.push(Math.round(m[0])); out.p.push(v>0.7 ? Math.round(1000/v) : null); // pomaleji než 24 min/km = stojíš
    if(h) out.h.push(h[i] ? Math.round(h[i]) : null); if(al) out.a.push(Math.round(al[i]));
  }
  return out;
}

/* ---------- převod aktivity do deníku ---------- */
function zonesFrom(zs){
  const hr = (zs||[]).find(z=>z.type==='heartrate'); if(!hr || !hr.distribution_buckets) return null;
  const z = [0,0,0,0,0]; hr.distribution_buckets.slice(0,5).forEach((b,i)=>z[i] = Math.round((b.time||0)/6)/10);
  return z.some(Boolean) ? z : null;
}
function guessType(det){
  if(det.workout_type===2 || det.distance>=16000) return 'long';
  const L = (det.laps||[]).filter(l=>l.distance>50); if(L.length<4) return det.workout_type===3 ? 'tempo' : 'easy';
  const sp = L.map(l=>l.average_speed||0).sort((a,b)=>a-b), med = sp[Math.floor(sp.length/2)];
  const fast = L.filter(l=>l.average_speed >= med*1.15).length;
  return fast>=2 ? 'int' : det.workout_type===3 ? 'tempo' : 'easy';
}
async function importAct(a){
  const t = a.sport_type||a.type, d = a.start_date_local.slice(0,10), now = Date.now();
  if(!isRun(t)){
    const id = 'o'+now.toString(36)+Math.random().toString(36).slice(2,5);
    OS.D.runs[id] = {date:d, sport:t, sportName:sportName(t), name:a.name, actualKm: a.distance ? Math.round(a.distance)/1000 : null, actualMin: Math.round((a.moving_time||0)/6)/10, avgHr: a.average_heartrate ? Math.round(a.average_heartrate) : null, strava:a.id, created:now, updated:now};
    return id;
  }
  const det = await api('activities/'+a.id);
  let z = null; try { z = zonesFrom(await api('activities/'+a.id+'/zones')); } catch(e){}
  const laps = (det.laps||[]).map(l=>[Math.round(l.distance||0), l.moving_time||0, l.elapsed_time||0, l.average_heartrate ? Math.round(l.average_heartrate) : null, l.max_heartrate||null, l.average_cadence ? Math.round(l.average_cadence*2) : null]);
  const spl = (det.splits_metric||[]).map(s=>[Math.round(s.distance||0), s.moving_time||0, s.average_heartrate ? Math.round(s.average_heartrate) : null, s.elevation_difference!=null ? Math.round(s.elevation_difference) : null]);
  const plan = [...OS.runs.values()].find(r=>r.date===d && !OS.beh.isDone(r) && !r.strava);
  const id = plan ? plan.id : 'r'+now.toString(36)+Math.random().toString(36).slice(2,5);
  const type = plan ? plan.type : guessType(det);
  const shoe = OS.beh.shoeForGear(det.gear_id) || OS.beh.suggestShoe(type);
  const base = plan ? OS.D.runs[id] : {date:d, type, plannedText:'', plannedKm:null, plannedMin:null, feel:'', pain:'', created:now};
  const doc = {...base, date:d, actualKm:Math.round((det.distance||a.distance||0)/10)/100, actualMin:Math.round((det.moving_time||a.moving_time||0)/6)/10,
    avgHr: det.average_heartrate ? Math.round(det.average_heartrate) : null, strava:a.id,
    sv:{n:det.name||a.name, g:det.gear_id||null, mhr:det.max_heartrate||null, el:Math.round(det.total_elevation_gain||0), laps, spl},
    sg: laps.length ? [{l:laps.map((_,i)=>i), s:shoe||''}] : null, updated:now};
  if(!plan && !doc.plannedText) doc.plannedText = det.description || '';
  if(z) doc.z = z;
  if(!laps.length && shoe) doc.shoes = [{s:shoe, min:doc.actualMin, km:doc.actualKm}]; else OS.beh.applyGroups(doc);
  OS.D.runs[id] = doc;
  return id;
}

const api_ = {connected, streams, streamsNow, banner, check, renderImport, sportName, isRun, fdur, paceS, get hrz(){ return hrz; }, get gear(){ return gear; }, loadMeta};
return api_;
})();
