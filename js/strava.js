/* Strava – připojení přes vlastní malý server (strava/worker.js na Cloudflare) a import běhů.
   Tokeny Stravy jsou jen v tomto prohlížeči (localStorage os_strava), tajný klíč aplikace jen na serveru. */
OS.strava = (() => {
const {$, ymd, todayS, uid, ls} = OS;
const K = {url:'os_strava_url', tok:'os_strava'};
const get = () => { try { return JSON.parse(ls.get(K.tok)||'null'); } catch(e){ return null; } };
const url = () => (ls.get(K.url)||'').replace(/\/+$/,'');
const connected = () => !!(url() && get() && get().r);
const appUrl = () => location.origin + location.pathname;
const b64d = s => { s = s.replace(/-/g,'+').replace(/_/g,'/'); while(s.length%4) s += '='; return new TextDecoder().decode(Uint8Array.from(atob(s), c=>c.charCodeAt(0))); };

// návrat ze Stravy: #strava=<data> nebo #strava-chyba
function fromHash(){
  const h = location.hash;
  if(h.startsWith('#strava=')){
    try { const t = JSON.parse(b64d(h.slice(8))); if(t.a && t.r){ ls.set(K.tok, JSON.stringify(t)); setTimeout(()=>OS.toast('Strava připojena'+(t.n?' – ahoj, '+t.n:'')+'. Tréninky načteš v Trénincích.'), 300); } }
    catch(e){ setTimeout(()=>OS.toast('Připojení Stravy se nepovedlo.'), 300); }
    history.replaceState(null, '', location.pathname + '#treninky');
  } else if(h==='#strava-chyba'){
    setTimeout(()=>OS.toast('Strava připojení odmítla nebo se nepovedlo.'), 300);
    history.replaceState(null, '', location.pathname + '#treninky');
  }
}
fromHash(); addEventListener('hashchange', fromHash);

function info(){
  $('#stUrl').value = url();
  const t = get();
  $('#stInfo').textContent = connected() ? 'Připojeno'+(t.n?' jako '+t.n:'')+'. Tlačítko „Načíst ze Stravy“ najdeš v Trénincích.' : 'Potřebuješ vlastní Strava server, návod je v README na GitHubu. Pak sem vlož jeho adresu a připoj se.';
  $('#stOff').style.display = connected() ? '' : 'none';
  $('#stConn').textContent = connected() ? 'Připojit znovu' : 'Připojit Stravu';
}
OS.onSettingsHook(info);
$('#stConn').addEventListener('click', ()=>{
  const u = $('#stUrl').value.trim().replace(/\/+$/,'');
  if(!/^https:\/\/[^\s/]+/.test(u)){ $('#stInfo').textContent = 'Zadej adresu serveru začínající https://'; return; }
  ls.set(K.url, u);
  location.href = u + '/auth?return=' + encodeURIComponent(appUrl());
});
$('#stOff').addEventListener('click', ()=>{ ls.del(K.tok); info(); OS.toast('Strava odpojena.'); OS.render(); });

async function token(){
  let t = get(); if(!t) throw new Error('nepřipojeno');
  if(!t.e || t.e*1000 < Date.now() + 120000){
    const r = await fetch(url()+'/refresh', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({refresh_token:t.r})});
    if(!r.ok) throw new Error('obnovení tokenu selhalo');
    const n = await r.json(); t = {...t, a:n.a, r:n.r||t.r, e:n.e}; ls.set(K.tok, JSON.stringify(t));
  }
  return t.a;
}
async function api(path, a){
  const r = await fetch(url()+'/api/'+path, {headers:{Authorization:'Bearer '+a}});
  if(!r.ok) throw new Error('Strava '+r.status);
  return r.json();
}
// minuty v zónách podle Stravy (heartrate buckety) → z[5]
function zones(zs){
  const hr = (zs||[]).find(z=>z.type==='heartrate'); if(!hr || !hr.distribution_buckets) return null;
  const z = [0,0,0,0,0]; hr.distribution_buckets.slice(0,5).forEach((b,i)=>z[i] = Math.round((b.time||0)/60));
  return z.some(Boolean) ? z : null;
}

async function importRecent(){
  try{
    const a = await token();
    const done = [...OS.runs.values()].filter(r=>r.strava).map(r=>String(r.strava));
    const last = [...OS.runs.values()].filter(r=>r.strava).map(r=>r.date).sort().pop();
    const since = last ? new Date(last+'T00:00:00') : new Date(Date.now() - 42*864e5);
    const after = Math.floor(since.getTime()/1000) - 86400;
    const acts = (await api('athlete/activities?per_page=100&after='+after, a)).filter(x=>/Run$/.test(x.sport_type||x.type||'') && !done.includes(String(x.id)));
    let n = 0;
    for(const x of acts.sort((p,q)=>p.start_date_local.localeCompare(q.start_date_local))){
      const d = x.start_date_local.slice(0,10);
      let z = null; try { z = zones(await api('activities/'+x.id+'/zones', a)); } catch(e){}
      const data = {actualKm: Math.round(x.distance/100)/10, actualMin: Math.round(x.moving_time/60), avgHr: x.average_heartrate ? Math.round(x.average_heartrate) : null, strava: x.id, updated: Date.now()};
      if(z) data.z = z;
      // doplní naplánovaný a ještě neodběhnutý trénink z toho dne, jinak založí nový
      const plan = [...OS.runs.values()].find(r=>r.date===d && !OS.beh.isDone(r) && !r.strava);
      const id = plan ? plan.id : 'r'+uid(), base = plan ? OS.D.runs[id] : {date:d, type: x.distance>=16000 ? 'long' : 'easy', plannedText:x.name||'Běh ze Stravy', plannedKm:null, plannedMin:null, feel:'', pain:'', created:Date.now()};
      OS.D.runs[id] = {...base, ...data, date:d};
      n++;
    }
    if(n) OS.saveRuns();
    return n;
  }catch(e){
    OS.toast('Strava: '+(e.message||'chyba')+'. Zkus to znovu, případně Stravu připoj znovu v Nastavení.');
    return null;
  }
}

return {connected, importRecent};
})();
