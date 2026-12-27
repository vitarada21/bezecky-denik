/* Plán roku – převzatý plánovač (průvodce, přehled, revize, souhrn). Data žijí v šifrovaném trezoru. */
OS.plan=(()=>{
const YEAR=2027;
const DOC_URL='https://claude.ai/artifact/1sWyw4vEjFeottDTjaKqEv';
const AREAS0=[['prace','Práce a kariéra'],['zdravi','Zdraví a sport'],['finance','Finance'],['vztahy','Vztahy a osobní rozvoj']];
const TYPES={vykon:['Výkonový','Konkrétní náročné číslo u věci, kterou už umíš.'],uceni:['Učební','U nové dovednosti: co se naučíš, např. 5 technik nebo 3 projekty.'],navyk:['Návykový','Frekvence, kterou udržíš, např. 3× týdně.'],otevreny:['Otevřený','„Uvidím, kam to dotáhnu“: měříš, ale bez hranice úspěch, nebo neúspěch.']};
const DAYS=['neděle','pondělí','úterý','středa','čtvrtek','pátek','sobota'];
const MONTHS=['leden','únor','březen','duben','květen','červen','červenec','srpen','září','říjen','listopad','prosinec'];
const STEPS=[
 ['Reflexe 2026','Skutečnost minulého roku je nejlepší ochrana před klamem plánování: vlastní čas systematicky podceňujeme.'],
 ['Hodnoty a směr','Cíle v souladu s hodnotami vedou k vytrvalejšímu úsilí a větší spokojenosti, když je splníš.'],
 ['Výběr cílů','Méně cílů znamená víc energie na každý. Vyber 3–5 hlavních, zbytek odlož vědomě.'],
 ['Formulace','Konkrétní cíle typu „začnu…“ se plní častěji než vágní cíle nebo cíle typu „přestanu…“.'],
 ['WOOP','Spojit představu výsledku s pojmenovanou překážkou a plánem zlepšuje plnění cílů víc než samotné snění.'],
 ['Čtvrtletí a týdny','Plány „když–pak“ patří k nejlépe doloženým technikám: v 94 testech měly na plnění cílů efekt d = 0,65.'],
 ['Premortem','Když si představíš, že plán už selhal, najdeš víc rizik, dokud se dají ošetřit.'],
 ['Systém revizí','Čím častěji sleduješ pokrok, tím spíš cíl splníš; nejvíc pomáhá zapisovat si ho.']
];
const uid=()=>Math.random().toString(36).slice(2,9);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));
const getP=(o,p)=>p.split('.').reduce((a,k)=>a==null?a:a[k],o);
const setP=(o,p,v)=>{const ks=p.split('.');let a=o;for(let i=0;i<ks.length-1;i++){if(a[ks[i]]==null||typeof a[ks[i]]!=='object')a[ks[i]]={};a=a[ks[i]]}a[ks.at(-1)]=v};
const num=v=>v===''||v==null||isNaN(+v)?null:+v;
const fmt=n=>(Math.round(n*10)/10).toLocaleString('cs-CZ');
const pad=n=>String(n).padStart(2,'0');
const $=id=>document.getElementById(id);

const newGoal=o=>Object.assign({id:uid(),cid:'',area:'prace',title:'',why:'',type:'vykon',metric:'',start:'',target:'',unit:'',due:`${YEAR}-12-31`,woop:{w:'',o:'',ob:'',p:''},q:['','','',''],acts:[{id:uid(),when:'',what:'',per:'',hrs:''}],status:'active'},o);
const blank=()=>({v:1,year:YEAR,_t:0,areas:AREAS0.map(([id,name])=>({id,name})),refl:{scores:{},good:{},bad:{},learned:'',keep:'',leave:'',overrun:50},values:['','','','',''],theme:'',bps:'',cands:[],goals:[],pre:[0,1,2].map(()=>({id:uid(),risk:'',guard:'',goal:''})),sys:{day:0,time:'19:00',capacity:'',partner:'',share:'',done:false}});
const migrate=x=>{x=clone(x||{});const b=blank();const o=Object.assign(b,x);o.refl=Object.assign(blank().refl,x.refl||{});o.sys=Object.assign(blank().sys,x.sys||{});o.values=(x.values||[]).concat(['','','','','']).slice(0,5);o.areas=x.areas&&x.areas.length?x.areas:b.areas;o.cands=x.cands||[];o.pre=x.pre||b.pre;
 o.goals=(x.goals||[]).map(g=>{const n=newGoal({});return Object.assign(n,g,{woop:Object.assign({w:'',o:'',ob:'',p:''},g.woop||{}),q:(g.q||[]).concat(['','','','']).slice(0,4),acts:g.acts||[]})});o._t=x._t||0;return o};

let P=blank(),R={},view='prehled',step=0,rt='w',rkey='',demo=null,root=null;

/* ---------- dates ---------- */
const isoWeek=d=>{const t=new Date(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate()));const day=t.getUTCDay()||7;t.setUTCDate(t.getUTCDate()+4-day);const y=t.getUTCFullYear();return{y,w:Math.ceil(((t-Date.UTC(y,0,1))/864e5+1)/7)}};
const wKey=w=>`w-${YEAR}-W${pad(w)}`;
const curWeek=()=>{const n=new Date();if(n<new Date(YEAR,0,4))return 1;if(n>=new Date(YEAR+1,0,3))return 52;return Math.min(52,isoWeek(n).w)};
const curMonth=()=>{const n=new Date();return n.getFullYear()<YEAR?1:n.getFullYear()>YEAR?12:n.getMonth()+1};
const curQ=()=>Math.ceil(curMonth()/3);
const monday=w=>{const j4=new Date(YEAR,0,4);const d=j4.getDay()||7;return new Date(YEAR,0,4-(d-1)+(w-1)*7)};
const dm=d=>`${d.getDate()}. ${d.getMonth()+1}.`;
const wLabel=w=>{const m=monday(w),s=new Date(m.getFullYear(),m.getMonth(),m.getDate()+6);return `Týden ${w} · ${dm(m)}–${dm(s)} ${s.getFullYear()}`};
const kLabel=k=>{const [t,,x]=k.split('-');if(t==='w')return wLabel(+x.slice(1));if(t==='m')return `Měsíc · ${MONTHS[+x-1]}`;if(t==='q')return `Čtvrtletí Q${x}`;return 'Roční reflexe'};
const keyOf=(t,i)=>t==='w'?wKey(i):t==='m'?`m-${YEAR}-${pad(i)}`:t==='q'?`q-${YEAR}-${i}`:`y-${YEAR}-0`;
const idxOf=k=>{const x=k.split('-')[2];return k[0]==='w'?+x.slice(1):+x};

/* ---------- derived ---------- */
const active=()=>P.goals.filter(g=>g.status!=='dropped');
const areaName=id=>(P.areas.find(a=>a.id===id)||{}).name||'';
const weekKeys=()=>Object.keys(R).filter(k=>k[0]==='w').sort();
const SRC={'':['Ručně (zapisuji v týdenní revizi)','',''],runs_w:['Tréninky: počet za týden','tréninky za týden','×/týden'],km_w:['Tréninky: km za týden','km za týden','km'],km_y:['Tréninky: km celkem za rok','naběháno za rok','km'],gym_w:['Posilovna: počet za týden','posilování za týden','×/týden'],jr_w:['Deník: zápisy za týden','zápisy do deníku za týden','×/týden']};
const wkStats=ws=>{const B=OS.beh;const rs=B.runsIn(ws).filter(B.isDone);let jr=0;for(let i=0;i<7;i++){const d=new Date(ws.getFullYear(),ws.getMonth(),ws.getDate()+i);const ds=d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());const e=OS.V&&OS.V.journal[ds];if(e&&(e.text||'').trim())jr++}const we=new Date(ws.getFullYear(),ws.getMonth(),ws.getDate()+6);const gym=OS.gym?OS.gym.inRange(OS.ymd(ws),OS.ymd(we)).length:0;return{gym_w:gym,runs_w:rs.length,km_w:rs.reduce((a,r)=>a+(r.actualKm||0),0),jr_w:jr}};
const thisMon=()=>{const n=new Date();const x=new Date(n.getFullYear(),n.getMonth(),n.getDate());x.setDate(x.getDate()-((x.getDay()+6)%7));return x};
function autoVal(g){if(!g.src||!OS.beh)return null;
 if(g.src==='km_y'){const B=OS.beh;const v=[...OS.runs.values()].filter(r=>B.isDone(r)&&r.date.startsWith(String(YEAR))).reduce((a,r)=>a+(r.actualKm||0),0);return{cur:v,avg:v,week:null}}
 const m=thisMon();const cur=wkStats(m)[g.src];const prev=[1,2,3,4].map(i=>{const w=new Date(m);w.setDate(w.getDate()-7*i);return wkStats(w)[g.src]});const has=prev.some(x=>x>0);
 const avg=has?prev.reduce((a,b)=>a+b,0)/4:cur;return{cur:avg,avg,week:cur}}
