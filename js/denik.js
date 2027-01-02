/* Deník – každý den jedna otázka a volný text, nepovinná energie 1–10, režim psaní na celou obrazovku.
   Na mobilu se mezi dny přejíždí prstem. Data jsou v šifrovaném trezoru. */
OS.denik = (() => {
const {$, esc, ymd, pd, addD, todayS, longDate, fold, MES1} = OS;
let date = todayS(), calM = null, query = '';
const entry = d => (OS.V && OS.V.journal[d]) || null;
const words = t => (String(t||'').trim().match(/\S+/g)||[]).length;
const question = d => window.otazkaDne(pd(d));
const wtxt = n => n===1 ? '1 slovo' : n>=2&&n<=4 ? n+' slova' : n+' slov';

// „Psát bez otázky“ platí pro daný den (entry.free), otázka zůstává uložená a jde vrátit
const PH = {q:'Piš, co tě napadá. Otázky se držet nemusíš.', free:'Piš, co tě napadá…'};
const qHtml = d => { const e = entry(d), free = !!(e && e.free); return (free ? '' : '<p class="q">'+esc((e && e.q) || question(d))+'</p>')+'<button type="button" class="lnk jfree" data-jfree="'+d+'">'+(free ? 'Ukázat otázku dne' : 'Psát bez otázky')+'</button>'; };
function editor(d, compact){
  const e = entry(d), t = e ? e.text||'' : '', en = e && e.energy;
  return `<div class="jqw${e&&e.free?' free':''}" data-jqw="${d}">${qHtml(d)}</div><textarea class="jt" data-jd="${d}" placeholder="${e&&e.free?PH.free:PH.q}" aria-label="Zápis do deníku">${esc(t)}</textarea>
  <div class="jmeta"><span data-jw="${d}">${wtxt(words(t))}</span><span class="energy" role="group" aria-label="Energie dnes">Energie ${[1,2,3,4,5,6,7,8,9,10].map(n=>'<button type="button" data-je="'+d+'" data-v="'+n+'" class="'+(en===n?'on':'')+'" aria-pressed="'+(en===n)+'">'+n+'</button>').join('')}</span><span data-js="${d}">${e&&e.updated?'Uloženo':''}</span></div>`;
}
function upd(d, patch){ const old = entry(d) || {}; OS.V.journal[d] = {q:old.q||question(d), text:old.text||'', energy:old.energy||null, ...(old.free?{free:true}:{}), ...patch, updated:Date.now()}; OS.vaultChanged(); }
document.addEventListener('input', e=>{
  const t = e.target.closest('[data-jd]'); if(!t || !OS.V) return;
  const d = t.dataset.jd; upd(d, {text:t.value});
  document.querySelectorAll('[data-jw="'+d+'"]').forEach(x=>x.textContent = wtxt(words(t.value)));
  document.querySelectorAll('[data-js="'+d+'"]').forEach(x=>x.textContent = 'Uloženo');
  document.querySelectorAll('[data-jd="'+d+'"]').forEach(x=>{ if(x!==t) x.value = t.value; });
  const c = document.querySelector('.cg button[data-cd="'+d+'"]'); if(c) c.classList.toggle('has', !!t.value.trim());
});
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-jfree]'); if(!b || !OS.V) return;
  const d = b.dataset.jfree, free = !(entry(d)||{}).free, box = b.closest('.jqw'); upd(d, {free});
  document.querySelectorAll('[data-jqw="'+d+'"]').forEach(x=>{ x.classList.toggle('free', free); x.innerHTML = qHtml(d); });
  document.querySelectorAll('[data-jd="'+d+'"]').forEach(x=>x.placeholder = free ? PH.free : PH.q);
  const t = box && box.parentElement.querySelector('.jt'); if(t && free) t.focus();
});
document.addEventListener('click', e=>{
  const b = e.target.closest('[data-je]'); if(!b || !OS.V) return;
  const d = b.dataset.je, n = +b.dataset.v, cur = (entry(d)||{}).energy; upd(d, {energy: cur===n ? null : n});
  document.querySelectorAll('[data-je="'+d+'"]').forEach(x=>{ const on = +x.dataset.v===(cur===n?-1:n); x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); });
});

function cal(){
  const m = calM || pd(date.slice(0,7)+'-01'), y = m.getFullYear(), mo = m.getMonth();
  const first = new Date(y,mo,1), off = (first.getDay()+6)%7, n = new Date(y,mo+1,0).getDate(), t = todayS();
  let cells = ['Po','Út','St','Čt','Pá','So','Ne'].map(x=>'<span>'+x+'</span>').join('');
  for(let i=0;i<off;i++) cells += '<i></i>';
  for(let i=1;i<=n;i++){ const d = ymd(new Date(y,mo,i)), e = entry(d);
    cells += '<button type="button" data-cd="'+d+'" class="'+[(e&&e.text&&e.text.trim())?'has':'', d===date?'sel':'', d===t?'tdy':'', d>t?'fut':''].join(' ')+'" aria-label="'+esc(longDate(pd(d)))+'">'+i+'</button>'; }
  return `<div class="cal"><div class="ch"><button type="button" data-cm="-1" aria-label="Předchozí měsíc">‹</button><b>${MES1[mo]} ${y}</b><button type="button" data-cm="1" aria-label="Další měsíc">›</button></div><div class="cg">${cells}</div>
  <p class="hint" style="margin:10px 0 0">${countIn(y,mo)} zápisů v tomto měsíci</p></div>`;
}
const countIn = (y,mo) => Object.entries(OS.V.journal).filter(([d,e])=>e.text&&e.text.trim()&&pd(d).getFullYear()===y&&pd(d).getMonth()===mo).length;
function streak(){ let n = 0, d = new Date(); if(!((entry(ymd(d))||{}).text||'').trim()) d = addD(d,-1); while(((entry(ymd(d))||{}).text||'').trim()){ n++; d = addD(d,-1); } return n; }
function hits(){
  if(!query.trim()) return '';
  const f = fold(query); const r = Object.entries(OS.V.journal).filter(([d,e])=>e.text && fold(e.text+' '+(e.free?'':e.q)).includes(f)).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,30);
  return '<ul class="hits">'+(r.length ? r.map(([d,e])=>{ const i = fold(e.text).indexOf(f), s = Math.max(0,i-40); return '<li><button type="button" data-cd="'+d+'"><b>'+esc(longDate(pd(d)))+'</b>'+esc((s?'…':'')+e.text.slice(s, s+140))+'</button></li>'; }).join('') : '<li class="mut" style="padding:8px 0">Nic nenalezeno.</li>')+'</ul>';
}

