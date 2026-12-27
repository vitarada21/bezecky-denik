/* Můj OS – jádro: pomocné funkce, ukládání, šifrování, synchronizace přes GitHub Gist, navigace. */
window.OS = (() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const pad = n => String(n).padStart(2,'0');
const ymd = d => d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const pd = s => { const [y,m,d] = String(s).split('-').map(Number); return new Date(y,(m||1)-1,d||1); };
const addD = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
const mon = d => { const x = new Date(d.getFullYear(),d.getMonth(),d.getDate()); return addD(x, -((x.getDay()+6)%7)); };
const todayS = () => ymd(new Date());
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nf = (n,d=1) => (n||0).toLocaleString('cs-CZ',{maximumFractionDigits:d});
const uid = () => Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const clone = o => JSON.parse(JSON.stringify(o));
const fold = s => String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const DNY = ['neděle','pondělí','úterý','středa','čtvrtek','pátek','sobota'];
const MES2 = ['ledna','února','března','dubna','května','června','července','srpna','září','října','listopadu','prosince'];
const MES1 = ['leden','únor','březen','duben','květen','červen','červenec','srpen','září','říjen','listopad','prosinec'];
const longDate = d => DNY[d.getDay()]+' '+d.getDate()+'. '+MES2[d.getMonth()]+' '+d.getFullYear();
const ls = {get:k=>{try{return localStorage.getItem(k)}catch(e){return null}}, set:(k,v)=>{try{localStorage.setItem(k,v);return true}catch(e){return false}}, del:k=>{try{localStorage.removeItem(k)}catch(e){}}};

/* ---------- toast a stažení ---------- */
let tt = 0;
function toast(msg, undo, label){ const t = $('#toast'); t.innerHTML = '<span>'+esc(msg)+'</span>'+(undo?'<button type="button" id="undo">'+esc(label||'Zpět')+'</button>':''); t.classList.add('on'); clearTimeout(tt); tt = setTimeout(()=>t.classList.remove('on'), 6000); if(undo) $('#undo').onclick = ()=>{ undo(); t.classList.remove('on'); }; }
function download(name, text, mime){ const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:mime||'application/json'})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(()=>{ URL.revokeObjectURL(a.href); a.remove(); }, 1000); }

/* ---------- tréninky (stejný formát jako původní Běžecký deník) ---------- */
const FILE = 'bezecky-denik.json', VFILE = 'muj-os-sifrovane.json', SFILE = 'boty.json';
const K = {tok:'bd_token', gist:'bd_gist', data:'bd_data', vault:'os_vault', key:'os_key', shoes:'os_shoes'};
const blankRuns = () => ({v:1, runs:{}, settings:{}});
const parseRuns = t => { try{ const o = typeof t==='string' ? JSON.parse(t) : t; return {v:1, runs:o.runs||{}, settings:o.settings||{}}; }catch(e){ return blankRuns(); } };
let D = parseRuns(ls.get(K.data)||'{}');
const runs = new Map(), others = new Map(); let raceSet = {}; // others = jiné sporty ze Stravy, mimo běžecké statistiky
function applyRuns(){ runs.clear(); others.clear(); for(const [id,r] of Object.entries(D.runs)) if(!r.deleted) (r.sport ? others : runs).set(id,{...r,id}); raceSet = {...D.settings}; }
function saveRuns(){ ls.set(K.data, JSON.stringify(D)); applyRuns(); queueSync(1500); }
function mergeRuns(remote, mine){
  const out = {v:1, runs:{...remote.runs}, settings:remote.settings||{}}; let push = false, changed = false;
  for(const [id,r] of Object.entries(mine.runs)){ const o = out.runs[id]; if(!o || (r.updated||0) > (o.updated||0)){ out.runs[id] = r; push = true; } }
  for(const [id,r] of Object.entries(remote.runs)){ const m = mine.runs[id]; if(!m || (r.updated||0) > (m.updated||0)) changed = true; }
  if((mine.settings?.updated||0) > (out.settings?.updated||0)){ out.settings = mine.settings; push = true; }
  else if((out.settings?.updated||0) > (mine.settings?.updated||0)) changed = true;
  return {data:out, push, changed};
}
applyRuns();

/* ---------- boty: vlastní soubor v gistu, aby je stará verze aplikace nepřepsala ---------- */
const parseShoes = t => { try{ const o = typeof t==='string' ? JSON.parse(t) : t; return {v:1, shoes:(o&&o.shoes)||{}}; }catch(e){ return {v:1, shoes:{}}; } };
let SH = parseShoes(ls.get(K.shoes)||'{}');
function saveShoes(){ ls.set(K.shoes, JSON.stringify(SH)); queueSync(1500); }
function mergeShoes(remote, mine){
  const out = {v:1, shoes:{...remote.shoes}}; let push = false, changed = false;
  for(const [id,x] of Object.entries(mine.shoes)){ const o = out.shoes[id]; if(!o || (x.updated||0) > (o.updated||0)){ out.shoes[id] = x; push = true; } }
  for(const [id,x] of Object.entries(remote.shoes)){ const m = mine.shoes[id]; if(!m || (x.updated||0) > (m.updated||0)) changed = true; }
  return {data:out, push, changed};
}