const metricLabel=g=>g.metric||(SRC[g.src]||[])[1]||'';
const unitLabel=g=>g.unit||(SRC[g.src]||[])[2]||'';
const currentOf=g=>{const a=autoVal(g);if(a)return Math.round(a.cur*10)/10;let v=null;for(const k of weekKeys()){const x=num(R[k]?.m?.[g.id]);if(x!=null)v=x}return v};
const progressText=g=>{const a=autoVal(g),c=currentOf(g),t=num(g.target);if(a&&a.week!=null)return `Tento týden ${fmt(a.week)} · Ø 4 týdny ${fmt(a.avg)}${t!=null?' z '+fmt(t):''} ${unitLabel(g)}`;if(c==null&&num(g.start)==null)return metricLabel(g)||'Bez ukazatele';return `${metricLabel(g)}: ${fmt(c??num(g.start)??0)}${t!=null?' → '+fmt(t):''} ${unitLabel(g)}`};
const progress=g=>{const s=num(g.start)??(g.src?0:null),t=num(g.target);if(s==null||t==null||s===t)return null;const c=currentOf(g)??s;return Math.max(0,Math.min(1,(c-s)/(t-s)))};
const adherence=g=>{let done=0,plan=0;for(const k of weekKeys()){const r=R[k];if(!r||!r.done)continue;for(const a of g.acts){const p=num(a.per);if(!p)continue;plan+=p;done+=Math.min(p,num(r.done[a.id])||0)}}return plan?done/plan:null};
const goalWeek=(g,k)=>{const r=R[k];return !!r&&!!r.done&&g.acts.some(a=>(num(r.done[a.id])||0)>0)};
const stepDone=()=>{const g=active();return[
 Object.keys(P.refl.scores).length>0,
 !!(P.theme||P.values.some(v=>v)),
 g.length>0,
 g.length>0&&g.every(x=>x.title&&(x.metric||x.type==='otevreny')),
 g.length>0&&g.every(x=>x.woop.ob&&x.woop.p),
 g.length>0&&g.every(x=>x.acts.some(a=>a.what)),
 P.pre.some(r=>r.risk),
 !!P.sys.done]};
const AVOID=/(^|\s)(přesta|nebud|omez|zbav|vyhn|vyhýb|nejí|nepi|nepí|nekou|nekup|skonč|odbour)/i;
const VAGUE=/(^|\s)(víc|více|lépe|líp|méně|míň|zlepš)/i;
const goalHint=g=>{const t=g.title.trim();if(!t)return '';
 if(AVOID.test(t))return '<span class="warn">Zní to jako vyhýbavý cíl. Přepiš ho na „začnu…“ nebo „budu…“: místo „přestanu jíst sladké“ třeba „k obědu sním ovoce“.</span>';
 if(VAGUE.test(t)&&!/\d/.test(t)&&!g.metric)return '<span class="warn">Formulace je vágní. Upřesni: kolik, jak často, do kdy?</span>';
 if(!g.metric&&g.type!=='otevreny')return '<span class="warn">Doplň ukazatel, podle kterého poznáš pokrok.</span>';
 return '<span class="ok">Formulace je konkrétní a přibližovací.</span>'};
const capCalc=()=>{const planned=active().reduce((s,g)=>s+g.acts.reduce((t,a)=>t+(num(a.hrs)||0),0),0);const over=num(P.refl.overrun)??0;const real=planned*(1+over/100);const cap=num(P.sys.capacity);
 let msg='Zadej, kolik hodin týdně máš na cíle, a uvidíš, jestli se plán vejde.',cls='mute';
 if(cap!=null&&planned>0){if(real>cap){msg=`Plán se nevejde: s rezervou potřebuješ ${fmt(real)} h, máš ${fmt(cap)} h. Uber akce nebo odlož jeden cíl.`;cls='warn'}else{msg=`Plán se vejde, zbývá ${fmt(cap-real)} h týdně rezervy.`;cls='ok'}}
 return{planned,over,real,msg,cls}};

/* ---------- field helpers ---------- */
const inp=(k,ph='',type='text',extra='')=>`<input type="${type}" data-k="${k}" value="${esc(getP(P,k)??'')}" placeholder="${esc(ph)}" ${extra}>`;
const ta=(k,ph='',rows=3)=>`<textarea data-k="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(getP(P,k)??'')}</textarea>`;
const seg=(k,opts,attr='data-k')=>{const cur=attr==='data-k'?getP(P,k):getP(R,k);return `<div class="pseg" role="group">${opts.map(([v,l])=>`<button type="button" data-a="seg" ${attr}="${k}" data-v="${v}" class="${cur===v?'on':''}" aria-pressed="${cur===v}">${l}</button>`).join('')}</div>`};
const score=(k,attr='data-k')=>{const v=attr==='data-k'?getP(P,k):getP(R,k);return `<div class="score"><input type="range" min="1" max="10" step="1" ${attr}="${k}" data-t="n" value="${v||5}" aria-label="Hodnocení 1 až 10"><output>${v||'–'}</output></div>`};
const rta=(k,ph='',rows=2)=>`<textarea data-r="${k}" rows="${rows}" placeholder="${esc(ph)}">${esc(getP(R,k)??'')}</textarea>`;
const empty=(t,s)=>`<div class="box"><p><b>${t}</b></p><p class="mute">${s}</p><button class="ghost" data-a="step" data-i="2">Přejít na výběr cílů</button> <button class="ghost" data-a="addGoal">+ Přidat cíl rovnou</button></div>`;
const goalOpts=sel=>`<option value="">Celého plánu</option>`+P.goals.map(g=>`<option value="${g.id}"${sel===g.id?' selected':''}>${esc(g.title||'Cíl bez názvu')}</option>`).join('');

