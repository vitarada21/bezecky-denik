/* Dnes – hlavní obrazovka: pás týdne, dnešní trénink, deník, poznámky, cíle a nedělní revize.
   Pořadí karet se mění podle denní doby: ráno trénink, večer deník. */
OS.dnes = (() => {
const {esc, nf, ymd, pd, addD, mon, todayS, longDate, DNY} = OS;
const DN = ['Po','Út','St','Čt','Pá','So','Ne'];
function greet(h){ return h<5 ? 'Dobrou noc' : h<10 ? 'Dobré ráno' : h<18 ? 'Dobrý den' : 'Dobrý večer'; }
function weekStrip(){
  const B = OS.beh, m = mon(new Date()), t = todayS();
  return '<div class="weekstrip">'+[0,1,2,3,4,5,6].map(i=>{ const d = ymd(addD(m,i)), rs = [...OS.runs.values()].filter(r=>r.date===d);
    const gym = OS.gym.inRange(d,d).length, done = rs.some(B.isDone), plan = rs.length && !done, jr = OS.V && OS.V.journal[d] && (OS.V.journal[d].text||'').trim();
    return '<button type="button" class="wd'+(d===t?' tdy':'')+(d>t?' fut':'')+'" data-day="'+d+'" aria-label="'+esc(longDate(pd(d)))+'"><span>'+DN[i]+'</span><b>'+pd(d).getDate()+'</b><span class="dots">'+(done?'<i class="dr"></i>':plan?'<i class="dp"></i>':'')+(gym?'<i class="dg"></i>':'')+(jr?'<i class="dj"></i>':'')+'</span></button>'; }).join('')+'</div>';
}
function cards(){
  const B = OS.beh, t = todayS(), now = new Date();
  const week = B.runsIn(mon(now)), s = B.stats(week), today = week.filter(r=>r.date===t);
  const next = [...OS.runs.values()].filter(r=>r.date>t && !B.isDone(r)).sort((a,b)=>a.date.localeCompare(b.date))[0];
  const pct = s.plan ? Math.min(100, s.done/s.plan*100) : 0;
  const c = {};
  c.trenink = `<section class="tcard hero" style="--mc:var(--c-beh)"><div class="hd"><h2>Dnešní trénink</h2><button type="button" data-go="treninky">Celý týden →</button></div>
    ${today.length ? today.map(r=>B.runRow(r,'trow')).join('') : '<p style="margin:0 0 12px;color:rgba(255,255,255,.9)">Dnes nemáš naplánovaný trénink.'+(next?' Další: '+esc(next.plannedText||'trénink')+' ('+DNY[pd(next.date).getDay()]+').':'')+'</p>'}
    <button type="button" data-addrun>+ Zapsat trénink na dnešek</button>
    <div class="mini2"><div><h3>Objem týdne</h3><div class="num">${nf(s.done)} <small>/ ${nf(s.plan)} km</small></div><div class="bar"><i style="background:#fff;width:${pct}%"></i></div></div>
    <div><h3>Intenzita 80/20</h3><div class="num">${s.hp==null?'–':Math.round(100-s.hp)+'/'+Math.round(s.hp)} <small>%</small></div><div class="bar"><i style="background:rgba(255,255,255,.95);width:${s.hp==null?0:100-s.hp}%"></i><i style="background:rgba(255,255,255,.45);width:${s.hp==null?0:s.hp}%"></i><span class="mark" style="left:80%"></span></div></div></div></section>`;
  c.denik = `<section class="tcard" style="--mc:var(--c-denik)"><div class="hd"><h2>Deník</h2><button type="button" data-go="denik">Celý deník →</button></div>
    ${OS.V ? OS.denik.editor(t, true) : '<p class="q">'+esc(OS.denik.question(t))+'</p><button type="button" class="pri" data-unlock>Odemknout a psát</button>'}</section>`;
  c.pozn = `<section class="tcard" style="--mc:var(--c-pozn)"><div class="hd"><h2>Poznámky</h2><button type="button" data-go="poznamky">Všechny →</button></div>
    ${OS.V ? `<form class="qn" data-qnf><input class="inp" data-qn placeholder="Rychlá poznámka… (Enter uloží)" aria-label="Rychlá poznámka"><button type="submit" class="pri">Uložit</button></form>
      <ul class="nl">${OS.pozn.recent(5).map(n=>'<li><button type="button" data-nid="'+esc(n.id)+'"><b>'+esc(OS.pozn.titleOf(n))+'</b><span>'+[n.inbox?'K roztřídění':'', (n.tags||[]).map(x=>'#'+esc(x)).join(' ')].filter(Boolean).join(' · ')+'</span></button></li>').join('') || '<li class="mut" style="padding:10px 0;border-top:1px solid var(--line)">Zatím žádné poznámky.</li>'}</ul>`
      : '<p class="mut">Poznámky jsou zamčené.</p><button type="button" class="pri" data-unlock>Odemknout</button>'}</section>`;
  const P = OS.V && OS.plan.P, gs = P ? OS.plan.active().filter(g=>g.title) : [];
  c.cile = OS.V ? `<section class="tcard" style="--mc:var(--c-plan)"><div class="hd"><h2>Cíle roku</h2><button type="button" data-go="plan">Plán →</button></div>
    ${gs.length ? '<div class="gl">'+gs.slice(0,5).map(g=>{ const p = OS.plan.progress(g), lbl = OS.plan.progressText(g); return '<div class="g"><b>'+esc(g.title)+'</b>'+(p!=null?'<div class="bar" style="margin-top:6px"><i style="background:var(--c-plan);width:'+p*100+'%"></i></div>':'')+'<span>'+esc(lbl)+(g.src?' · <span class="auto">z dat</span>':'')+'</span></div>'; }).join('')+'</div>'
      : '<p class="mut" style="margin:0 0 10px">Zatím nemáš nastavené cíle.</p><button type="button" data-go="plan" data-sub="pruvodce">Projít průvodce plánem</button>'}</section>` : '';
  const wk = OS.plan.wKey ? OS.plan.wKey(OS.plan.curWeek()) : '', rv = OS.V && OS.V.reviews && OS.V.reviews[wk], dow = now.getDay();
  c.rev = OS.V && gs.length ? `<section class="tcard" style="--mc:var(--c-plan)"><div class="hd"><h2>Týdenní revize</h2><span class="mut" style="font-size:13px">${rv&&rv.complete?'hotovo ✓':dow===0||dow===6?'tento víkend':'v neděli'}</span></div>
    <p class="mut" style="margin:0 0 12px">15 minut: tréninky, deník, poznámky k roztřídění a kroky na příští týden na jednom místě.</p><button type="button" class="${dow===0&&!(rv&&rv.complete)?'pri':''}" data-weekrev>Otevřít revizi</button></section>` : '';
  return c;
}
function render(v){
  const now = new Date(), h = now.getHours(), ri = OS.beh.raceInfo(), s = OS.beh.stats(OS.beh.runsIn(mon(now)));
  const c = cards();
  const order = h<12 ? [['trenink','cile'],['denik','pozn','rev']] : h>=18 ? [['denik','trenink'],['pozn','cile','rev']] : [['trenink','denik'],['pozn','cile','rev']];
  const streak = OS.V ? (()=>{ let n = 0, d = new Date(); if(!((OS.V.journal[ymd(d)]||{}).text||'').trim()) d = addD(d,-1); while(((OS.V.journal[ymd(d)]||{}).text||'').trim()){ n++; d = addD(d,-1); } return n; })() : null;
  v.innerHTML = `<header class="band" style="--mc:var(--c-dnes)"><div class="wrap"><div><p class="kick">${greet(h)}</p><h1>${esc(longDate(now))}</h1>${ri?'<p>'+esc(ri.text)+'</p>':''}</div>
    <div class="stats">${ri&&ri.days>=0?'<div class="stat"><span>Do závodu</span><b>'+ri.days+' <small>dní</small></b></div>':''}<div class="stat"><span>Týden</span><b>${nf(s.done)} <small>km</small></b></div>${streak!=null?'<div class="stat"><span>Deník v řadě</span><b>'+streak+' <small>dní</small></b></div>':''}</div></div></header>
    ${OS.gym.banner()}${OS.strava ? OS.strava.banner() : ''}<div class="wrap">${weekStrip()}</div>
    <div class="wrap today">${order.map(col=>'<div class="col">'+col.map(k=>c[k]).join('')+'</div>').join('')}</div>`;
}
document.addEventListener('click', e=>{
  if(e.target.closest('[data-addrun]')) OS.beh.openEd(null, todayS());
  const d = e.target.closest('.wd[data-day]'); if(d && OS.rok) OS.rok.openDay(d.dataset.day);
  if(e.target.closest('[data-weekrev]')) OS.plan.openWeekReview();
});
const api = {render};
OS.mods.dnes = api;
return api;
})();