/* ---------- šifrovaný trezor: plán, revize, deník, poznámky ---------- */
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u8 => { let s = ''; for(let i=0;i<u8.length;i+=0x8000) s += String.fromCharCode.apply(null, u8.subarray(i,i+0x8000)); return btoa(s); };
const ub64 = s => Uint8Array.from(atob(s), c=>c.charCodeAt(0));
const ITER = 310000;
async function derive(pw, salt){ const base = await crypto.subtle.importKey('raw', te.encode(pw), 'PBKDF2', false, ['deriveKey']); return crypto.subtle.deriveKey({name:'PBKDF2', salt, iterations:ITER, hash:'SHA-256'}, base, {name:'AES-GCM', length:256}, true, ['encrypt','decrypt']); }
async function seal(key, saltB64, obj){ const iv = crypto.getRandomValues(new Uint8Array(12)); const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, te.encode(JSON.stringify(obj)))); return {v:1, alg:'AES-GCM-256, PBKDF2-SHA256 '+ITER, salt:saltB64, iv:b64(iv), ct:b64(ct)}; }
async function unseal(key, box){ const pt = await crypto.subtle.decrypt({name:'AES-GCM', iv:ub64(box.iv)}, key, ub64(box.ct)); return JSON.parse(td.decode(pt)); }
const blankVault = () => ({v:1, plan:null, reviews:{}, journal:{}, notes:{}, events:{}, years:{}, gym:{}, routines:{}});
const normVault = o => ({v:1, plan:o.plan||null, reviews:o.reviews||{}, journal:o.journal||{}, notes:o.notes||{}, events:o.events||{}, years:o.years||{}, gym:o.gym||{}, routines:o.routines||{}});
const VKEYS = ['reviews','journal','notes','events','years','gym','routines'];
const ts = x => x ? (x.updated||x._t||0) : 0;
function mergeVault(remote, mine){
  const out = normVault(clone(remote)); let push = false, changed = false;
  if(ts(mine.plan) > ts(out.plan)){ out.plan = mine.plan; push = true; } else if(ts(out.plan) > ts(mine.plan)) changed = true;
  for(const k of VKEYS){
    for(const [id,x] of Object.entries(mine[k]||{})){ const o = out[k][id]; if(!o || ts(x) > ts(o)){ out[k][id] = x; push = true; } }
    for(const [id,x] of Object.entries(out[k])){ const m = (mine[k]||{})[id]; if(!m || ts(x) > ts(m)) changed = true; }
  }
  return {data:out, push, changed};
}
let V = null, KEY = null, SALT = '', remoteBox = null, remoteChecked = false, mismatch = false;
const localBox = () => { try{ return JSON.parse(ls.get(K.vault)||'null'); }catch(e){ return null; } };
/* Odemčení platí jen pro toto otevření aplikace (sessionStorage) a skončí po 5 minutách mimo aplikaci.
   Trvale zapamatované heslo (os_key) se už nepoužívá a při spuštění se smaže. */
const SESS = 'os_sess', SEEN = 'os_seen', BIO = 'os_bio', LOCK_MS = 5*60*1000;
const ss = {get:k=>{ try{ return sessionStorage.getItem(k); }catch(e){ return null; } }, set:(k,v)=>{ try{ sessionStorage.setItem(k,v); }catch(e){} }, del:k=>{ try{ sessionStorage.removeItem(k); }catch(e){} }};
async function startSession(){ if(!KEY) return; const raw = new Uint8Array(await crypto.subtle.exportKey('raw', KEY)); ss.set(SESS, JSON.stringify({salt:SALT, k:b64(raw)})); ss.set(SEEN, String(Date.now())); }
function endSession(){ ss.del(SESS); ss.del(SEEN); }
async function tryRemembered(){
  ls.del(K.key);
  const r = (()=>{ try{ return JSON.parse(ss.get(SESS)||'null'); }catch(e){ return null; } })(); const box = localBox(), seen = +ss.get(SEEN)||0;
  if(!r || !box || r.salt !== box.salt || Date.now()-seen > LOCK_MS){ endSession(); return false; }
  try{ const key = await crypto.subtle.importKey('raw', ub64(r.k), 'AES-GCM', true, ['encrypt','decrypt']); V = normVault(await unseal(key, box)); KEY = key; SALT = box.salt; ss.set(SEEN, String(Date.now())); return true; }
  catch(e){ endSession(); return false; }
}
async function unlock(pw){
  const box = localBox() || remoteBox; if(!box) throw new Error('nobox');
  const key = await derive(pw, ub64(box.salt));
  V = normVault(await unseal(key, box)); KEY = key; SALT = box.salt; mismatch = false;
  await startSession(); onVault(); queueSync(200);
}
async function createVault(pw){
  const salt = crypto.getRandomValues(new Uint8Array(16)); KEY = await derive(pw, salt); SALT = b64(salt); V = blankVault();
  await persistVault(); await startSession(); onVault(); queueSync(200);
}
async function adoptRemote(pw){ // sloučení, když má gist jiné heslo
  if(!remoteBox) throw new Error('nobox');
  const key = await derive(pw, ub64(remoteBox.salt)); const rv = normVault(await unseal(key, remoteBox));
  const m = mergeVault(rv, V||blankVault()); V = m.data; KEY = key; SALT = remoteBox.salt; mismatch = false;
  await persistVault(); await startSession();
  const br = bioRec(); if(br && br.salt !== SALT){ ls.del(BIO); setTimeout(()=>toast('Face ID / otisk je potřeba zapnout znovu v Nastavení.'), 400); }
  onVault(); queueSync(200);
}
function lock(){ V = null; KEY = null; SALT = ''; endSession(); onVault(); updateLock(); }
let locking = false;
async function lockNow(){ // uloží rozepsané, zkusí odeslat do gistu a pak zamkne
  if(!V || locking) return; locking = true;
  try{ if(vTimer){ clearTimeout(vTimer); vTimer = 0; } await persistVault(); if(tok()) await Promise.race([queueSync(0), new Promise(r=>setTimeout(r, 4000))]); }catch(e){}
  locking = false; lock();
}