/* ---------- wizard ---------- */
const candRow=c=>{const i=P.cands.indexOf(c),k='cands.'+i;return `<div class="cand${c.chosen?' chosen':''}">
<input data-k="${k}.text" value="${esc(c.text)}" placeholder="Např. uběhnout půlmaraton" aria-label="Nápad na cíl">
<div class="q2"><span class="mute">Proč to chci?</span><br>${seg(k+'.why',[['chci','Chci'],['mel','Měl bych']])}</div>
<label class="q2"><span class="mute">Dopad 1–5</span><select data-k="${k}.impact" data-t="n">${[1,2,3,4,5].map(x=>`<option value="${x}"${+c.impact===x?' selected':''}>${x}</option>`).join('')}</select></label>
<label class="q2 pchk"><input type="checkbox" data-k="${k}.cap"${c.cap?' checked':''}> Mám na to čas</label>
<button type="button" class="tog${c.chosen?' on':''}" data-a="choose" data-i="${i}" aria-pressed="${!!c.chosen}">${c.chosen?'Hlavní cíl ✓':'Vybrat'}</button>
<button type="button" class="x" data-a="delCand" data-i="${i}" aria-label="Smazat nápad">×</button>
${c.chosen&&c.why==='mel'?'<p class="hint warn">Tenhle cíl chceš hlavně z povinnosti. Najdi v něm vlastní důvod, nebo ho odlož.</p>':''}${c.chosen&&c.cap===false?'<p class="hint warn">Na tenhle cíl nemáš čas. Co kvůli němu přestaneš dělat?</p>':''}</div>`};
const goalForm=(g,i)=>{const k='goals.'+i;return `<div class="box"><div class="row sp"><select data-k="${k}.area" aria-label="Oblast" style="max-width:280px;margin:0">${P.areas.map(a=>`<option value="${a.id}"${g.area===a.id?' selected':''}>${esc(a.name)}</option>`).join('')}</select><button type="button" class="link" data-a="delGoal" data-i="${i}">Odebrat cíl</button></div>
<label>Cíl${inp(k+'.title','Např. Budu běhat 3× týdně a v září poběžím půlmaraton','text','class="pbig"')}</label><p class="hint" id="h-${g.id}">${goalHint(g)}</p>
<label>Proč to chci, vlastními slovy${ta(k+'.why','Co mi splnění dá? Ke které hodnotě se váže?',2)}</label>
<div class="plab">Typ cíle</div>${seg(k+'.type',Object.entries(TYPES).map(([v,[l]])=>[v,l]))}<p class="hint mute">${TYPES[g.type]?.[1]||''}</p>
<div class="g4"><label>Ukazatel${inp(k+'.metric','Např. běhy za týden')}</label><label>Výchozí stav${inp(k+'.start','0','number','data-t="n"')}</label><label>Cílová hodnota${inp(k+'.target','3','number','data-t="n"')}</label><label>Jednotka${inp(k+'.unit','×/týden')}</label></div>
<label style="max-width:420px">Zdroj pokroku<select data-k="${k}.src">${Object.entries(SRC).map(([v,[l]])=>`<option value="${v}"${(g.src||'')===v?' selected':''}>${l}</option>`).join('')}</select></label>${g.src?`<p class="hint">Pokrok se počítá sám z ${g.src==='jr_w'?'deníku':'tréninků'}${g.src!=='km_y'?' jako průměr posledních 4 týdnů':''}. Teď: ${esc(progressText(g))}</p>`:''}
<label class="w12">Termín${inp(k+'.due','','date',`min="${YEAR}-01-01" max="${YEAR}-12-31"`)}</label></div>`};
const actRow=(i,j)=>{const k=`goals.${i}.acts.${j}`;return `<div class="act"><label>Když (kdy a kde)${inp(k+'.when','V pondělí, středu a pátek v 17:30 po příchodu domů')}</label><label>pak udělám${inp(k+'.what','obléknu se a jdu běhat')}</label><label>× týdně${inp(k+'.per','3','number','min="1" max="21" data-t="n"')}</label><label>h týdně${inp(k+'.hrs','2','number','min="0" step="0.5" data-t="n"')}</label><button type="button" class="x" data-a="delAct" data-i="${i}" data-j="${j}" aria-label="Smazat akci">×</button></div>`};

const STEP_R=[
()=>`<p class="lead">Ohodnoť rok 2026 v každé oblasti na škále 1–10 a zapiš, co fungovalo a co ne. Piš krátce a konkrétně, hlavně proč.</p>
${P.areas.map(a=>`<div class="box"><div class="row sp"><h3>${esc(a.name)}</h3>${score('refl.scores.'+a.id)}</div><div class="g2"><label>Co se povedlo a proč${ta('refl.good.'+a.id,'Např. pravidelné tréninky díky pevnému času ráno',2)}</label><label>Co nevyšlo a proč${ta('refl.bad.'+a.id,'Např. kurz jsem nedokončil, neměl jsem na něj pevný čas',2)}</label></div>${a.custom?`<button type="button" class="link" data-a="delArea" data-id="${a.id}">Odebrat oblast</button>`:''}</div>`).join('')}
<div class="addarea"><label style="flex:1">Chceš přidat oblast?<input id="newArea" placeholder="Např. Bydlení, Koníčky"></label><button type="button" class="ghost" data-a="addArea">Přidat</button></div>
<div class="box"><label>Co jsem se v roce 2026 naučil?${ta('refl.learned','',2)}</label><div class="g2"><label>Co si beru do roku 2027${ta('refl.keep','',2)}</label><label>Co nechávám v roce 2026${ta('refl.leave','',2)}</label></div>
<label>O kolik déle ti v roce 2026 trvaly věci oproti plánu? <span class="mute">Odhad v procentech. V kroku 6 se použije jako rezerva; studenti v klasické studii psali diplomku o 64 % déle, než čekali.</span></label><div class="row">${inp('refl.overrun','50','number','min="0" max="300" data-t="n" class="w6"')}<span>%</span></div></div>`,

()=>`<p class="lead">Hodnoty jsou filtr pro výběr cílů. Napiš 3–5 slov nebo krátkých frází, podle kterých chceš žít.</p>
<div class="vals">${P.values.map((v,i)=>inp('values.'+i,['Zdraví','Rodina','Růst','Svoboda','Poctivost'][i],'text',`aria-label="Hodnota ${i+1}"`)).join('')}</div>
<div class="box"><label>Jaký má být rok 2027? Jedna věta.${inp('theme','Např. Rok, kdy dělám méně věcí, ale pořádně')}</label></div>
<details class="box"${P.bps?' open':''}><summary>Volitelně: nejlepší možné já (15 minut)</summary><p class="mute">Představ si 31. prosinec 2027. Díky poctivé práci šlo všechno tak dobře, jak jen mohlo. Popiš, jak vypadá tvůj život v každé oblasti. Samotná představa úsilí nezvýší, proto v kroku 5 postavíš vedle ní překážky.</p>${ta('bps','Je 31. prosince 2027 a…',8)}</details>`,

()=>{const n=active().length;return `<p class="lead">Nejdřív v každé oblasti sepiš všechny nápady bez cenzury. U každého pak odpověz na tři otázky a vyber 3–5 hlavních cílů.</p>
<div class="counter${n>5?' warn':''}">Vybráno <b>${n}</b> hlavních cílů · doporučeno 3–5${n>5?' · zvaž, který odložit':''}</div>
${P.areas.map(a=>{const cs=P.cands.filter(c=>c.area===a.id);const dg=P.goals.filter(g=>!g.cid&&g.area===a.id&&g.status!=='dropped');return `<div class="box"><h3>${esc(a.name)}</h3>${dg.map(g=>`<p style="margin:10px 0"><b>${esc(g.title||'Cíl bez názvu')}</b> <span class="mute">· hlavní cíl přidaný přímo</span></p>`).join('')}${cs.length?cs.map(candRow).join(''):dg.length?'':'<p class="mute">Zatím žádný nápad.</p>'}<button type="button" class="ghost sm" data-a="addCand" data-area="${a.id}">+ Přidat nápad</button></div>`}).join('')}
${laterList()}`},

()=>active().length?`<p class="lead">Přepiš každý cíl tak, aby zněl jako „začnu…“ nebo „budu…“, a doplň ukazatel a termín. Typ cíle určuje, jak ho budeš měřit.</p>${P.goals.map((g,i)=>g.status==='dropped'?'':goalForm(g,i)).join('')}<button type="button" class="ghost" data-a="addGoal">+ Přidat cíl</button>`:empty('Zatím nemáš vybraný žádný cíl.','Vrať se ke kroku 3, nebo přidej cíl rovnou.'),

()=>active().length?`<p class="lead">U každého cíle si krátce představ nejlepší výsledek. Pak pojmenuj hlavní <b>vnitřní</b> překážku (únava, odkládání, telefon) a napiš na ni plán „když–pak“.</p>${P.goals.map((g,i)=>{if(g.status==='dropped')return '';const k=`goals.${i}.woop`;return `<div class="box"><h3>${esc(g.title||'Cíl bez názvu')}</h3><div class="woop">
<label><span class="wl2">Přání</span>${ta(k+'.w','Co přesně chceš v roce 2027?',2)}</label>
<label><span class="wl2">Nejlepší výsledek</span>${ta(k+'.o','Co bude nejlepší na tom, až to splníš?',2)}</label>
<label><span class="wl2">Hlavní vnitřní překážka</span>${ta(k+'.ob','Co ve mně samotném mi nejspíš zabrání?',2)}</label>
<label><span class="wl2">Plán</span>${ta(k+'.p','Když nastane [překážka], pak udělám [konkrétní krok].',2)}</label></div></div>`}).join('')}`:empty('Nejdřív si vyber cíle.','WOOP se dělá pro každý hlavní cíl zvlášť.'),

()=>{if(!active().length)return empty('Nejdřív si vyber cíle.','Rozpad na čtvrtletí a týdny se dělá pro každý hlavní cíl.');const c=capCalc();return `<p class="lead">Rozděl každý cíl na čtvrtletní milníky a 1–2 týdenní akce ve tvaru „když–pak“: kdy a kde, co přesně uděláš.</p>
${P.goals.map((g,i)=>g.status==='dropped'?'':`<div class="box"><h3>${esc(g.title||'Cíl bez názvu')}</h3><div class="plab">Čtvrtletní milníky</div><div class="g4">${[0,1,2,3].map(q=>`<label>Q${q+1}${inp(`goals.${i}.q.${q}`,q===0?'Např. pravidelně 3× týdně':'')}</label>`).join('')}</div>
<div class="plab">Týdenní akce</div>${g.acts.map((a,j)=>actRow(i,j)).join('')}<button type="button" class="ghost sm" data-a="addAct" data-i="${i}" style="margin-top:10px">+ Přidat akci</button></div>`).join('')}
<div class="box"><h3>Kapacitní kontrola</h3><p class="mute">Vlastní čas podceňujeme, proto se plán násobí tvou skutečnou odchylkou z roku 2026 (krok 1).</p><div class="g3" style="align-items:end"><label>Kolik hodin týdně máš reálně na své cíle?${inp('sys.capacity','8','number','min="0" step="0.5" data-t="n"')}</label><div><span class="mute">Naplánováno</span><br><b id="capPlan" style="font-size:28px">${fmt(c.planned)} h</b></div><div><span class="mute" id="capOverL">S rezervou ${c.over} %</span><br><b id="capReal" style="font-size:28px">${fmt(c.real)} h</b></div></div><p id="capMsg" class="hint ${c.cls}">${c.msg}</p></div>`},

()=>`<p class="lead">Je 31. prosince 2027 a tvůj plán selhal. Proč? Napiš nejpravděpodobnější důvody a ke každému pojistku, kterou zapracuješ do plánu.</p>
${P.pre.map((r,i)=>`<div class="box pre"><label>Proč to selhalo${ta(`pre.${i}.risk`,'Např. v létě jsem kvůli práci vypustil tréninky a už se k nim nevrátil',2)}</label><label>Pojistka${ta(`pre.${i}.guard`,'Např. letní plán se 2 kratšími tréninky; restart 1. září',2)}</label><label>Týká se<select data-k="pre.${i}.goal">${goalOpts(r.goal)}</select></label><button type="button" class="x" data-a="delPre" data-i="${i}" aria-label="Smazat riziko">×</button></div>`).join('')}<button type="button" class="ghost" data-a="addPre">+ Přidat riziko</button>`,

()=>`<p class="lead">Revize jsou motor celého plánu. Naplánuj si je hned do kalendáře, ať na ně nemusíš myslet.</p>
<div class="box"><div class="g3"><label>Den týdenního check-inu<select data-k="sys.day" data-t="n">${DAYS.map((d,i)=>`<option value="${i}"${+P.sys.day===i?' selected':''}>${d}</option>`).join('')}</select></label><label>Čas${inp('sys.time','','time')}</label></div>
<ul class="cad"><li><b>Týdně</b>, 15 minut: co jsem udělal, kde jsem uvízl, malé vítězství, kroky na příští týden.</li><li><b>Měsíčně</b>, poslední den v měsíci, 30 minut: vývoj ukazatelů a spokojenost v oblastech.</li><li><b>Čtvrtletně</b> 31. 3., 30. 6. a 30. 9., 60–90 minut: co se stalo, proč, co jinak; u každého cíle pokračovat, upravit, nebo pustit.</li><li><b>Ročně</b> 31. 12. 2027: reflexe a podklad pro rok 2028.</li></ul>
<div class="row"><button type="button" class="pri" data-a="ics">Stáhnout revize do kalendáře (.ics)</button><span class="mute" id="icsMsg"></span></div></div>
<div class="box"><label>S kým budeš sdílet pokrok? <span class="mute">Nepovinné. Sdílej čísla a pokrok, ne velká prohlášení: oznámení záměru může dát předčasný pocit splnění.</span>${inp('sys.partner','Např. kamarád, se kterým běhám')}</label><label>Co a jak často mu pošleš${inp('sys.share','Např. každou neděli počet tréninků')}</label></div>`
];
const laterList=()=>{const l=P.cands.filter(c=>!c.chosen&&c.text.trim());const d=P.goals.filter(g=>g.status==='dropped');if(!l.length&&!d.length)return '';return `<div class="box later"><h3>Teď ne</h3><p class="mute">Nápady, které jsi vědomě odložil. Vrátíš se k nim při čtvrtletní revizi.</p><ul>${l.map(c=>`<li>${esc(c.text)} <span class="mute">· ${esc(areaName(c.area))}</span></li>`).join('')}${d.map(g=>`<li>${esc(g.title)} <span class="mute">· puštěno při revizi</span></li>`).join('')}</ul></div>`};