function render(v){
  const dd = pd(date), t = todayS();
  const head = (extra) => `<header class="band" style="--mc:var(--c-denik)"><div class="wrap"><div><p class="kick">Deník · ${esc(window.OTAZKY_TEMATA[dd.getMonth()])}</p><h1>${esc(longDate(dd))}</h1>
   <div class="sub"><button type="button" data-dn="-1" aria-label="Předchozí den">‹ Předchozí</button><button type="button" data-dn="0" class="${date===t?'on':''}">Dnes</button><button type="button" data-dn="1" aria-label="Další den">Další ›</button></div></div>${extra||''}</div></header>`;
  if(!OS.V){ v.innerHTML = head()+OS.lockCard('Deník'); return; }
  const ago = ymd(new Date(dd.getFullYear()-1, dd.getMonth(), dd.getDate())), pe = entry(ago);
  const total = Object.values(OS.V.journal).filter(e=>e.text&&e.text.trim()).length;
  v.innerHTML = head(`<div class="stats"><div class="stat"><span>V řadě</span><b>${streak()} <small>dní</small></b></div><div class="stat"><span>Zápisů celkem</span><b>${total}</b></div><button type="button" class="pri" data-focus style="align-self:center">Psát na celou obrazovku</button></div>`)+`
  <div class="wrap dk"><div><div class="paper" id="jpaper">${editor(date)}</div>${pe&&pe.text&&pe.text.trim()?`<div class="prev"><h3>Tento den před rokem</h3>${pe.free?'':'<p class="mut" style="margin:0;font-size:14px;font-family:var(--sans)">'+esc(pe.q||'')+'</p>'}<p>${esc(pe.text)}</p></div>`:''}</div>
  <aside>${cal()}<div class="srch"><label class="f">Hledat v deníku<input class="inp" type="search" id="jq" value="${esc(query)}" placeholder="slovo nebo jméno"></label><div id="jhits">${hits()}</div></div></aside></div>`;
  const q = v.querySelector('#jq'); q.oninput = ()=>{ query = q.value; v.querySelector('#jhits').innerHTML = hits(); };
}
function go(k){ date = k ? ymd(addD(pd(date),k)) : todayS(); calM = null; OS.render(); }
document.addEventListener('click', e=>{
  if(OS.cur!=='denik') return;
  const n = e.target.closest('[data-dn]'); if(n){ go(+n.dataset.dn); return; }
  const c = e.target.closest('[data-cd]'); if(c){ date = c.dataset.cd; calM = null; OS.render(); scrollTo({top:0,behavior:'smooth'}); return; }
  const m = e.target.closest('[data-cm]'); if(m){ const b = calM || pd(date.slice(0,7)+'-01'); calM = new Date(b.getFullYear(), b.getMonth()+(+m.dataset.cm), 1); const a = document.querySelector('.cal'); if(a) a.outerHTML = cal(); return; }
  if(e.target.closest('[data-focus]')) openFocus();
});
/* přejíždění prstem mezi dny */
let tx = null;
document.addEventListener('touchstart', e=>{ if(OS.cur!=='denik' || e.target.closest('textarea,input,.cal,.focus') || e.touches.length!==1) { tx = null; return; } tx = [e.touches[0].clientX, e.touches[0].clientY]; }, {passive:true});
document.addEventListener('touchend', e=>{ if(!tx) return; const t = e.changedTouches[0], dx = t.clientX-tx[0], dy = t.clientY-tx[1]; tx = null; if(Math.abs(dx)>70 && Math.abs(dy)<45) go(dx<0 ? 1 : -1); }, {passive:true});
/* režim psaní */
function openFocus(){ if(!OS.V) return; $('#fDateL').textContent = longDate(pd(date)); $('#fBody').innerHTML = editor(date); $('#focus').classList.add('on'); document.body.style.overflow = 'hidden'; setTimeout(()=>{ const t = $('#fBody .jt'); if(t){ t.focus(); t.setSelectionRange(t.value.length, t.value.length); } }, 50); }
function closeFocus(){ $('#focus').classList.remove('on'); $('#fBody').innerHTML = ''; document.body.style.overflow = ''; OS.render(); }
$('#fDone').addEventListener('click', closeFocus);
document.addEventListener('keydown', e=>{ if(e.key==='Escape' && $('#focus').classList.contains('on')) closeFocus(); });

const api = {render, editor, entry, question, setDate:d=>{ date = d; calM = null; }, openFocus};
OS.mods.denik = api;
return api;
})();