/* ---------- Face ID / otisk prstu: passkey s rozšířením PRF ----------
   Passkey v zařízení vydá při každém ověření stejný tajný kód. Z něj se odvodí klíč, kterým je
   na tomto zařízení zašifrovaný klíč k trezoru. Bez ověření obličejem nebo prstem ho nikdo nerozbalí. */
const bioRec = () => { try{ return JSON.parse(ls.get(BIO)||'null'); }catch(e){ return null; } };
/* iPhone často vydá tajný kód až při druhém ověření. Rozdělané zapnutí (jen id passkey a sůl, nic tajného) se proto pamatuje i po zavření aplikace. */
const BIOP = 'os_bio_p';
const pend = () => { try{ return JSON.parse(ls.get(BIOP)||'null'); }catch(e){ return null; } };
let bioOk = null;
async function bioAvailable(){
  if(bioOk) return true;
  try{ bioOk = !!(window.isSecureContext && window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable()); }catch(e){ bioOk = false; }
  return bioOk;
}
async function bioWrapKey(prf, ps){ const base = await crypto.subtle.importKey('raw', prf, 'HKDF', false, ['deriveKey']); return crypto.subtle.deriveKey({name:'HKDF', hash:'SHA-256', salt:ps, info:te.encode('muj-os-bio-v1')}, base, {name:'AES-GCM', length:256}, false, ['encrypt','decrypt']); }
async function bioGet(id, ps){
  const c = await navigator.credentials.get({publicKey:{challenge:crypto.getRandomValues(new Uint8Array(32)), allowCredentials:[{type:'public-key', id}], userVerification:'required', timeout:60000, extensions:{prf:{eval:{first:ps}}}}});
  const r = c && c.getClientExtensionResults().prf; if(!r || !r.results || !r.results.first) throw new Error('noprf');
  return new Uint8Array(r.results.first);
}
async function bioStore(id, ps, prf){
  const wk = await bioWrapKey(prf, ps), iv = crypto.getRandomValues(new Uint8Array(12));
  const raw = new Uint8Array(await crypto.subtle.exportKey('raw', KEY));
  const ct = new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM', iv}, wk, raw));
  if(!ls.set(BIO, JSON.stringify({id:b64(id), ps:b64(ps), salt:SALT, iv:b64(iv), ct:b64(ct)})) || !bioRec()) throw new Error('nestore');
  ls.del(BIOP);
}
async function bioEnroll(){ // 'ok' = hotovo, 'step2' = zařízení chce ještě jedno ověření
  if(!KEY) throw new Error('locked');
  const p = pend();
  if(p){ try{ const id = ub64(p.id), ps = ub64(p.ps); await bioStore(id, ps, await bioGet(id, ps)); return 'ok'; }catch(e){ if(e.message==='noprf') ls.del(BIOP); throw e; } }
  const ps = crypto.getRandomValues(new Uint8Array(32));
  const c = await navigator.credentials.create({publicKey:{rp:{name:'Můj OS'}, user:{id:crypto.getRandomValues(new Uint8Array(16)), name:'Můj OS', displayName:'Můj OS'}, challenge:crypto.getRandomValues(new Uint8Array(32)),
    pubKeyCredParams:[{type:'public-key', alg:-7},{type:'public-key', alg:-257}], authenticatorSelection:{authenticatorAttachment:'platform', userVerification:'required', residentKey:'preferred'}, timeout:60000, attestation:'none', extensions:{prf:{eval:{first:ps}}}}});
  const ext = c.getClientExtensionResults().prf || {}, id = new Uint8Array(c.rawId);
  if(ext.results && ext.results.first){ await bioStore(id, ps, new Uint8Array(ext.results.first)); return 'ok'; }
  if(ext.enabled === false) throw new Error('noprf');
  ls.set(BIOP, JSON.stringify({id:b64(id), ps:b64(ps)}));
  try{ await bioStore(id, ps, await bioGet(id, ps)); return 'ok'; } // druhé ověření hned, když ho prohlížeč pustí bez dalšího klepnutí
  catch(e){ if(e.message==='noprf'){ ls.del(BIOP); throw e; } return 'step2'; }
}
async function bioUnlock(){
  const r = bioRec(), box = localBox(); if(!r) throw new Error('nobio');
  if(!box || box.salt !== r.salt){ ls.del(BIO); throw new Error('stale'); }
  const prf = await bioGet(ub64(r.id), ub64(r.ps)), wk = await bioWrapKey(prf, ub64(r.ps));
  let raw; try{ raw = new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM', iv:ub64(r.iv)}, wk, ub64(r.ct))); }
  catch(e){ ls.set(BIOP, JSON.stringify({id:r.id, ps:r.ps})); ls.del(BIO); throw new Error('znovu'); } // zařízení vydalo jiný kód: po zadání hesla se zapnutí dokončí znovu
  const key = await crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt','decrypt']);
  V = normVault(await unseal(key, box)); KEY = key; SALT = box.salt; mismatch = false;
  await startSession(); onVault(); queueSync(200);
}
const bioErr = x => x && x.name==='NotAllowedError' ? 'Ověření bylo zrušené nebo vypršelo.' : x && x.message==='noprf' ? 'Toto zařízení neumí z passkey odvodit klíč. Na iPhonu je potřeba iOS 18.4 nebo novější, jinak zůstává heslo.' : x && x.message==='nestore' ? 'Prohlížeč nedovolil nastavení uložit. Nemáš zapnuté anonymní prohlížení?' : x && x.message==='znovu' ? 'Face ID je potřeba ještě jednou potvrdit. Zadej heslo a pak ho dokončíš.' : x && x.message==='stale' ? 'Face ID / otisk je potřeba zapnout znovu, zatím zadej heslo.' : 'Nepovedlo se, zkus to znovu nebo použij heslo.';
async function enrollFlow(){ // spouští se kliknutím (prohlížeč to vyžaduje)
  try{ const r = await bioEnroll(); if(r==='ok'){ toast('Hotovo. Příště odemkneš Face ID nebo otiskem prstu.'); syncInfo(); } else { syncInfo(); bioAsk(); } }
  catch(x){ syncInfo(); if(pend()) bioAsk(bioErr(x)); else toast(bioErr(x)); }
}
function bioAsk(err){ // okno zůstane, dokud si nevybereš (dřív jen lišta, která za 6 s zmizela)
  const p = !!pend(); closeOv();
  $('#fTitle').textContent = p ? 'Ještě jednou potvrď Face ID' : 'Odemykat přes Face ID nebo otisk?';
  $('#fText').textContent = p ? 'Zbývá poslední krok. Bez něj by aplikace příště zase chtěla heslo.' : 'Příště aplikaci odemkneš bez psaní hesla. Heslo bude fungovat dál.';
  $('#fGo').textContent = p ? 'Dokončit' : 'Zapnout'; $('#fErr').textContent = err||''; openOv('#ovF');
}
async function bioOffer(){ if(!V || bioRec() || !(await bioAvailable())) return false; if(!pend() && ls.get('os_bio_ne')) return false; bioAsk(); return true; }
$('#fGo').addEventListener('click', ()=>{ closeOv(); enrollFlow(); });
$('#fNo').addEventListener('click', ()=>{ ls.set('os_bio_ne','1'); ls.del(BIOP); closeOv(); syncInfo(); toast('Dobře, zůstává heslo. Face ID zapneš kdykoli v Nastavení.'); });

/* ---------- zamčená aplikace ---------- */
const appLocked = () => !V && !!(localBox() || remoteBox);
let wasLocked = false;
function updateLock(){
  const L = appLocked(); document.body.classList.toggle('locked', L); document.body.classList.toggle('unl', !!V);
  const ls_ = $('#lockScr'); if(ls_) ls_.hidden = !L;
  if(L && !wasLocked){
    closeOv(); const f = $('#focus'); if(f){ f.classList.remove('on'); $('#fBody').innerHTML = ''; }
    const db = $('#dayBody'); if(db) db.innerHTML = ''; $$('.ov form').forEach(x=>{ try{ x.reset(); }catch(e){} });
    $('#view').innerHTML = ''; document.body.style.overflow = ''; const a = document.activeElement; if(a && a.blur && a.id!=='lsPw') a.blur();
    $('#lsPw').value = ''; $('#lsErr').textContent = ''; scrollTo(0,0);
  }
  if(L){ const has = !!bioRec(); $('#lsBio').hidden = !has; $('#lsText').textContent = has ? 'Odemkni Face ID nebo otiskem prstu, případně heslem.' : pend() && localBox() ? 'Zadej heslo. Potom ještě jednou potvrdíš Face ID a příště už heslo nebude potřeba.' : localBox() ? 'Zadej heslo.' : 'Data z gistu jsou zašifrovaná. Zadej své heslo.'; }
  wasLocked = L; return L;
}
$('#lsF').addEventListener('submit', async e=>{
  e.preventDefault(); const pw = $('#lsPw').value, err = $('#lsErr'), b = $('#lsGo');
  if(!pw){ err.textContent = 'Zadej heslo.'; return; }
  b.disabled = true; err.textContent = ''; b.textContent = 'Odemykám…';
  try{ await unlock(pw); $('#lsPw').value = '';
    bioOffer();
  }catch(x){ err.textContent = x.message==='nobox' ? 'Nenašel jsem žádná šifrovaná data.' : 'Špatné heslo.'; }
  b.disabled = false; b.textContent = 'Odemknout heslem';
});
$('#lsBio').addEventListener('click', async ()=>{
  const err = $('#lsErr'); err.textContent = '';
  try{ await bioUnlock(); }catch(x){ err.textContent = bioErr(x); updateLock(); setTimeout(()=>$('#lsPw').focus(), 30); }
});
document.addEventListener('click', e=>{ if(e.target.closest('[data-lock]')){ lockNow(); } });

/* automatické zamčení po 5 minutách mimo aplikaci */
let awayT = 0;
function away(){ if(!V) return; ss.set(SEEN, String(Date.now())); clearTimeout(awayT); awayT = setTimeout(lockNow, LOCK_MS); }
function back(){ clearTimeout(awayT); if(!V) return; const t = +ss.get(SEEN)||0; if(t && Date.now()-t > LOCK_MS){ lockNow(); return; } ss.set(SEEN, String(Date.now())); }
addEventListener('blur', away); addEventListener('focus', back); addEventListener('pagehide', away);
setInterval(()=>{ if(V && document.visibilityState==='visible' && document.hasFocus()) ss.set(SEEN, String(Date.now())); }, 15000);
let vTimer = 0;
async function persistVault(){ if(!KEY || !V) return null; const box = await seal(KEY, SALT, V); ls.set(K.vault, JSON.stringify(box)); return box; }
function vaultChanged(){ clearTimeout(vTimer); vTimer = setTimeout(async ()=>{ await persistVault(); queueSync(2500); }, 500); setStatus('Ukládám…'); }
const vaultHasData = () => V && (V.plan || VKEYS.some(k=>Object.keys(V[k]||{}).length));
function onVault(){ hooks.forEach(f=>{ try{ f(); }catch(e){ console.error(e); } }); refresh(); }
const hooks = [];

/* ---------- GitHub Gist ---------- */
const tok = () => ls.get(K.tok);
async function gh(path, opt={}){
  const r = await fetch('https://api.github.com'+path, {...opt, cache:'no-store', headers:{Authorization:'Bearer '+tok(), Accept:'application/vnd.github+json', 'X-GitHub-Api-Version':'2022-11-28', ...(opt.body?{'Content-Type':'application/json'}:{})}});
  if(!r.ok){ const e = new Error('HTTP '+r.status); e.status = r.status; throw e; }
  return r.json();
}
async function gistId(){
  let id = ls.get(K.gist); if(id) return id;
  for(let p=1; p<=10 && !id; p++){ const l = await gh('/gists?per_page=100&page='+p); const g = l.find(g=>g.files && (g.files[FILE] || g.files[VFILE])); if(g) id = g.id; if(l.length<100) break; }
  if(!id){ const g = await gh('/gists', {method:'POST', body:JSON.stringify({description:'Můj OS – data (tréninky, šifrovaný deník a poznámky)', public:false, files:{[FILE]:{content:JSON.stringify(blankRuns())}}})}); id = g.id; }
  ls.set(K.gist, id); return id;
}
const fileText = async f => f.truncated ? await (await fetch(f.raw_url, {cache:'no-store'})).text() : f.content;
let chain = Promise.resolve(), lastSync = 0, sTimer = 0;
function queueSync(delay=0){
  if(!tok()){ setStatus(V||runs.size ? 'Jen v tomto prohlížeči' : 'Nepřipojeno', 'warn'); remoteChecked = true; return Promise.resolve(); }
  clearTimeout(sTimer);
  return new Promise(res=>{ sTimer = setTimeout(()=>{ chain = chain.then(sync).then(res, res); }, delay); });
}
let retry = 0; // zápisy bez internetu se odešlou samy po připojení
const OFF = 'Offline. Zápisy jsou uložené v zařízení a odešlou se po připojení.';
addEventListener('online', ()=>queueSync(500)); addEventListener('offline', ()=>{ if(tok()) setStatus(OFF, 'warn'); });
async function sync(){
  clearTimeout(retry);
  if(navigator.onLine===false){ setStatus(OFF, 'warn'); return; }
  setStatus('Synchronizuji…');
  try{
    const id = await gistId(); const g = await gh('/gists/'+id); const files = {};
    const rr = g.files[FILE] ? parseRuns(await fileText(g.files[FILE])) : blankRuns();
    const mr = mergeRuns(rr, D); D = mr.data; ls.set(K.data, JSON.stringify(D)); applyRuns();
    if(mr.push || !g.files[FILE]) files[FILE] = {content:JSON.stringify(D)};
    const ms = mergeShoes(g.files[SFILE] ? parseShoes(await fileText(g.files[SFILE])) : {v:1, shoes:{}}, SH); SH = ms.data; ls.set(K.shoes, JSON.stringify(SH));
    if(ms.push) files[SFILE] = {content:JSON.stringify(SH)};
    remoteBox = g.files[VFILE] ? JSON.parse(await fileText(g.files[VFILE])) : null; remoteChecked = true;
    let vChanged = false;
    if(KEY && V){
      if(remoteBox && remoteBox.salt !== SALT){ mismatch = true; }
      else if(remoteBox){
        const rv = normVault(await unseal(KEY, remoteBox)); const mv = mergeVault(rv, V);
        if(mv.changed || mv.push){ V = mv.data; vChanged = mv.changed; const box = await persistVault(); if(mv.push) files[VFILE] = {content:JSON.stringify(box)}; }
      } else if(vaultHasData()){ const box = await persistVault(); files[VFILE] = {content:JSON.stringify(box)}; }
    } else if(!KEY){ const lb = localBox(); if(lb && !remoteBox) files[VFILE] = {content:JSON.stringify(lb)}; }
    if(Object.keys(files).length) await gh('/gists/'+id, {method:'PATCH', body:JSON.stringify({files})});
    lastSync = Date.now();
    if(vChanged) hooks.forEach(f=>{ try{ f(); }catch(e){} });
    if(mr.changed || ms.changed || vChanged) refresh();
    if(appLocked() !== wasLocked) render();
    const t = new Date();
    if(mismatch) setStatus('Data v gistu mají jiné heslo. Otevři Nastavení.', 'bad');
    else setStatus('Synchronizováno v '+t.getHours()+':'+pad(t.getMinutes()), 'ok');
  }catch(e){
    if(e.status===404) ls.del(K.gist);
    if(!e.status && e.name!=='OperationError') retry = setTimeout(()=>queueSync(0), 60000); // slabý signál: zkusit znovu za minutu
    setStatus(e.status===401 ? 'Token nefunguje, zkontroluj Nastavení.' : e.name==='OperationError' ? 'Data v gistu nejde rozšifrovat.' : 'Bez spojení. Zápisy jsou uložené v zařízení a odešlou se samy.', 'bad');
  }
}
let stLevel = '';
function setStatus(t, level){ const e = $('#stxt'); if(e) e.textContent = t; if(level!==undefined) stLevel = level; ['#sdot','#sdot2'].forEach(q=>{ const d = $(q); if(d){ d.className = 'dotS'+(stLevel ? ' s-'+stLevel : ''); d.title = t; } }); const si = $('#sInfo'); if(si && $('#ovS').classList.contains('on')) syncInfo(); }

/* ---------- navigace ---------- */
const mods = {};
const TITLES = {dnes:'Dnes', treninky:'Tréninky', plan:'Plán', denik:'Deník', poznamky:'Poznámky', rok:'Rok'};
let cur = 'dnes', curSub = '';
function parseHash(){ const h = location.hash.slice(1); const [m, ...r] = h.split('-'); return TITLES[m] ? [m, r.join('-')] : ['dnes','']; }
function go(m, sub){ const h = '#'+m+(sub?'-'+sub:''); if(location.hash !== h){ try{ history.pushState(null,'',h); }catch(e){ location.hash = h; } } route(); scrollTo(0,0); }
function setSub(sub){ curSub = sub||''; const h = '#'+cur+(curSub?'-'+curSub:''); try{ history.replaceState(null,'',h); }catch(e){} }
function route(){
  [cur, curSub] = parseHash();
  $$('.tabs button').forEach(b=>b.setAttribute('aria-current', b.dataset.go===cur ? 'page' : 'false'));
  document.title = TITLES[cur]+' · Můj OS';
  render();
}
let stale = false;
function render(){ const v = $('#view'); stale = false; if(updateLock()) return; if(mods[cur]) mods[cur].render(v, curSub); }
function refresh(){ const a = document.activeElement; if(a && $('#view').contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)){ stale = true; return; } render(); }
document.addEventListener('focusout', ()=>{ if(stale) setTimeout(()=>{ if(stale) refresh(); }, 200); });