function vWizard(){const d=stepDone();return `<section class="wiz"><nav class="steps" aria-label="Kroky průvodce">${STEPS.map((s,i)=>`<button type="button" class="st${i===step?' on':''}${d[i]?' ok':''}" data-a="step" data-i="${i}"${i===step?' aria-current="step"':''}><span class="n">${d[i]&&i!==step?'✓':i+1}</span><span>${s[0]}</span></button>`).join('')}<a class="link" href="${DOC_URL}" target="_blank" rel="noopener" style="padding:12px 6px;font-size:14px">Metodika a zdroje</a></nav>
<div class="pane"><p class="kick">Krok ${step+1} z 8</p><h2>${STEPS[step][0]}</h2><p class="why">${STEPS[step][1]}</p>${STEP_R[step]()}
<div class="navb">${step>0?'<button type="button" class="ghost" data-a="prev">← Zpět</button>':'<span></span>'}${step<7?'<button type="button" class="pri" data-a="next">Další krok →</button>':'<button type="button" class="pri" data-a="finish">Hotovo, přejít na přehled</button>'}</div></div></section>`}

/* ---------- dashboard ---------- */
function vDash(){
 if(!active().length)return `<section class="empty-hero"><h2>Rok 2027 začíná reflexí roku 2026</h2><p>Průvodce tě provede osmi kroky od reflexe po systém revizí. Zabere to zhruba 3–4 hodiny a vše se průběžně ukládá zašifrované.</p><div class="row"><button type="button" class="pri" data-a="go" data-v="pruvodce">Začít průvodce</button><button type="button" class="ghost" data-a="demo">Prohlédnout ukázkový plán</button></div></section>`;
 const now=new Date(),y0=new Date(YEAR,0,1),y1=new Date(YEAR+1,0,1);const fr=Math.min(1,Math.max(0,(now-y0)/(y1-y0)));const before=now<y0;
 const doy=Math.floor((now-y0)/864e5)+1;const w=curWeek(),wk=wKey(w),q=curQ();
 const meta=before?`Do začátku roku zbývá ${Math.ceil((y0-now)/864e5)} dní`:now>=y1?'Rok 2027 skončil':`Den ${doy} z 365 · týden ${w} · Q${q}`;
 const wr=R[wk]||{};
 const acts=active().flatMap(g=>g.acts.filter(a=>a.what||a.when).map(a=>({g,a})));
 const from=Math.max(1,Math.min(w-7,45));const last8=Array.from({length:8},(_,i)=>from+i);
 const nd=nextDates();
 const mKeys=Object.keys(R).filter(k=>k[0]==='m').sort();const lastM=mKeys.length?R[mKeys.at(-1)]:null;
 return `<section class="hero2"><div><p class="kick">Rok 2027</p><h2>${esc(P.theme||'Napiš si větu roku v kroku 2 průvodce')}</h2>${P.values.some(v=>v)?`<p class="vals2">${P.values.filter(v=>v).map(esc).join(' · ')}</p>`:''}</div>
 <div><div class="ymeta"><span>leden</span><span>prosinec</span></div><div class="ybar" role="img" aria-label="Uplynulá část roku ${Math.round(fr*100)} %"><i style="width:${fr*100}%"></i><b style="left:${fr*100}%"></b></div><div class="ymeta"><span>${meta}</span><span>${Math.round(fr*100)} %</span></div></div></section>
 <div class="dash"><div><div class="row sp" style="margin-bottom:12px"><h3>Hlavní cíle</h3><button type="button" class="ghost sm" data-a="go" data-v="pruvodce">Upravit plán</button></div><div class="goals">${active().map(g=>{const p=progress(g),ad=adherence(g),c=currentOf(g);const ms=g.q[q-1];
  return `<article class="gc"><div class="ar">${esc(areaName(g.area))} · ${TYPES[g.type]?.[0]||''}</div><h3>${esc(g.title||'Cíl bez názvu')}</h3>
  ${p!=null?`<div><div class="pb"><i style="width:${p*100}%"></i></div><div class="pbl"><span>${esc(progressText(g))}${g.src?'<span class="auto">z dat</span>':''}</span><span>${Math.round(p*100)} %</span></div></div>`:(g.metric||g.src)?`<p class="mute" style="margin:0;font-size:14px">${esc(progressText(g))}</p>`:''}
  ${ms?`<p style="margin:0;font-size:14px"><b>Q${q}:</b> ${esc(ms)}</p>`:''}
  <div class="pbl"><span>Plnění týdenních akcí ${ad==null?'–':Math.round(ad*100)+' %'}</span><span class="sq" aria-label="Týdny ${from}–${from+7}">${last8.map(x=>`<i class="${goalWeek(g,wKey(x))?'f':''}" title="Týden ${x}${goalWeek(g,wKey(x))?': splněno':''}"></i>`).join('')}</span></div></article>`}).join('')}</div>
  ${areasBlock(lastM)}</div>
 <aside class="side2"><div class="box"><div class="row sp"><h3>Tento týden</h3><span class="mute" style="font-size:13px">týden ${w}</span></div>${acts.length?acts.map(({g,a})=>`<div class="wa"><span>${esc(a.what||a.when)}</span>${counter(wk,a)}</div>`).join(''):'<p class="mute">Doplň týdenní akce v kroku 6 průvodce.</p>'}<button type="button" class="pri" data-a="openRev" data-k="${wk}" style="width:100%;margin-top:12px">${wr.complete?'Check-in hotový ✓':'Otevřít týdenní check-in'}</button></div>
 <div class="box"><h3>Příští revize</h3><ul class="nx">${nd.map(([l,d,k])=>`<li><button type="button" class="link" data-a="openRev" data-k="${k}" style="color:var(--ink);padding:0;min-height:32px">${l}</button><span class="mute">${d}</span></li>`).join('')}</ul></div>
 ${P.pre.some(r=>r.risk)?`<div class="box"><h3>Hlídané riziko</h3><p style="margin:0">${esc(P.pre.find(r=>r.risk).risk)}</p>${P.pre.find(r=>r.risk).guard?`<p class="mute" style="margin:6px 0 0">Pojistka: ${esc(P.pre.find(r=>r.risk).guard)}</p>`:''}</div>`:''}</aside></div>`}
