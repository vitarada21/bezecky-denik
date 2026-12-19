/* Deník – každý den jedna otázka a volný text. Data jsou v šifrovaném trezoru. */
OS.denik = (() => {
const {esc, ymd, pd, addD, todayS, longDate, fold, MES1} = OS;
let date = todayS(), calM = null, query = '';
const entry = d => (OS.V && OS.V.journal[d]) || null;
const words = t => (String(t||'').trim().match(/\S+/g)||[]).length;
const question = d => window.otazkaDne(pd(d));

/* Editor zápisu – použitý i na obrazovce Dnes */
function editor(d, compact){
  const e = entry(d), q = (e && e.q) || question(d), t = e ? e.text||'' : '';
  return `<p class="q">${esc(q)}</p><textarea class="jt" data-jd="${d}" placeholder="Piš, co tě napadá. Otázky se držet nemusíš." aria-label="Zápis do deníku">${esc(t)}</textarea>
  <div class="jmeta"><span data-jw="${d}">${words(t)} slov</span><span data-js="${d}">${e&&e.updated?'Uloženo':''}</span></div>`;
}
document.addEventListener('input', e=>{
  const t = e.target.closest('[data-jd]'); if(!t || !OS.V) return;
  const d = t.dataset.jd, old = entry(d);
  OS.V.journal[d] = {q:(old&&old.q)||question(d), text:t.value, updated:Date.now()};
  OS.vaultChanged();
  document.querySelectorAll('[data-jw="'+d+'"]').forEach(x=>x.textContent = words(t.value)+' slov');
  document.querySelectorAll('[data-js="'+d+'"]').forEach(x=>x.textContent = 'Uloženo');
  const c = document.querySelector('.cg button[data-cd="'+d+'"]'); if(c) c.classList.toggle('has', !!t.value.trim());
});

function cal(){
  const m = calM || pd(date.slice(0,7)+'-01'), y = m.getFullYear(), mo = m.getMonth();
  const first = new Date(y,mo,1), off = (first.getDay()+6)%7, n = new Date(y,mo+1,0).getDate(), t = todayS();
  let cells = ['Po','Út','St','Čt','Pá','So','Ne'].map(x=>'<span>'+x+'</span>').join('');
  for(let i=0;i<off;i++) cells += '<i></i>';
  for(let i=1;i<=n;i++){ const d = ymd(new Date(y,mo,i)), e = entry(d);
    cells += '<button type="button" data-cd="'+d+'" class="'+[(e&&e.text&&e.text.trim())?'has':'', d===date?'sel':'', d===t?'tdy':'', d>t?'fut':''].join(' ')+'" aria-label="'+esc(longDate(pd(d)))+'">'+i+'</button>'; }
  return `<div class="cal"><div class="ch"><button type="button" data-cm="-1" aria-label="Předchozí měsíc">‹</button><b>${MES1[mo]} ${y}</b><button type="button" data-cm="1" aria-label="Další měsíc">›</button></div><div class="cg">${cells}</div>
  <p class="hint" style="margin:10px 0 0">${countIn(y,mo)} zápisů v tomto měsíci · ${streak()} dní v řadě</p></div>`;
}
const countIn = (y,mo) => Object.entries(OS.V.journal).filter(([d,e])=>e.text&&e.text.trim()&&pd(d).getFullYear()===y&&pd(d).getMonth()===mo).length;
function streak(){ let n = 0, d = new Date(); if(!(entry(ymd(d))||{}).text) d = addD(d,-1); while(((entry(ymd(d))||{}).text||'').trim()){ n++; d = addD(d,-1); } return n; }
function hits(){
  if(!query.trim()) return '';
  const f = fold(query); const r = Object.entries(OS.V.journal).filter(([d,e])=>e.text && fold(e.text+' '+e.q).includes(f)).sort((a,b)=>b[0].localeCompare(a[0])).slice(0,30);
  return '<ul class="hits">'+(r.length ? r.map(([d,e])=>{ const i = fold(e.text).indexOf(f), s = Math.max(0,i-40); return '<li><button type="button" data-cd="'+d+'"><b>'+esc(longDate(pd(d)))+'</b>'+esc((s?'…':'')+e.text.slice(s, s+140))+'</button></li>'; }).join('') : '<li class="mut" style="padding:8px 0">Nic nenalezeno.</li>')+'</ul>';
}

function render(v){
  if(!OS.V){ v.innerHTML = `<header class="band" style="--mc:var(--c-denik)"><div class="wrap"><div><p class="kick">Deník</p><h1>${esc(longDate(pd(date)))}</h1></div></div></header>`+OS.lockCard('Deník'); return; }
  const dd = pd(date), t = todayS(), ago = ymd(new Date(dd.getFullYear()-1, dd.getMonth(), dd.getDate())), pe = entry(ago);
  v.innerHTML = `<header class="band" style="--mc:var(--c-denik)"><div class="wrap"><div><p class="kick">Deník · ${esc(window.OTAZKY_TEMATA[dd.getMonth()])}</p><h1>${esc(longDate(dd))}</h1>
   <div class="sub"><button type="button" data-dn="-1" aria-label="Předchozí den">‹ Předchozí</button>${date!==t?'<button type="button" data-dn="0">Dnes</button>':''}<button type="button" data-dn="1" aria-label="Další den">Další ›</button></div></div></div></header>
  <div class="wrap dk"><div>${editor(date)}${pe&&pe.text&&pe.text.trim()?`<div class="prev"><h3>Tento den před rokem</h3><p class="mut" style="margin:0;font-size:14px">${esc(pe.q||'')}</p><p>${esc(pe.text)}</p></div>`:''}</div>
  <aside>${cal()}<div class="srch"><label class="f">Hledat v deníku<input class="inp" type="search" id="jq" value="${esc(query)}" placeholder="slovo nebo jméno"></label><div id="jhits">${hits()}</div></div></aside></div>`;
  const q = v.querySelector('#jq'); q.oninput = ()=>{ query = q.value; v.querySelector('#jhits').innerHTML = hits(); };
}
document.addEventListener('click', e=>{
  if(OS.cur!=='denik') return;
  const n = e.target.closest('[data-dn]'); if(n){ const k = +n.dataset.dn; date = k ? ymd(addD(pd(date),k)) : todayS(); calM = null; OS.render(); return; }
  const c = e.target.closest('[data-cd]'); if(c){ date = c.dataset.cd; calM = null; OS.render(); scrollTo({top:0,behavior:'smooth'}); return; }
  const m = e.target.closest('[data-cm]'); if(m){ const b = calM || pd(date.slice(0,7)+'-01'); calM = new Date(b.getFullYear(), b.getMonth()+(+m.dataset.cm), 1); const a = document.querySelector('.cal'); if(a) a.outerHTML = cal(); }
});

const api = {render, editor, entry, question};
OS.mods.denik = api;
return api;
})();