/* ---------- modální okna ---------- */
function openOv(id){ $(id).classList.add('on'); document.body.style.overflow = 'hidden'; }
function closeOv(){ $$('.ov').forEach(o=>o.classList.remove('on')); document.body.style.overflow = ''; }
document.addEventListener('click', e=>{ if(e.target.closest('[data-close]')) closeOv(); const o = e.target.classList && e.target.classList.contains('ov') ? e.target : null; if(o) closeOv(); const g = e.target.closest('[data-go]'); if(g){ if(g.closest('.ov')) closeOv(); go(g.dataset.go, g.dataset.sub||''); } });
document.addEventListener('keydown', e=>{ if(e.key==='Escape') closeOv(); });

/* zámek: karta pro moduly bez odemčení */
function lockCard(what){
  return '<div class="wrap"><div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg><h2>'+esc(what)+' je zamčený</h2><p class="mut">Deník, poznámky a plán jsou šifrované heslem. Bez něj je nikdo nepřečte, ani v gistu.</p><button type="button" class="pri" data-unlock>'+(localBox()||remoteBox?'Odemknout':'Nastavit heslo')+'</button></div></div>';
}
document.addEventListener('click', e=>{ if(e.target.closest('[data-unlock]')) askUnlock(); });
let uMode = 'unlock';
async function askUnlock(mode){
  if(!mode){
    if(!localBox() && !remoteBox && tok() && !remoteChecked){ setStatus('Hledám data v gistu…'); await queueSync(); }
    mode = (localBox()||remoteBox) ? 'unlock' : 'create';
  }
  uMode = mode;
  $('#uTitle').textContent = mode==='create' ? 'Nastav heslo' : mode==='remote' ? 'Heslo k datům v gistu' : 'Odemknout';
  $('#uText').textContent = mode==='create' ? 'Heslem se zašifruje deník, poznámky a plán. Stejné heslo zadáš na dalších zařízeních. Když ho zapomeneš, data nepůjde obnovit, proto si ho dobře ulož.'
    : mode==='remote' ? 'V gistu jsou data zašifrovaná jiným heslem, nejspíš z jiného zařízení. Zadej heslo, které jsi použil tam. Data z tohoto zařízení se s nimi sloučí.'
    : 'Zadej heslo k deníku, poznámkám a plánu.';
  $('#uPw').value = ''; $('#uPw2').value = ''; $('#uErr').textContent = '';
  $('#uPw2L').style.display = mode==='create' ? '' : 'none';
  $('#uPw').autocomplete = mode==='create' ? 'new-password' : 'current-password';
  $('#uGo').textContent = mode==='create' ? 'Vytvořit a zašifrovat' : 'Odemknout';
  openOv('#ovU'); setTimeout(()=>$('#uPw').focus(), 50);
}
$('#uf').addEventListener('submit', async e=>{
  e.preventDefault(); const pw = $('#uPw').value; const err = $('#uErr');
  if(!pw){ err.textContent = 'Zadej heslo.'; return; }
  if(uMode==='create'){ if(pw.length<8){ err.textContent = 'Heslo musí mít aspoň 8 znaků.'; return; } if(pw!==$('#uPw2').value){ err.textContent = 'Hesla se neshodují.'; return; } }
  $('#uGo').disabled = true; err.textContent = ''; const t0 = $('#uGo').textContent; $('#uGo').textContent = 'Pracuji…';
  try{
    if(uMode==='create') await createVault(pw);
    else if(uMode==='remote') await adoptRemote(pw);
    else await unlock(pw);
    closeOv(); const created = uMode==='create';
    if(!(created && await bioOffer())) toast(created ? 'Heslo nastaveno, data jsou šifrovaná.' : 'Odemčeno.');
  }catch(x){ err.textContent = x.message==='nobox' ? 'Nenašel jsem žádná šifrovaná data.' : 'Špatné heslo.'; }
  $('#uGo').disabled = false; $('#uGo').textContent = t0;
});