const counter=(k,a)=>{const n=num(R[k]?.done?.[a.id])||0;return `<span class="cnt"><button type="button" data-a="dec" data-k="${k}" data-id="${a.id}" aria-label="Ubrat">−</button><output>${n}</output><span class="mute">/ ${num(a.per)??'–'}</span><button type="button" data-a="inc" data-k="${k}" data-id="${a.id}" aria-label="Přidat">+</button></span>`};
const areasBlock=lastM=>{const any=P.areas.some(a=>P.refl.scores[a.id]);if(!any)return '';return `<div class="box" style="margin-top:24px"><div class="row sp"><h3>Spokojenost v oblastech</h3><span class="mute" style="font-size:13px">šedě 2026${lastM?', černě poslední měsíční revize':''}</span></div>${P.areas.map(a=>{const s=num(P.refl.scores[a.id]),m=num(lastM?.scores?.[a.id]);return `<div class="arow"><div><div>${esc(a.name)}</div><div class="abar"><i style="width:${(s||0)*10}%"></i></div>${m!=null?`<div class="abar" style="margin-top:3px"><i class="n" style="width:${m*10}%"></i></div>`:''}</div><b style="text-align:right">${s??'–'}${m!=null?` → ${m}`:''}</b></div>`}).join('')}</div>`};
const nextDates=()=>{const now=new Date();const t=new Date(now.getFullYear(),now.getMonth(),now.getDate());const base=t<new Date(YEAR,0,1)?new Date(YEAR,0,1):t;const out=[];
 const d=+P.sys.day||0;const wd=new Date(base);while(wd.getDay()!==d)wd.setDate(wd.getDate()+1);if(wd.getFullYear()===YEAR){const iw=isoWeek(wd);out.push(['Týdenní check-in',`${DAYS[d]} ${dm(wd)}`,wKey(iw.y<YEAR?1:iw.y>YEAR?52:Math.min(52,iw.w))])}
 const me=new Date(base.getFullYear(),base.getMonth()+1,0);if(me.getFullYear()===YEAR&&[2,5,8,11].indexOf(me.getMonth())<0)out.push(['Měsíční revize',dm(me),keyOf('m',me.getMonth()+1)]);
 const qe=[new Date(YEAR,2,31),new Date(YEAR,5,30),new Date(YEAR,8,30)].find(x=>x>=base);if(qe)out.push(['Čtvrtletní revize',dm(qe),keyOf('q',Math.ceil((qe.getMonth()+1)/3))]);
 out.push(['Roční reflexe','31. 12.',keyOf('y',0)]);return out};

/* ---------- reviews ---------- */
function vReview(){
 if(!rkey)rkey=keyOf(rt,rt==='w'?curWeek():rt==='m'?curMonth():rt==='q'?curQ():0);
 const t=rkey[0],i=idxOf(rkey),max=t==='w'?52:t==='m'?12:t==='q'?4:0;
 const hist=Object.keys(R).filter(k=>R[k]&&R[k]._t).sort().reverse();
 return `<section class="rv"><p class="kick">Revize</p><h2>${t==='w'?'Týdenní check-in':t==='m'?'Měsíční revize':t==='q'?'Čtvrtletní revize':'Roční reflexe'}</h2>
 <div class="pseg" role="group" aria-label="Typ revize">${[['w','Týden'],['m','Měsíc'],['q','Čtvrtletí'],['y','Rok']].map(([v,l])=>`<button type="button" data-a="seg" data-rt="1" data-v="${v}" class="${t===v?'on':''}" aria-pressed="${t===v}">${l}</button>`).join('')}</div>
 ${max?`<div class="knav"><button type="button" class="ghost" data-a="kprev" aria-label="Předchozí"${i<=1?' disabled':''}>‹</button><b>${kLabel(rkey)}</b><button type="button" class="ghost" data-a="knext" aria-label="Další"${i>=max?' disabled':''}>›</button></div>`:''}
 ${active().length?(t==='w'?rvWeek():t==='m'?rvMonth():t==='q'?rvQuarter():rvYear()):'<div class="box"><p>Nejdřív si v průvodci nastav cíle.</p></div>'}
 ${hist.length?`<div class="box"><h3>Uložené revize</h3><div class="hist">${hist.map(k=>`<button type="button" class="ghost" data-a="openRev" data-k="${k}">${kLabel(k)}</button>`).join('')}</div></div>`:''}</section>`}
const sysWeek=k=>{const ws=monday(idxOf(k));const B=OS.beh;const list=B.runsIn(ws),st=B.stats(list),w=wkStats(ws);const inb=OS.V?Object.values(OS.V.notes).filter(n=>!n.deleted&&n.inbox).length:0;
 return `<div class="box"><div class="row sp"><h3>Týden v systému</h3><span class="mute" style="font-size:13px">všechno na jednom místě</span></div><div class="sysw"><div><span>Tréninky</span><b>${fmt(st.done)} <small>/ ${fmt(st.plan)} km</small></b><span>${st.nd} z ${st.n} odběhnuto</span></div><div><span>Intenzita 80/20</span><b>${st.hp==null?'–':Math.round(100-st.hp)+' / '+Math.round(st.hp)}</b><span>cíl 80 / 20</span></div><div><span>Deník</span><b>${w.jr_w} <small>/ 7 dní</small></b><span>zápisů tento týden</span></div><div><span>Poznámky</span><b>${inb}</b><span>${inb?'<button type="button" class="link" data-a="goNotes" style="padding:0;min-height:0">k roztřídění →</button>':'nic k roztřídění'}</span></div></div></div>`};
