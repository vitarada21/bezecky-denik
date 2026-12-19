/* Dnes – hlavní obrazovka: dnešní trénink a objem týdne, zápis do deníku, rychlá poznámka. */
OS.dnes = (() => {
const {esc, nf, ymd, mon, todayS, longDate} = OS;
function greet(){ const h = new Date().getHours(); return h<5 ? 'Dobrou noc' : h<10 ? 'Dobré ráno' : h<18 ? 'Dobrý den' : 'Dobrý večer'; }
function render(v){
  const B = OS.beh, t = todayS(), now = new Date();
  const week = B.runsIn(mon(now)), s = B.stats(week), today = week.filter(r=>r.date===t), ri = B.raceInfo();
  const next = [...OS.runs.values()].filter(r=>r.date>t && !B.isDone(r)).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const pct = s.plan ? Math.min(100, s.done/s.plan*100) : 0;
  const trenink = `<section class="tcard" style="--mc:var(--c-beh)"><div class="hd"><h2>Dnešní trénink</h2><button type="button" data-go="treninky">Celý týden</button></div>
    ${today.length ? today.map(r=>B.runRow(r,'trow')).join('') : '<p class="mut" style="margin:0 0 10px">Dnes nemáš naplánovaný trénink.'+(next?' Další: '+esc(next.plannedText||'trénink')+' ('+OS.DNY[OS.pd(next.date).getDay()]+')':'')+'</p>'}
    <button type="button" data-addrun style="margin-top:4px">+ Zapsat trénink na dnešek</button>
    <div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;margin-top:16px">
      <div><h3 style="font-family:Barlow,sans-serif;font-size:15px;color:var(--mut);font-weight:600">Objem týdne</h3><div class="num">${nf(s.done)} <small>/ ${nf(s.plan)} km</small></div><div class="bar"><i style="background:var(--track);width:${pct}%"></i></div></div>
      <div><h3 style="font-family:Barlow,sans-serif;font-size:15px;color:var(--mut);font-weight:600">Intenzita 80/20</h3><div class="num">${s.hp==null?'–':Math.round(100-s.hp)+' / '+Math.round(s.hp)} <small>%</small></div><div class="bar"><i style="background:var(--z2);width:${s.hp==null?0:100-s.hp}%"></i><i style="background:var(--z5);width:${s.hp==null?0:s.hp}%"></i><span class="mark" style="left:80%"></span></div></div>
    </div></section>`;
  const denik = `<section class="tcard" style="--mc:var(--c-denik)"><div class="hd"><h2>Deník</h2><button type="button" data-go="denik">Celý deník</button></div>
    ${OS.V ? OS.denik.editor(t, true) : '<p class="q">'+esc(OS.denik.question(t))+'</p><button type="button" class="pri" data-unlock>Odemknout a psát</button>'}</section>`;
  const pozn = `<section class="tcard" style="--mc:var(--c-pozn)"><div class="hd"><h2>Poznámky</h2><button type="button" data-go="poznamky">Všechny</button></div>
    ${OS.V ? `<form class="qn" data-qnf><input class="inp" data-qn placeholder="Rychlá poznámka… (Enter uloží)" aria-label="Rychlá poznámka"><button type="submit" class="pri">Uložit</button></form>
      <ul class="nl">${OS.pozn.recent(5).map(n=>'<li><button type="button" data-nid="'+esc(n.id)+'"><b>'+esc(OS.pozn.titleOf(n))+'</b><span>'+[n.inbox?'K roztřídění':'', (n.tags||[]).map(x=>'#'+esc(x)).join(' ')].filter(Boolean).join(' · ')+'</span></button></li>').join('') || '<li class="mut" style="padding:10px 0;border-top:1px solid var(--line)">Zatím žádné poznámky.</li>'}</ul>`
      : '<p class="mut">Poznámky jsou zamčené.</p><button type="button" class="pri" data-unlock>Odemknout</button>'}</section>`;
  v.innerHTML = `<header class="band" style="--mc:var(--c-dnes)"><div class="wrap"><div><p class="kick">${greet()}</p><h1>${esc(longDate(now))}</h1>${ri?'<p>'+esc(ri.text)+'</p>':''}</div>
    ${ri && ri.days>=0 ? '<div class="big">'+ri.html+'</div>' : ''}</div></header>
    <div class="wrap today"><div class="col">${trenink}${denik}</div><div class="col">${pozn}</div></div>`;
}
document.addEventListener('click', e=>{ if(e.target.closest('[data-addrun]')) OS.beh.openEd(null, todayS()); });
const api = {render};
OS.mods.dnes = api;
return api;
})();