/* ---------- nastavení ---------- */
function syncInfo(){
  $('#sInfo').textContent = tok() ? 'Připojeno'+(ls.get(K.gist)?' · gist '+ls.get(K.gist):'')+' · '+($('#stxt').textContent||'') : 'Nepřipojeno, data jsou jen v tomto prohlížeči.';
  $('#vInfo').innerHTML = (V ? 'Odemčeno. Aplikace se sama zamkne, když z ní na 5 minut odejdeš, a hned po úplném zavření.' : (localBox()||remoteBox ? 'Zamčeno.' : 'Heslo zatím není nastavené.'))
    + (mismatch ? ' <b class="err">Data v gistu jsou zašifrovaná jiným heslem.</b> <button type="button" id="vMerge">Sloučit s daty v gistu</button>' : '');
  const m = $('#vMerge'); if(m) m.onclick = ()=>askUnlock('remote');
  $('#vLock').disabled = !V;
  const bb = $('#vBio'), bi = $('#vBioInfo'), has = !!bioRec();
  bb.hidden = bioOk === false && !has; bb.disabled = !V && !has;
  bb.textContent = has ? 'Vypnout Face ID / otisk' : pend() ? 'Dokončit zapnutí Face ID' : 'Zapnout Face ID / otisk';
  bi.textContent = has ? 'Na tomto zařízení odemykáš Face ID nebo otiskem prstu. Heslo funguje vždy taky.' : bioOk === false ? 'Tento prohlížeč odemykání Face ID ani otiskem nepodporuje, odemykáš heslem.' : V ? 'Rychlé odemykání bez psaní hesla. Nastavuje se zvlášť na každém zařízení.' : 'Zapnout jde po odemknutí.';
}
function openSettings(){ bioAvailable().then(()=>{ if($('#ovS').classList.contains('on')) syncInfo(); }); $('#sTok').value = ''; $('#sErr').textContent = ''; $('#impMsg').textContent = ''; syncInfo(); const t = ls.get('os_theme')||''; $$('#themePick input').forEach(i=>i.checked = i.value===t); setHooks.forEach(f=>f()); openOv('#ovS'); }
const setHooks = [];
document.addEventListener('click', e=>{ if(e.target.closest('[data-settings]')) openSettings(); });
function applyTheme(t){ if(t==='light'||t==='dark') document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme; }
$('#themePick').addEventListener('change', e=>{ const t = e.target.value; if(t) ls.set('os_theme', t); else ls.del('os_theme'); applyTheme(t); });
/* rychlé přidání */
document.addEventListener('click', e=>{
  if(e.target.closest('[data-qadd]')){ openOv('#ovQ'); return; }
  const q = e.target.closest('[data-q]'); if(!q) return;
  const k = q.dataset.q; closeOv();
  if(k==='run') mods.treninky.openEd(null, todayS());
  else if(k==='gym'){ if(!V) askUnlock(); else go('treninky','posilovna'); }
  else if(k==='jr'){ if(mods.denik.setDate) mods.denik.setDate(todayS()); go('denik'); setTimeout(()=>{ const t = $('#view .jt'); t && t.focus(); }, 60); }
  else if(k==='ev'){ if(mods.rok && mods.rok.openEvent) mods.rok.openEvent(null, todayS()); }
  else if(k==='note'){ openOv('#ovQ'); setTimeout(()=>{ const t = $('#ovQ [data-qn]'); t && t.focus(); }, 30); }
});
$('#sf').addEventListener('submit', async e=>{
  e.preventDefault(); const v = $('#sTok').value.trim();
  if(!v){ $('#sErr').textContent = 'Vlož token.'; return; }
  const prev = tok(); ls.set(K.tok, v); ls.del(K.gist);
  $('#sSave').disabled = true; $('#sSave').textContent = 'Připojuji…'; $('#sErr').textContent = '';
  try{ await gh('/gists?per_page=1'); remoteChecked = false; await queueSync(); syncInfo(); }
  catch(err){ if(prev) ls.set(K.tok, prev); else ls.del(K.tok); $('#sErr').textContent = err.status===401 ? 'Token je neplatný.' : 'Připojení se nepovedlo. Má token oprávnění „gist“?'; }
  $('#sSave').disabled = false; $('#sSave').textContent = 'Připojit';
});
$('#sOff').addEventListener('click', ()=>{ ls.del(K.tok); ls.del(K.gist); setStatus('Odpojeno, data zůstávají v prohlížeči i v gistu.', 'warn'); syncInfo(); });
$('#sNow').addEventListener('click', async ()=>{ await queueSync(); syncInfo(); });
$('#vLock').addEventListener('click', ()=>{ closeOv(); lockNow(); });
$('#vBio').addEventListener('click', ()=>{ if(bioRec()){ ls.del(BIO); ls.del(BIOP); ls.set('os_bio_ne','1'); syncInfo(); toast('Face ID / otisk vypnuto, odemykáš heslem.'); } else enrollFlow(); });
$('#expRuns').addEventListener('click', ()=>download('treninky-'+todayS()+'.json', JSON.stringify({...D, shoes:SH.shoes},null,1)));
$('#expAll').addEventListener('click', ()=>{ if(!V){ $('#impMsg').textContent = 'Nejdřív odemkni deník, poznámky a plán.'; return; } download('muj-os-zaloha-'+todayS()+'.json', JSON.stringify({format:'muj-os', exported:new Date().toISOString(), runs:D, shoes:SH.shoes, vault:V},null,1)); });
$('#impFile').addEventListener('change', async e=>{
  const f = e.target.files[0]; if(!f) return; const msg = $('#impMsg');
  try{
    const o = JSON.parse(await f.text()); const now = Date.now(); const parts = [];
    const runPart = o.format==='muj-os' ? o.runs : (o.runs ? o : null);
    const shPart = o.format==='muj-os' ? o.shoes : (o.runs ? o.shoes : null);
    if(shPart && typeof shPart==='object'){ const inc = {v:1, shoes:clone(shPart)}; for(const x of Object.values(inc.shoes)) if(!x.updated) x.updated = now; SH = mergeShoes(SH, inc).data; saveShoes(); parts.push('boty ('+Object.keys(inc.shoes).length+')'); }
    if(runPart){ const inc = parseRuns(runPart); for(const r of Object.values(inc.runs)) if(!r.updated) r.updated = now; const m = mergeRuns(D, inc); D = m.data; saveRuns(); parts.push(Object.keys(inc.runs).length+' tréninků'); }
    let vp = o.format==='muj-os' ? o.vault : null;
    if(!vp && o.plan && (o.reviews || o.plan.goals)) vp = {plan:o.plan, reviews:o.reviews||{}};
    if(!vp && o.goals && o.areas) vp = {plan:o, reviews:{}};
    if(vp){
      if(!V){ msg.textContent = 'Záloha obsahuje plán, deník nebo poznámky. Nejdřív odemkni nebo nastav heslo a nahraj ji znovu.'; e.target.value = ''; return; }
      const inc = normVault(vp); if(inc.plan) inc.plan._t = now; for(const k of VKEYS) for(const x of Object.values(inc[k])){ if(x._t!==undefined) x._t = Math.max(x._t||0, now); else x.updated = Math.max(x.updated||0, now); }
      const m = mergeVault(V, inc); V = m.data; hooks.forEach(h=>h()); vaultChanged(); parts.push('plán, deník a poznámky');
    }
    msg.textContent = parts.length ? 'Nahráno: '+parts.join(', ')+'.' : 'Soubor neobsahuje nic, co by šlo nahrát.'; refresh();
  }catch(x){ msg.textContent = 'Soubor se nepodařilo načíst.'; }
  e.target.value = '';
});