const rvWeek=()=>{const k=rkey,r=R[k]||{};return `${sysWeek(k)}<div class="box"><h3>Co jsem tento týden udělal</h3>${active().map(g=>`<div class="wg"><b>${esc(g.title||'Cíl bez názvu')}</b>${g.acts.filter(a=>a.what||a.when).map(a=>`<div class="wa"><span>${esc(a.what||a.when)}</span>${counter(k,a)}</div>`).join('')}${g.src?`<p class="mute" style="margin:6px 0 0;font-size:14px">Automaticky: ${esc(progressText(g))}</p>`:g.metric?`<label class="row" style="font-weight:400">Aktuální stav, ${esc(g.metric)}:<input type="number" data-r="${k}.m.${g.id}" data-t="n" value="${esc(r.m?.[g.id]??'')}" class="w8" aria-label="Aktuální stav"><span>${esc(g.unit)}</span></label>`:''}</div>`).join('')}</div>
 <div class="box g2"><label>Kde jsem uvízl a proč?${rta(k+'.stuck')}</label><label>Malé vítězství týdne${rta(k+'.win','I drobný pokrok se počítá.')}</label></div>
 <div class="box"><label>Příští týden udělám: kdy, kde, co${rta(k+'.next','',3)}</label><label>Energie a pohoda 1–10</label>${score(k+'.energy','data-r')}<label class="pchk" style="margin-top:16px"><input type="checkbox" data-r="${k}.complete"${r.complete?' checked':''}> Check-in je hotový</label></div>`};
const rvMonth=()=>{const k=rkey;return `<div class="box"><h3>Spokojenost v oblastech</h3>${P.areas.map(a=>`<div class="row sp" style="margin-top:8px"><span>${esc(a.name)} <span class="mute" style="font-size:13px">· 2026: ${P.refl.scores[a.id]??'–'}</span></span>${score(`${k}.scores.${a.id}`,'data-r')}</div>`).join('')}</div>
 <div class="box"><h3>Ukazatele</h3>${active().map(g=>{const p=progress(g),c=currentOf(g);return `<div class="wa"><span>${esc(g.title||'Cíl')}</span><span class="mute">${g.metric?`${esc(g.metric)}: ${c==null?'–':fmt(c)} ${esc(g.unit)}`:''}${p!=null?` · ${Math.round(p*100)} %`:''}</span></div>`}).join('')}</div>
 <div class="box g2"><label>Co funguje?${rta(k+'.works')}</label><label>Co upravím? Které plány „když–pak“ nefungují?${rta(k+'.change')}</label></div>`};
const rvQuarter=()=>{const k=rkey,n=idxOf(k);return `<p class="lead">Debrief ve třech otázkách: co se stalo, proč, co udělám jinak. Pak u každého cíle rozhodni.</p>${P.goals.map((g,i)=>{if(g.status==='dropped'&&getP(R,`${k}.g.${g.id}.dec`)!=='pustit')return '';const b=`${k}.g.${g.id}`;return `<div class="box"><h3>${esc(g.title||'Cíl bez názvu')}</h3><p class="mute" style="margin:6px 0 0">Milník Q${n}: ${esc(g.q[n-1]||'nezadán')}</p>
 <div class="plab">Milník</div>${seg(b+'.ms',[['ano','Splněn'],['cast','Částečně'],['ne','Nesplněn']],'data-r')}
 <div class="g3"><label>Co se stalo?${rta(b+'.what')}</label><label>Proč?${rta(b+'.why')}</label><label>Co udělám jinak?${rta(b+'.diff')}</label></div>
 <div class="plab">Rozhodnutí</div>${seg(b+'.dec',[['dal','Pokračovat'],['upr','Upravit'],['pustit','Pustit']],'data-r')}
 ${getP(R,b+'.dec')==='upr'?`<p class="hint">Uprav cíl v průvodci, krok 4 a 6. <button type="button" class="link" data-a="step" data-i="3" style="color:var(--ink)">Otevřít</button></p>`:''}
 ${getP(R,b+'.dec')==='pustit'?(g.status==='dropped'?`<p class="hint ok">Cíl je puštěný a přesunutý do „Teď ne“. <button type="button" class="link" data-a="revive" data-i="${i}">Vrátit zpět</button></p>`:`<p class="hint">Pustit cíl vědomě je zdravé, když už nedává smysl. <button type="button" class="ghost sm" data-a="drop" data-i="${i}">Přesunout do „Teď ne“</button></p>`):''}
 ${n<4&&g.status!=='dropped'?`<label>Milník na Q${n+1}${inp(`goals.${i}.q.${n}`)}</label>`:''}</div>`}).join('')}`};
const rvYear=()=>{const k=rkey;return `<div class="box"><label>Co mi rok 2027 dal?${rta(k+'.gave','',3)}</label><label>Které cíle a postupy fungovaly a proč?${rta(k+'.worked','',3)}</label><label>Na co jsem hrdý?${rta(k+'.proud','',2)}</label><label>Co si beru do roku 2028?${rta(k+'.next','',3)}</label></div>`};

/* ---------- summary ---------- */
const sheet=()=>{const g=active();const lat=P.cands.filter(c=>!c.chosen&&c.text.trim());const dr=P.goals.filter(x=>x.status==='dropped');
 return `<h1>Plán roku 2027</h1>${P.theme?`<p class="theme">${esc(P.theme)}</p>`:''}${P.values.some(v=>v)?`<p class="mute">Hodnoty: ${P.values.filter(v=>v).map(esc).join(' · ')}</p>`:''}
 <h2>Hlavní cíle</h2>${g.length?g.map(x=>{const acts=x.acts.filter(a=>a.what||a.when);return `<div class="sg"><div class="sga">${esc(areaName(x.area))} · ${TYPES[x.type]?.[0]||''} cíl${x.due?` · do ${esc(x.due.split('-').reverse().map(Number).join('. '))}`:''}</div><h3>${esc(x.title||'Cíl bez názvu')}</h3>
 ${x.why?`<p><b>Proč:</b> ${esc(x.why)}</p>`:''}${x.metric?`<p><b>Ukazatel:</b> ${esc(x.metric)}${x.start!==''||x.target!==''?`: ${esc(x.start)} → ${esc(x.target)} ${esc(x.unit)}`:''}</p>`:''}
 ${x.q.some(q=>q)?`<div class="qt">${x.q.map((q,i)=>`<div><b>Q${i+1}</b> ${esc(q)}</div>`).join('')}</div>`:''}
 ${acts.map(a=>`<p><b>Když</b> ${esc(a.when)}, <b>pak</b> ${esc(a.what)}${num(a.per)?` · ${a.per}× týdně`:''}</p>`).join('')}
 ${x.woop.ob?`<p><b>Překážka:</b> ${esc(x.woop.ob)}${x.woop.p?` → <b>plán:</b> ${esc(x.woop.p)}`:''}</p>`:''}</div>`}).join(''):'<p class="mute">Zatím bez cílů.</p>'}
 ${P.pre.some(r=>r.risk)?`<h2>Premortem</h2>${P.pre.filter(r=>r.risk).map(r=>`<p><b>Riziko:</b> ${esc(r.risk)}${r.guard?`<br><b>Pojistka:</b> ${esc(r.guard)}`:''}</p>`).join('')}`:''}
 <h2>Rytmus revizí</h2><p>Týdně: ${DAYS[+P.sys.day||0]} ${esc(P.sys.time)}, 15 minut · Měsíčně: poslední den v měsíci · Čtvrtletně: 31. 3., 30. 6., 30. 9. · Ročně: 31. 12. 2027</p>${P.sys.partner?`<p>Pokrok sdílím s: ${esc(P.sys.partner)}${P.sys.share?` (${esc(P.sys.share)})`:''}</p>`:''}
 ${lat.length||dr.length?`<h2>Teď ne</h2><p>${lat.map(c=>esc(c.text)).concat(dr.map(x=>esc(x.title))).join(' · ')}</p>`:''}`};
function vSum(){return `<section class="psum"><div class="tools"><button type="button" class="pri" data-a="print">Vytisknout / uložit jako PDF</button><button type="button" class="ghost" data-a="ics">Kalendář revizí (.ics)</button><button type="button" class="ghost" data-a="copy">Kopírovat jako text</button><button type="button" class="ghost" data-a="dlJson">Záloha plánu (.json)</button><label class="file">Obnovit ze zálohy<input type="file" accept=".json,application/json" id="imp"></label><span id="sumMsg" class="mute"></span></div><article class="psheet">${sheet()}</article></section>`}
const sheetText=()=>{const d=document.createElement('div');d.innerHTML=sheet().replace(/<\/(p|h1|h2|h3|div)>/g,'</$1>\n').replace(/<br>/g,'\n');return d.textContent.replace(/\n{3,}/g,'\n\n').trim()};
const icsEsc=s=>String(s).replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');
const icsFile=()=>{const d=+P.sys.day||0,[hh,mm]=(P.sys.time||'19:00').split(':');const tm=`T${pad(+hh||0)}${pad(+mm||0)}00`;const f=new Date(YEAR,0,1);while(f.getDay()!==d)f.setDate(f.getDate()+1);
 const ds=x=>`${x.getFullYear()}${pad(x.getMonth()+1)}${pad(x.getDate())}`;const n=new Date();const stamp=`${n.getUTCFullYear()}${pad(n.getUTCMonth()+1)}${pad(n.getUTCDate())}T${pad(n.getUTCHours())}${pad(n.getUTCMinutes())}00Z`;
 const ev=(id,start,dur,sum,desc,rule)=>['BEGIN:VEVENT',`UID:${id}-${YEAR}@plan-roku`,`DTSTAMP:${stamp}`,`DTSTART:${start}${tm}`,`DURATION:${dur}`,rule?`RRULE:${rule}`:'',`SUMMARY:${icsEsc(sum)}`,`DESCRIPTION:${icsEsc(desc)}`,'END:VEVENT'].filter(Boolean).join('\r\n');
 return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Plan roku 2027//CS','CALSCALE:GREGORIAN',
 ev('tyden',ds(f),'PT15M','Týdenní check-in plánu 2027','Co jsem udělal pro každý cíl? Kde jsem uvízl? Malé vítězství? Kroky na příští týden: kdy, kde, co.',`FREQ=WEEKLY;UNTIL=${YEAR}1231T235959`),
 ev('mesic',`${YEAR}0131`,'PT30M','Měsíční revize plánu 2027','Vývoj ukazatelů, spokojenost v oblastech 1–10, fungují plány když–pak?',`FREQ=MONTHLY;BYMONTH=1,2,4,5,7,8,10,11;BYMONTHDAY=-1;UNTIL=${YEAR}1130T235959`),
 ...[['0331',1],['0630',2],['0930',3]].map(([dd,q])=>ev('q'+q,`${YEAR}${dd}`,'PT90M',`Čtvrtletní revize Q${q} 2027`,'Co se stalo, proč, co udělám jinak? U každého cíle: pokračovat, upravit, nebo pustit. Milníky na další čtvrtletí.')),
 ev('rok',`${YEAR}1231`,'PT2H','Roční reflexe 2027','Co mi rok dal? Co fungovalo? Podklad pro plán 2028.'),'END:VCALENDAR'].join('\r\n')+'\r\n'};

/* ---------- demo ---------- */
const sample=()=>{const g=(o)=>newGoal(o);const a=(when,what,per,hrs)=>({id:uid(),when,what,per,hrs});
 const p=migrate({theme:'Méně věcí, ale pořádně',values:['Zdraví','Rodina','Růst','Svoboda',''],refl:{scores:{prace:6,zdravi:5,finance:6,vztahy:7},overrun:60},sys:{day:0,time:'19:00',capacity:10,partner:'Kamarád z běžecké skupiny',share:'každou neděli počet tréninků',done:true},
  goals:[g({area:'zdravi',title:'Budu trénovat 4× týdně a v září poběžím půlmaraton',why:'Chci mít energii na práci i rodinu',type:'navyk',metric:'tréninky za týden',start:2,target:4,unit:'×/týden',woop:{w:'Pravidelný pohyb',o:'Budu fit a v klidu',ob:'Po práci jsem unavený a odkládám to',p:'Když se mi po práci nechce, obléknu se a jdu aspoň na 20 minut'},q:['Pravidelně 3× týdně','4× týdně, 15 km souvisle','Půlmaraton v září','Udržet 3× týdně přes zimu'],acts:[a('V pondělí, středu a pátek v 17:30 po příchodu domů','obléknu se a jdu běhat',3,3),a('V sobotu ráno','dlouhý běh nebo kolo',1,2)]}),
  g({area:'prace',title:'Dokončím kurz datové analýzy a použiji ho na 2 projektech',why:'Chci dělat zajímavější práci',type:'uceni',metric:'dokončené moduly',start:0,target:12,unit:'modulů',woop:{ob:'Ranní čas mi sežerou e-maily',p:'Když ráno otevřu notebook, nejdřív spustím kurz, e-maily až v 8:00'},q:['3 moduly','6 modulů, první projekt','9 modulů','Druhý projekt hotový'],acts:[a('V úterý a čtvrtek 7:00–8:00 v kanceláři','projdu jeden modul',2,2)]}),
  g({area:'finance',title:'Budu si každý měsíc automaticky odkládat 15 % příjmu',why:'Klid a svoboda rozhodovat se',type:'navyk',metric:'finanční rezerva',start:2,target:6,unit:'měsíčních výdajů',woop:{ob:'Impulzivní nákupy na konci měsíce',p:'Když chci koupit něco nad 2 000 Kč, počkám 48 hodin'},q:['Trvalý příkaz nastaven','Rezerva 3 měsíce','Rezerva 4,5 měsíce','Rezerva 6 měsíců'],acts:[a('V neděli při check-inu','zkontroluji výdaje za týden',1,0.5)]}),
  g({area:'vztahy',title:'Každou středu večer budu s rodinou bez telefonu',why:'Nechci, aby mi utekly roky s dětmi',type:'navyk',metric:'večery bez telefonu',start:0,target:45,unit:'večerů',woop:{ob:'Pracovní zprávy večer',p:'Když přijdu ve středu domů, dám telefon do šuplíku'},q:['10 večerů','22 večerů','34 večerů','45 večerů'],acts:[a('Ve středu v 18:00, když dorazím domů','dám telefon do šuplíku a jsme spolu',1,3)]})],
  pre:[{id:uid(),risk:'V létě jsem kvůli práci a dovolené vypustil tréninky a už se k nim nevrátil',guard:'Letní plán se 2 kratšími tréninky; restart 1. září',goal:''}],
  cands:[{id:uid(),area:'prace',text:'Naučit se španělsky',why:'chci',impact:2,cap:false,chosen:false}]});
 const r={};const g0=p.goals[0];r[wKey(1)]={key:wKey(1),type:'w',_t:1,done:{[g0.acts[0].id]:2,[g0.acts[1].id]:1,[p.goals[1].acts[0].id]:2},m:{[g0.id]:3},win:'Poprvé po měsících tři tréninky v týdnu',complete:true};return{p,r}};

/* ---------- events ---------- */
const val=e=>e.type==='checkbox'?e.checked:e.dataset.t==='n'?(e.value===''?'':+e.value):e.value;
const setR=(path,v)=>{const k=path.split('.')[0];if(!R[k])R[k]={key:k,type:k[0],_t:0};setP(R,path,v);touchR(k)};
function onField(e,ch){const t=e.target;
 if(t.dataset.k){setP(P,t.dataset.k,val(t));touch();
  if(t.type==='range'&&t.nextElementSibling)t.nextElementSibling.textContent=t.value;
  const m=t.dataset.k.match(/^goals\.(\d+)\.(title|metric)$/);if(m){const g=P.goals[+m[1]];const h=$('h-'+g.id);if(h)h.innerHTML=goalHint(g)}
  if(/^(goals\.\d+\.acts\.\d+\.hrs|sys\.capacity|refl\.overrun)$/.test(t.dataset.k)&&$('capMsg')){const c=capCalc();$('capPlan').textContent=fmt(c.planned)+' h';$('capReal').textContent=fmt(c.real)+' h';$('capOverL').textContent=`S rezervou ${c.over} %`;$('capMsg').textContent=c.msg;$('capMsg').className='hint '+c.cls}
  if(ch&&(t.tagName==='SELECT'||t.type==='checkbox')&&view==='pruvodce'&&(step===2||/\.src$/.test(t.dataset.k)))render()}
 else if(t.dataset.r){setR(t.dataset.r,val(t));if(t.type==='range'&&t.nextElementSibling)t.nextElementSibling.textContent=t.value}}