document.addEventListener('visibilitychange', ()=>{
  if(document.visibilityState==='visible'){ back(); if(tok() && Date.now()-lastSync > 30000) queueSync(300); }
  if(document.visibilityState==='hidden'){ away(); if(vTimer){ clearTimeout(vTimer); vTimer = 0; persistVault().then(()=>queueSync(0)); } }
});

async function start(){
  addEventListener('hashchange', route);
  if('serviceWorker' in navigator && (location.protocol==='https:' || location.hostname==='localhost')) navigator.serviceWorker.register('sw.js').catch(()=>{});
  if(navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(()=>{}); // ať prohlížeč data sám nemaže
  await tryRemembered();
  hooks.forEach(f=>{ try{ f(); }catch(e){ console.error(e); } });
  route();
  queueSync(50);
}

return { $, $$, pad, ymd, pd, addD, mon, todayS, esc, nf, uid, clone, fold, longDate, DNY, MES1, MES2, ls, toast, download, openOv, closeOv,
  get D(){ return D; }, set D(x){ D = x; }, runs, others, get race(){ return raceSet; }, saveRuns, get SH(){ return SH; }, saveShoes,
  get V(){ return V; }, vaultChanged, onVaultHook:f=>hooks.push(f), lockCard, askUnlock,
  queueSync, setStatus, mods, go, setSub, render, refresh, get cur(){ return cur; }, start, onSettingsHook:f=>setHooks.push(f) };
})();