document.addEventListener('input',e=>{if(e.target.closest('.pl'))onField(e,false)});
document.addEventListener('change',e=>{if(!e.target.closest('.pl'))return;if(e.target.id==='imp')return importFile(e.target);if(e.target.tagName==='SELECT'||e.target.type==='checkbox')onField(e,true)});
document.addEventListener('click',async e=>{const b=e.target.closest('.pl [data-a]');if(!b)return;const a=b.dataset.a,i=+b.dataset.i;
 switch(a){
 case 'go':view=b.dataset.v;render();scrollTo(0,0);break;
 case 'unlock':OS.askUnlock();break;
 case 'goNotes':OS.go('poznamky');break;
 case 'step':view='pruvodce';step=i;render();scrollTo(0,0);break;
 case 'next':step=Math.min(7,step+1);render();scrollTo(0,0);break;
 case 'prev':step=Math.max(0,step-1);render();scrollTo(0,0);break;
 case 'finish':P.sys.done=true;touch();view='prehled';render();scrollTo(0,0);break;
 case 'seg':if(b.dataset.k){setP(P,b.dataset.k,b.dataset.v);touch()}else if(b.dataset.r){setR(b.dataset.r,b.dataset.v)}else if(b.dataset.rt){rt=b.dataset.v;rkey=''}render();break;
 case 'addArea':{const n=$('newArea').value.trim();if(!n)return $('newArea').focus();P.areas.push({id:'a'+uid(),name:n,custom:true});touch();render();break}
 case 'delArea':{const id=b.dataset.id;if(P.goals.some(g=>g.area===id)||P.cands.some(c=>c.area===id))return toast('Oblast obsahuje cíle nebo nápady. Nejdřív je přesuň nebo smaž.');const u=snapUndo('Oblast odebrána');P.areas=P.areas.filter(x=>x.id!==id);touch();render();u();break}
 case 'addCand':P.cands.push({id:uid(),area:b.dataset.area,text:'',why:'chci',impact:3,cap:true,chosen:false});touch();render();{const l=[...document.querySelectorAll(`[data-k="cands.${P.cands.length-1}.text"]`)];l[0]&&l[0].focus()}break;
 case 'delCand':{const c=P.cands[i];const u=snapUndo('Nápad smazán');P.goals=P.goals.filter(g=>g.cid!==c.id);P.cands.splice(i,1);touch();render();u();break}
 case 'choose':{const c=P.cands[i];if(!c.chosen){c.chosen=true;P.goals.push(newGoal({cid:c.id,area:c.area,title:c.text}))}else{const u=snapUndo('Cíl odebrán z hlavních');c.chosen=false;P.goals=P.goals.filter(g=>g.cid!==c.id);u()}touch();render();break}
 case 'addGoal':P.goals.push(newGoal({area:P.areas[0].id}));touch();view='pruvodce';step=3;render();break;
 case 'delGoal':{const g=P.goals[i];const u=snapUndo('Cíl odebrán');const c=P.cands.find(x=>x.id===g.cid);if(c)c.chosen=false;P.goals.splice(i,1);touch();render();u();break}
 case 'addAct':P.goals[i].acts.push({id:uid(),when:'',what:'',per:'',hrs:''});touch();render();break;
 case 'delAct':{const u=snapUndo('Akce smazána');P.goals[i].acts.splice(+b.dataset.j,1);touch();render();u();break}
 case 'addPre':P.pre.push({id:uid(),risk:'',guard:'',goal:''});touch();render();break;
 case 'delPre':{const u=snapUndo('Riziko smazáno');P.pre.splice(i,1);touch();render();u();break}
 case 'inc':case 'dec':{const k=b.dataset.k,id=b.dataset.id;const cur=num(getP(R,`${k}.done.${id}`))||0;setR(`${k}.done.${id}`,Math.max(0,cur+(a==='inc'?1:-1)));render();break}
 case 'openRev':rkey=b.dataset.k;rt=rkey[0];view='revize';render();scrollTo(0,0);break;
 case 'kprev':case 'knext':{const t=rkey[0],n=idxOf(rkey)+(a==='knext'?1:-1);rkey=keyOf(t,n);render();break}
 case 'drop':{const u=snapUndo('Cíl přesunut do „Teď ne“');P.goals[i].status='dropped';touch();render();u();break}
 case 'revive':P.goals[i].status='active';touch();render();break;
 case 'demo':if(!demo){demo={P,R};const s=sample();P=s.p;R=s.r;view='prehled';render()}break;
 case 'undemo':if(demo){P=demo.P;R=demo.R;demo=null;render()}break;
 case 'ics':OS.download(`Revize plánu ${YEAR}.ics`,icsFile(),'text/calendar');say(view==='souhrn'?'sumMsg':'icsMsg','Soubor je stažený, otevři ho v kalendáři.');break;
 case 'print':document.body.classList.add('print-plan');window.print();setTimeout(()=>document.body.classList.remove('print-plan'),500);break;
 case 'dlJson':OS.download(`Plan roku ${YEAR} zaloha.json`,JSON.stringify({plan:P,reviews:R,exported:new Date().toString()},null,1));break;
 case 'copy':try{await navigator.clipboard.writeText(sheetText());say('sumMsg','Zkopírováno.')}catch(x){say('sumMsg','Kopírování se nepovedlo. Označ text ručně.')}break;
 }});
function importFile(inp){const f=inp.files&&inp.files[0];if(!f)return;f.text().then(t=>{const o=JSON.parse(t);const pl=o.plan||o;if(!pl||!Array.isArray(pl.goals))throw 0;const u=snapUndo('Záloha obnovena');P=migrate(pl);R=o.reviews&&typeof o.reviews==='object'?o.reviews:{};demo=null;Object.keys(R).forEach(k=>{R[k]._t=Math.max(R[k]._t||0,Date.now())});touch();render();u()}).catch(()=>say('sumMsg','Soubor se nepodařilo načíst. Je to záloha z této aplikace?'));inp.value=''}


/* ---------- render a napojení na systém ---------- */
const SUBS={pruvodce:'Průvodce',prehled:'Přehled',revize:'Revize',souhrn:'Souhrn'};
function render(){if(!root||!root.isConnected)return;if(!OS.V&&!demo){root.innerHTML=OS.lockCard('Plán');return}
 if(!SUBS[view])view='prehled';OS.setSub(view==='prehled'?'':view);
 const V2={pruvodce:vWizard,prehled:vDash,revize:vReview,souhrn:vSum};
 root.innerHTML=`<header class="band" style="--mc:var(--c-plan)"><div class="wrap"><div><p class="kick">Plán</p><h1>Plán roku ${YEAR}</h1><div class="sub">${Object.entries(SUBS).map(([k,l])=>`<button type="button" class="${k===view?'on':''}" data-plv="${k}">${l}</button>`).join('')}</div></div></div></header><div class="wrap pl">${demo?'<div class="demo"><span>Ukázkový plán: změny se neukládají.</span><button type="button" data-a="undemo">Ukončit ukázku</button></div>':''}${V2[view]()}</div>`;
 const so=root.querySelector('.steps .on');if(so){const s=so.parentElement;if(s.scrollWidth>s.clientWidth)s.scrollLeft=so.offsetLeft-s.clientWidth/2+so.clientWidth/2}}
document.addEventListener('click',e=>{const b=e.target.closest('[data-plv]');if(b){view=b.dataset.plv;render();scrollTo(0,0)}});
const say=(id,t)=>{const e=$(id);if(e)e.textContent=t};
const toast=(m,u)=>OS.toast(m,u);
const snapUndo=label=>{const s=JSON.stringify({P,R});return()=>toast(label,()=>{const o=JSON.parse(s);P=o.P;R=o.R;bind();touch();Object.keys(R).forEach(k=>{R[k]._t=Date.now()});render()})};
function bind(){const V=OS.V;if(!V)return;V.plan=P;V.reviews=R}
function load(){const V=OS.V;if(!V){if(!demo){P=blank();R={}}return}if(demo){demo={P:migrate(V.plan||{}),R:V.reviews||{}};return}P=migrate(V.plan||{});R=V.reviews||(V.reviews={});V.plan=P;V.reviews=R}
function touch(){if(demo||!OS.V)return;P._t=Date.now();bind();OS.vaultChanged()}
function touchR(k){if(demo||!OS.V)return;R[k]._t=Date.now();bind();OS.vaultChanged()}
OS.onVaultHook(load);
function openWeekReview(){rt='w';rkey=wKey(curWeek());view='revize';OS.go('plan','revize')}
const api={render:(v,sub)=>{if(sub&&SUBS[sub])view=sub;root=v;render()},openWeekReview,progressText,
 get P(){return P},active,areaName,curWeek,wKey,keyOf,currentOf,progress,TYPES};
OS.mods.plan=api;
return api;
})();
