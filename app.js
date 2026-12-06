/* VARIVO tjedni menu – aplikacija (Supabase + statički hosting) */
{
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().replace(/đ/g,'d').normalize('NFD').replace(/[̀-ͯ]/g,'');
const slug=s=>norm(s).replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
const r2=x=>Math.round(x*100)/100;
const num=v=>v==null||v===''?null:Number(v);
function parseP(v){v=String(v??'').replace(/€/g,'').replace(/\s/g,'').replace(',','.');if(!v||v==='-'||v==='–')return null;const n=parseFloat(v);return isNaN(n)?NaN:r2(n)}
function addDays(iso,n){const d=new Date(iso+'T12:00:00');d.setDate(d.getDate()+n);return isoDate(d)}
const fmtDT=t=>t?new Date(t).toLocaleString('hr-HR',{day:'numeric',month:'numeric',year:'numeric',hour:'2-digit',minute:'2-digit'}):'';

let tt;function toast(m,err){const t=$('#toast');t.textContent=m;t.classList.toggle('err',!!err);t.classList.add('on');clearTimeout(tt);tt=setTimeout(()=>t.classList.remove('on'),err?5000:2400)}
function errMsg(e){
  const m=(e&&(e.message||e.error_description))||String(e);
  if(e&&e.code==='23505')return 'Jelo s tim nazivom već postoji.';
  if(e&&e.code==='23503')return 'Jelo je već bilo na meniju pa se ne može obrisati. Deaktiviraj ga.';
  if(e&&(e.code==='42501'||/row-level security|Nemaš ovlasti/i.test(m)))return 'Nemaš ovlasti za tu radnju.';
  if(/Invalid login credentials/i.test(m))return 'Pogrešan e-mail ili lozinka.';
  if(/Email not confirmed/i.test(m))return 'Potvrdi e-mail (poveznica u pošti), pa se prijavi.';
  if(/already registered/i.test(m))return 'Taj e-mail je već registriran.';
  if(/Password should be/i.test(m))return 'Lozinka mora imati barem 8 znakova.';
  if(/Failed to fetch|NetworkError/i.test(m))return 'Nema veze s poslužiteljem. Provjeri internet.';
  return m;
}
const IC={
  up:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 15 6-6 6 6"/></svg>',
  down:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>',
  trash:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg>',
  edit:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z"/></svg>'};
const show=id=>['vSetup','vAuth','vPending','vApp'].forEach(v=>$('#'+v).classList.toggle('hide',v!==id));

const DEF_S={days:['PONEDJELJAK','UTORAK','SRIJEDA','ČETVRTAK','PETAK'],sizes:[{n:'L',g:'600 g'},{n:'XL',g:'800 g'},{n:'XXL',g:'1000 g'}],auto:[2.7,5.4],note:'',addr:'',showDate:false};
const C=window.VARIVO_CONFIG||{};
const BASE=location.origin+location.pathname;
let sb,me=null,S=structuredClone(DEF_S),dishes=[],usage=new Map(),week=null,items=[],ws,mode='pw';

/* ================= PRIJAVA ================= */
let aMode='login';
function authMode(m,msg,err){
  aMode=m;
  $('#lName').classList.toggle('hide',m!=='reg');
  $('#lEmail').classList.toggle('hide',m==='reset');
  $('#lPass').classList.toggle('hide',m==='forgot');
  $('#aPass').autocomplete=m==='login'?'current-password':'new-password';
  $('#aBtn').textContent={login:'Prijava',reg:'Registracija',forgot:'Pošalji poveznicu za novu lozinku',reset:'Spremi novu lozinku'}[m];
  $('#aTitle').textContent={login:'Prijava',reg:'Novi račun',forgot:'Nova lozinka',reset:'Nova lozinka'}[m];
  $('#lPass').firstChild.textContent=m==='reset'?'Nova lozinka':'Lozinka';
  $('#toReg').textContent=m==='login'?'Nemaš račun? Registracija':'← Natrag na prijavu';
  $('#toForgot').classList.toggle('hide',m!=='login');
  const box=$('#authMsg');box.classList.toggle('hide',!msg);box.classList.toggle('err',!!err);box.textContent=msg||'';
}
$('#toReg').addEventListener('click',()=>authMode(aMode==='login'?'reg':'login'));
$('#toForgot').addEventListener('click',()=>authMode('forgot'));
$('#authForm').addEventListener('submit',async e=>{
  e.preventDefault();const email=$('#aEmail').value.trim(),pass=$('#aPass').value,btn=$('#aBtn');
  if(aMode!=='reset'&&!/^\S+@\S+\.\S+$/.test(email))return authMode(aMode,'Upiši ispravan e-mail.',1);
  if(aMode!=='forgot'&&pass.length<8)return authMode(aMode,'Lozinka mora imati barem 8 znakova.',1);
  btn.disabled=true;
  try{
    if(aMode==='login'){const{error}=await sb.auth.signInWithPassword({email,password:pass});if(error)throw error;await enter()}
    else if(aMode==='reg'){
      const{data,error}=await sb.auth.signUp({email,password:pass,options:{data:{full_name:$('#aName').value.trim()},emailRedirectTo:BASE}});
      if(error)throw error;
      if(data.session)await enter();else authMode('login','Registracija poslana. Potvrdi e-mail preko poveznice u pošti, a zatim pričekaj da ti admin dodijeli ulogu.');
    }
    else if(aMode==='forgot'){const{error}=await sb.auth.resetPasswordForEmail(email,{redirectTo:BASE});if(error)throw error;authMode('login','Ako račun postoji, poslali smo poveznicu za novu lozinku.')}
    else if(aMode==='reset'){const{error}=await sb.auth.updateUser({password:pass});if(error)throw error;history.replaceState(null,'',BASE+'#tjedan');toast('Lozinka promijenjena');await enter()}
  }catch(err){authMode(aMode,errMsg(err),1)}
  btn.disabled=false;
});
async function logout(){await sb.auth.signOut();me=null;authMode('login');show('vAuth')}
$('#bOut').addEventListener('click',logout);$('#pOut').addEventListener('click',logout);

async function enter(){
  const{data:{user}}=await sb.auth.getUser();
  if(!user){authMode('login');return show('vAuth')}
  const{data:p,error}=await sb.from('profiles').select('*').eq('id',user.id).maybeSingle();
  if(error)return authMode('login',errMsg(error),1),show('vAuth');
  if(!p||p.role==='ceka'){$('#pEmail').textContent=user.email;return show('vPending')}
  me=p;
  $('#uName').textContent=p.full_name||p.email;$('#uEmail').textContent=p.email||'';$('#uRole').textContent=p.role;
  $('#uIni').textContent=((p.full_name||p.email||'?').trim().split(/\s+/).map(w=>w[0]).slice(0,2).join('')).toUpperCase();
  $('#bHamb').classList.toggle('hide',p.role!=='admin');
  $$('#tabs a[data-admin]').forEach(a=>a.classList.toggle('hide',p.role!=='admin'));
  show('vApp');
  try{await Promise.all([loadSettings(),loadDishes(),loadUsage()])}catch(e){toast(errMsg(e),1)}
  if(!ws)ws=defaultWeek();
  if(!/^#(tjedan|jela|postavke|korisnici)$/.test(location.hash))history.replaceState(null,'',BASE+'#tjedan');
  route();
}

/* ================= PODACI ================= */
async function loadSettings(){const{data,error}=await sb.from('settings').select('data').eq('id',1).maybeSingle();if(error)throw error;S=Object.assign(structuredClone(DEF_S),data?.data||{})}
async function loadDishes(){const{data,error}=await sb.from('dishes').select('*');if(error)throw error;dishes=(data||[]).sort((a,b)=>a.name.localeCompare(b.name,'hr'))}
async function loadUsage(){const{data,error}=await sb.from('week_items').select('dish_id');if(error)throw error;usage=new Map();(data||[]).forEach(r=>usage.set(r.dish_id,(usage.get(r.dish_id)||0)+1))}
const dishById=id=>dishes.find(d=>d.id===id);

/* ================= ROUTER ================= */
const PAGES={tjedan:'pTjedan',jela:'pJela',postavke:'pPostavke',korisnici:'pKorisnici'};
function route(){
  let h=location.hash.slice(1);if(!PAGES[h]||(h!=='tjedan'&&me.role!=='admin'))h='tjedan';
  Object.entries(PAGES).forEach(([k,id])=>$('#'+id).classList.toggle('hide',k!==h));
  $$('#tabs a').forEach(a=>a.setAttribute('aria-current',a.getAttribute('href')==='#'+h?'page':'false'));
  if(h==='tjedan')loadWeek();
  if(h==='jela')renderDishes();
  if(h==='postavke')fillSettings();
  if(h==='korisnici')loadUsers();
}
window.addEventListener('hashchange',()=>{if(me){closeNav();route()}});
/* korisnički izbornik i ladica */
function setUser(open){$('#userMenu').classList.toggle('hide',!open);$('#bUser').setAttribute('aria-expanded',open)}
function setNav(open){$('#tabs').classList.toggle('open',open);$('#scrim').classList.toggle('hide',!open);$('#bHamb').setAttribute('aria-expanded',open);if(open)$('#tabs a')?.focus()}
const closeNav=()=>{setNav(false);setUser(false)};
$('#bUser').addEventListener('click',e=>{e.stopPropagation();setUser($('#userMenu').classList.contains('hide'))});
$('#bHamb').addEventListener('click',()=>setNav(!$('#tabs').classList.contains('open')));
$('#scrim').addEventListener('click',closeNav);
document.addEventListener('click',e=>{if(!e.target.closest('.user'))setUser(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeNav()});

/* ================= TJEDNI MENI ================= */
function defaultWeek(){const d=new Date(),wd=(d.getDay()+6)%7,m=mondayISO(d);return wd>=3?addDays(m,7):m} // od četvrtka nudi idući tjedan
const editable=()=>!week||week.status==='draft';
const dayItems=di=>items.filter(i=>i.day===di).sort((a,b)=>a.position-b.position||a.id-b.id);
function itemView(it){
  const d=dishById(it.dish_id),snap=week&&week.status==='published'&&it.snap_name;
  return{n:snap?it.snap_name:(d?d.name:'(obrisano jelo)'),p:snap?[num(it.snap_l),num(it.snap_xl),num(it.snap_xxl)]:d?[num(d.price_l),num(d.price_xl),num(d.price_xxl)]:[null,null,null],inactive:d&&!d.active};
}
const priceTxt=p=>p.map(v=>v==null?'–':fmtN(v)).join(' / ')+' €';

let loadSeq=0;
async function loadWeek(){
  const seq=++loadSeq;$('#wRange').textContent=weekRange(ws,S.days.length);
  const{data:w,error}=await sb.from('weeks').select('*').eq('week_start',ws).maybeSingle();
  if(error)return toast(errMsg(error),1);
  let its=[];
  if(w){const r=await sb.from('week_items').select('*').eq('week_id',w.id);if(r.error)return toast(errMsg(r.error),1);its=r.data||[]}
  if(seq!==loadSeq)return;
  week=w||null;items=its;renderWeek();
}
async function ensureWeek(){
  if(week)return week;
  const{data,error}=await sb.from('weeks').insert({week_start:ws}).select().single();
  if(error){if(error.code==='23505'){const r=await sb.from('weeks').select('*').eq('week_start',ws).single();week=r.data;return week}throw error}
  week=data;return week;
}

let edDay=null;
const SHORT=n=>norm(n).toUpperCase().slice(0,3).replace('CET','ČET');
function renderWeek(){
  const ed=editable(),pub=week&&week.status==='published',adm=me.role==='admin',n=S.days.length;
  if(edDay==null||edDay>=n){const idx=Math.round((new Date()-new Date(ws+'T12:00:00'))/864e5);edDay=idx>=0&&idx<n?idx:0}
  $('#wRange').textContent=weekRange(ws,n);
  const st=$('#wStatus');st.className='badge '+(pub?'pub':'draft');st.textContent=pub?'Objavljeno · zaključano':'Nacrt';
  $('#wInfo').textContent=pub?`objavljeno ${fmtDT(week.published_at)}`:'';
  $('#wCopy').classList.toggle('hide',!(ed&&items.length===0));
  $('#wPub').classList.toggle('hide',!(week&&!pub&&items.length));
  $('#wUnpub').classList.toggle('hide',!(pub&&adm));
  const tabs=$('#dayTabs');tabs.style.setProperty('--n',n);
  tabs.innerHTML=S.days.map((name,di)=>{const c=dayItems(di).length,d=dayDateObj(di,ws);
    return `<button data-day="${di}" aria-pressed="${di===edDay}" aria-label="${esc(name)}"><b>${esc(SHORT(name))}</b><small>${d.getDate()}.${d.getMonth()+1}.</small><i class="${c?'':'zero'}">${c} jela</i></button>`}).join('');
  const list=dayItems(edDay),name=S.days[edDay];
  $('#dayInfo').textContent=`${name.charAt(0)+name.slice(1).toLowerCase()} ${dayDate(edDay,ws)} · ${list.length} jela`;
  const sz=S.sizes;
  $('#wDays').innerHTML=(list.length?list.map((it,k)=>{const v=itemView(it),d=dishById(it.dish_id);
    return `<article class="dcard">
      <div class="ring"><span>${k+1}</span></div>
      <div>
        ${d?.category?`<span class="tag">${esc(d.category)}</span>`:''}${v.inactive&&!pub?'<span class="warn">neaktivno u bazi</span>':''}
        <h3>${esc(v.n)}</h3>
        <div class="sizes">${v.p.map((p,i)=>`<div class="${p==null?'na':''}"><b>${esc(sz[i]?.n||'')}</b><small>${esc(sz[i]?.g||'')}</small><span>${p==null?'–':fmtE(p)}</span></div>`).join('')}</div>
      </div>
      ${ed?`<div class="ops"><button class="icon" data-a="up" data-id="${it.id}" title="Gore" aria-label="Pomakni gore" ${k?'':'disabled'}>${IC.up}</button><button class="icon" data-a="down" data-id="${it.id}" title="Dolje" aria-label="Pomakni dolje" ${k<list.length-1?'':'disabled'}>${IC.down}</button><button class="icon del" data-a="del" data-id="${it.id}" title="Ukloni" aria-label="Ukloni s menija">${IC.trash}</button></div>`:'<span></span>'}
    </article>`}).join(''):`<div class="empty">Za ${esc(acc(name).toLowerCase())} još nema jela. Dodaj ih ispod.</div>`)
    +(ed?`<div class="pick"><label for="pick${edDay}">Dodaj jelo</label><input id="pick${edDay}" data-pick="${edDay}" placeholder="Upiši dio naziva, npr. „grah” ili „pilec”" autocomplete="off"><div class="dd hide"></div></div>`:'');
  fillDays();buildRS();preview();
}
$('#dayTabs').addEventListener('click',e=>{const b=e.target.closest('button[data-day]');if(!b)return;edDay=+b.dataset.day;
  if(mode==='pd'||mode==='sd'){renderWeek();$('#selDay').value=String(edDay);preview()}else renderWeek()});

/* odabir jela */
let pickIdx=0;
function pickOptions(di,q){
  const used=new Set(dayItems(di).map(i=>i.dish_id)),nq=norm(q.trim());
  let o=dishes.filter(d=>d.active&&!used.has(d.id)&&(!nq||norm(d.name).includes(nq)));
  if(nq)o.sort((a,b)=>(norm(b.name).startsWith(nq)-norm(a.name).startsWith(nq))||a.name.localeCompare(b.name,'hr'));
  else o.sort((a,b)=>(usage.get(b.id)||0)-(usage.get(a.id)||0)||a.name.localeCompare(b.name,'hr'));
  return o.slice(0,40);
}
function openPick(inp){
  const di=+inp.dataset.pick,dd=inp.nextElementSibling,o=pickOptions(di,inp.value);
  pickIdx=Math.min(pickIdx,Math.max(0,o.length-1));
  dd.innerHTML=o.length?o.map((d,i)=>`<button type="button" data-dish="${d.id}" class="${i===pickIdx?'on':''}"><span>${esc(d.name)}</span><small>${priceTxt([num(d.price_l),num(d.price_xl),num(d.price_xxl)])}</small></button>`).join('')
    :`<div class="none">${dishes.some(d=>d.active)?'Nema jela koje odgovara.':'Baza jela je prazna.'}${me.role==='admin'?' Novo jelo dodaj u „Jela i cijene”.':' Novo jelo dodaje admin.'}</div>`;
  dd.classList.remove('hide');
}
const closePicks=()=>$$('.pick .dd').forEach(d=>d.classList.add('hide'));
$('#wDays').addEventListener('focusin',e=>{if(e.target.dataset.pick!=null){pickIdx=0;openPick(e.target)}});
$('#wDays').addEventListener('input',e=>{if(e.target.dataset.pick!=null){pickIdx=0;openPick(e.target)}});
$('#wDays').addEventListener('focusout',e=>{if(e.target.dataset.pick!=null)setTimeout(()=>{if(!e.target.parentElement?.contains(document.activeElement))e.target.nextElementSibling?.classList.add('hide')},120)});
$('#wDays').addEventListener('keydown',e=>{
  const inp=e.target;if(inp.dataset.pick==null)return;const btns=[...inp.nextElementSibling.querySelectorAll('button')];
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();pickIdx=Math.max(0,Math.min(btns.length-1,pickIdx+(e.key==='ArrowDown'?1:-1)));btns.forEach((b,i)=>b.classList.toggle('on',i===pickIdx));btns[pickIdx]?.scrollIntoView({block:'nearest'})}
  else if(e.key==='Enter'){e.preventDefault();const b=btns[pickIdx];if(b)addItem(+inp.dataset.pick,+b.dataset.dish)}
  else if(e.key==='Escape'){inp.value='';closePicks();inp.blur()}
});
$('#wDays').addEventListener('mousedown',e=>{if(e.target.closest('.dd'))e.preventDefault()});
$('#wDays').addEventListener('click',async e=>{
  const pb=e.target.closest('button[data-dish]');
  if(pb){const inp=pb.closest('.pick').querySelector('input');return addItem(+inp.dataset.pick,+pb.dataset.dish)}
  const b=e.target.closest('button[data-a]');if(!b)return;
  const it=items.find(i=>i.id===+b.dataset.id);if(!it)return;
  if(b.dataset.a==='del')return removeItem(it);
  moveItem(it,b.dataset.a==='up'?-1:1);
});
document.addEventListener('click',e=>{if(!e.target.closest('.pick'))closePicks()});

let busy=false;
async function addItem(di,dishId){
  if(busy)return;busy=true;
  try{
    await ensureWeek();
    const pos=Math.max(-1,...dayItems(di).map(i=>i.position))+1;
    const{data,error}=await sb.from('week_items').insert({week_id:week.id,day:di,position:pos,dish_id:dishId}).select().single();
    if(error)throw error;
    items.push(data);usage.set(dishId,(usage.get(dishId)||0)+1);renderWeek();
    const inp=$(`input[data-pick="${di}"]`);if(inp){inp.focus()}
  }catch(err){toast(errMsg(err),1)}
  busy=false;
}
async function removeItem(it){
  const{error}=await sb.from('week_items').delete().eq('id',it.id);
  if(error)return toast(errMsg(error),1);
  items=items.filter(i=>i.id!==it.id);usage.set(it.dish_id,Math.max(0,(usage.get(it.dish_id)||1)-1));renderWeek();
}
async function moveItem(it,dir){
  const list=dayItems(it.day),k=list.indexOf(it),j=k+dir;if(j<0||j>=list.length)return;
  [list[k],list[j]]=[list[j],list[k]];
  const changed=list.map((x,i)=>({x,i})).filter(({x,i})=>x.position!==i);
  changed.forEach(({x,i})=>x.position=i);renderWeek();
  const res=await Promise.all(changed.map(({x,i})=>sb.from('week_items').update({position:i}).eq('id',x.id)));
  const bad=res.find(r=>r.error);if(bad){toast(errMsg(bad.error),1);loadWeek()}
}

$('#wPrev').addEventListener('click',()=>{ws=addDays(ws,-7);edDay=null;week=null;items=[];renderWeek();loadWeek()});
$('#wNext').addEventListener('click',()=>{ws=addDays(ws,7);edDay=null;week=null;items=[];renderWeek();loadWeek()});
$('#wCopy').addEventListener('click',async()=>{
  const prev=addDays(ws,-7);
  const{data:pw}=await sb.from('weeks').select('id').eq('week_start',prev).maybeSingle();
  if(!pw)return toast('Prethodni tjedan nema menija.',1);
  const{data:pi,error}=await sb.from('week_items').select('day,position,dish_id').eq('week_id',pw.id);
  if(error)return toast(errMsg(error),1);
  const ok=(pi||[]).filter(r=>dishById(r.dish_id)?.active&&r.day<S.days.length),skip=(pi||[]).length-ok.length;
  if(!ok.length)return toast('Nema aktivnih jela za kopirati.',1);
  try{await ensureWeek();
    const{error:e2}=await sb.from('week_items').insert(ok.map(r=>({...r,week_id:week.id})));if(e2)throw e2;
    await loadUsage();await loadWeek();toast(`Kopirano ${ok.length} jela`+(skip?` (${skip} neaktivnih preskočeno)`:''));
  }catch(err){toast(errMsg(err),1)}
});
$('#wPub').addEventListener('click',async()=>{
  if(!confirm('Objaviti meni i zaključati ga? Nazivi i cijene se tada zamrzavaju za ovaj tjedan. Otključati ga može samo admin.'))return;
  const{error}=await sb.rpc('publish_week',{p_week:week.id});if(error)return toast(errMsg(error),1);
  toast('Meni objavljen i zaključan');loadWeek();
});
$('#wUnpub').addEventListener('click',async()=>{
  if(!confirm('Otključati tjedan? Meni se vraća u nacrt, a cijene se opet uzimaju iz baze jela.'))return;
  const{error}=await sb.rpc('unpublish_week',{p_week:week.id});if(error)return toast(errMsg(error),1);
  toast('Tjedan otključan');loadWeek();
});

/* ================= PREGLED / ISPIS / EXPORT ================= */
function buildRS(){
  RS={weekStart:ws,showDate:!!S.showDate,hideWord:false,sizes:S.sizes,note:S.note||'',addr:S.addr||'',
    days:S.days.map((name,di)=>({name,items:dayItems(di).map(i=>{const v=itemView(i);return{n:v.n,p:v.p}})}))};
}
const FMTS={ig:{l:'Post 4:5 · 1080×1350 (IG/FB)',W:1080,H:1350},st:{l:'Story / Reels 9:16 · 1080×1920',W:1080,H:1920},sq:{l:'Kvadrat · 1080×1080',W:1080,H:1080},ls:{l:'Landscape · 1920×1080 (FB)',W:1920,H:1080}};
const A4L={W:3508,H:2480},A4P={W:2480,H:3508};
$('#selFmt').innerHTML=Object.entries(FMTS).map(([k,v])=>`<option value="${k}">${v.l}</option>`).join('');
function fillDays(){
  const cur=$('#selDay').value;
  $('#selDay').innerHTML=S.days.map((d,i)=>`<option value="${i}">${esc(d)} · ${dayDate(i,ws)}</option>`).join('');
  const today=new Date(),idx=Math.round((today-new Date(ws+'T12:00:00'))/864e5);
  $('#selDay').value=cur!==''&&cur!=null&&+cur<S.days.length?cur:String(idx>=0&&idx<S.days.length?idx:0);
}
function spec(dayOverride){
  const day=dayOverride??+$('#selDay').value,f=FMTS[$('#selFmt').value];
  if(mode==='pw')return{kind:'week',...A4L,tag:'a4'};
  if(mode==='pd')return{kind:'day',day,...A4P,tag:'a4'};
  return{kind:mode==='sw'?'week':'day',day,W:f.W,H:f.H,tag:`${f.W}x${f.H}`};
}
function preview(){if(!RS)return;const sp=spec(),k=Math.min(1,1500/Math.max(sp.W,sp.H));render($('#cv'),{...sp,W:Math.round(sp.W*k),H:Math.round(sp.H*k)})}
function syncUI(){
  $$('#mode button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.m===mode));
  const day=mode==='pd'||mode==='sd',soc=mode[0]==='s';
  $('#selDay').classList.toggle('hide',!day);$('#selFmt').classList.toggle('hide',!soc);
  $('#bPrint').classList.toggle('hide',soc);$('#bPrintAll').classList.toggle('hide',mode!=='pd');
  $('#bAll').classList.toggle('hide',!day);$('#bPng').classList.toggle('pri',soc);
  $('#hint').textContent=soc?'PNG u točnoj veličini za objavu. 4:5 je najbolji za feed (IG i FB), 9:16 za story.'
    :`Ispis: A4 ${mode==='pw'?'položeno':'uspravno'}, margine „Bez”, mjerilo 100 %. PNG je u 300 dpi.`;
  preview();
}
$('#mode').addEventListener('click',e=>{const b=e.target.closest('button');if(b){mode=b.dataset.m;syncUI()}});
$('#selDay').addEventListener('change',preview);$('#selFmt').addEventListener('change',preview);
function dl(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},2000)}
const fname=sp=>`varivo-${sp.kind==='week'?'tjedni':slug(RS.days[sp.day].name)}-${sp.kind==='week'?ws:isoDate(dayDateObj(sp.day,ws))}-${sp.tag}.png`;
function pngOf(sp){const cv=document.createElement('canvas');render(cv,sp);return new Promise(r=>cv.toBlob(r,'image/png'))}
$('#bPng').addEventListener('click',async()=>{const sp=spec();dl(await pngOf(sp),fname(sp))});
$('#bAll').addEventListener('click',async()=>{let n=0;for(let i=0;i<RS.days.length;i++){if(!RS.days[i].items.length)continue;const sp=spec(i);dl(await pngOf(sp),fname(sp));n++;await new Promise(r=>setTimeout(r,400))}toast(n?`Preuzeto ${n} PNG`:'Nema jela za izvoz',!n)});
async function doPrint(specs){
  if(!specs.length)return toast('Nema jela za ispis',1);
  const box=$('#print');box.innerHTML='';const land=specs[0].W>specs[0].H;
  for(const sp of specs){const img=new Image();img.src=URL.createObjectURL(await pngOf(sp));img.style.cssText=land?'width:297mm;height:209.5mm':'width:210mm;height:296.5mm';box.appendChild(img);try{await img.decode()}catch(e){}}
  $('#pageStyle').textContent=`@page{size:A4 ${land?'landscape':'portrait'};margin:0}`;
  setTimeout(()=>window.print(),60);
}
$('#bPrint').addEventListener('click',()=>doPrint([spec()]));
$('#bPrintAll').addEventListener('click',()=>doPrint(RS.days.map((d,i)=>d.items.length?spec(i):null).filter(Boolean)));

/* ================= JELA (admin) ================= */
function renderDishes(){
  ['thL','thXL','thXXL'].forEach((id,i)=>$('#'+id).textContent=S.sizes[i]?.n||'');
  const q=norm($('#dSearch').value.trim()),all=$('#dInactive').checked;
  const list=dishes.filter(d=>(all||d.active)&&(!q||norm(d.name).includes(q)||norm(d.category).includes(q)));
  $('#dRows').innerHTML=list.length?list.map(d=>`<tr class="${d.active?'':'off'}">
    <td><span class="nm">${esc(d.name)}</span>${d.note?`<div class="mut" style="font-size:12px">${esc(d.note)}</div>`:''}</td>
    <td>${d.category?`<span class="tag">${esc(d.category)}</span>`:''}</td>
    <td class="num">${fmtN(num(d.price_l))||'–'}</td><td class="num">${fmtN(num(d.price_xl))||'–'}</td><td class="num">${fmtN(num(d.price_xxl))||'–'}</td>
    <td><span class="pill ${d.active?'on':''}">${d.active?'aktivno':'neaktivno'}</span></td>
    <td class="num">${usage.get(d.id)||0}×</td>
    <td><div class="ops"><button class="icon" data-ed="${d.id}" title="Uredi" aria-label="Uredi">${IC.edit}</button><button class="icon del" data-rm="${d.id}" title="Obriši" aria-label="Obriši">${IC.trash}</button></div></td>
  </tr>`).join(''):`<tr><td colspan="8" class="mut">Nema jela${q?' za taj upit':''}.</td></tr>`;
  $('#catList').innerHTML=[...new Set(dishes.map(d=>d.category).filter(Boolean))].sort().map(c=>`<option value="${esc(c)}">`).join('');
}
$('#dSearch').addEventListener('input',renderDishes);$('#dInactive').addEventListener('change',renderDishes);
let editId=null;
function openDish(d){
  editId=d?d.id:null;$('#dTitle').textContent=d?'Uredi jelo':'Novo jelo';
  [['lfL',0],['lfXL',1],['lfXXL',2]].forEach(([id,i])=>{$('#'+id).firstChild.textContent=S.sizes[i]?.n||'';$('#'+id).querySelector('small').textContent=S.sizes[i]?.g||''});
  $('#fName').value=d?.name||'';$('#fCat').value=d?.category||'';$('#fNote').value=d?.note||'';
  $('#fL').value=fmtN(num(d?.price_l));$('#fXL').value=fmtN(num(d?.price_xl));$('#fXXL').value=fmtN(num(d?.price_xxl));
  $('#fActive').checked=d?d.active:true;
  const L=num(d?.price_l);$('#fAuto').checked=!d||(L!=null&&num(d.price_xl)===r2(L+S.auto[0])&&num(d.price_xxl)===r2(L+S.auto[1]));
  $('#fErr').classList.add('hide');$('#dDlg').showModal();$('#fName').focus();
}
function autoFill(){const L=parseP($('#fL').value);if($('#fAuto').checked&&L!=null&&!isNaN(L)){$('#fXL').value=fmtN(r2(L+S.auto[0]));$('#fXXL').value=fmtN(r2(L+S.auto[1]))}}
$('#fL').addEventListener('input',autoFill);$('#fAuto').addEventListener('change',autoFill);
['#fXL','#fXXL'].forEach(s=>$(s).addEventListener('input',()=>$('#fAuto').checked=false));
['#fL','#fXL','#fXXL'].forEach(s=>$(s).addEventListener('blur',e=>{const v=parseP(e.target.value);if(v!=null&&!isNaN(v))e.target.value=fmtN(v)}));
$('#dNew').addEventListener('click',()=>openDish(null));
$('#fCancel').addEventListener('click',()=>$('#dDlg').close());$('#fX').addEventListener('click',()=>$('#dDlg').close());
$('#dForm').addEventListener('submit',async e=>{
  e.preventDefault();const err=m=>{$('#fErr').textContent=m;$('#fErr').classList.remove('hide')};
  const name=$('#fName').value.trim().replace(/\s+/g,' ');const p=[$('#fL').value,$('#fXL').value,$('#fXXL').value].map(parseP);
  if(name.length<2)return err('Upiši naziv jela.');
  if(p.some(v=>v!=null&&(isNaN(v)||v<=0)))return err('Cijena mora biti broj veći od nule (npr. 9,80).');
  if(p.every(v=>v==null))return err('Upiši barem jednu cijenu.');
  const dup=dishes.find(d=>d.id!==editId&&norm(d.name)===norm(name));
  if(dup)return err(`Jelo „${dup.name}” već postoji${dup.active?'':' (neaktivno – aktiviraj ga)'}.`);
  const row={name,category:$('#fCat').value.trim()||null,price_l:p[0],price_xl:p[1],price_xxl:p[2],active:$('#fActive').checked,note:$('#fNote').value.trim()||null};
  $('#fSave').disabled=true;
  const r=editId?await sb.from('dishes').update(row).eq('id',editId).select().single():await sb.from('dishes').insert(row).select().single();
  $('#fSave').disabled=false;
  if(r.error)return err(errMsg(r.error));
  $('#dDlg').close();await loadDishes();renderDishes();toast(editId?'Jelo spremljeno':'Jelo dodano');
});
$('#dRows').addEventListener('click',async e=>{
  const ed=e.target.closest('[data-ed]'),rm=e.target.closest('[data-rm]');
  if(ed)return openDish(dishById(+ed.dataset.ed));
  if(rm){const d=dishById(+rm.dataset.rm);
    if(usage.get(d.id)){if(confirm(`„${d.name}” je bilo na meniju ${usage.get(d.id)}× i ne može se obrisati. Deaktivirati ga?`)){const{error}=await sb.from('dishes').update({active:false}).eq('id',d.id);if(error)return toast(errMsg(error),1);await loadDishes();renderDishes();toast('Jelo deaktivirano')}return}
    if(!confirm(`Trajno obrisati „${d.name}”?`))return;
    const{error}=await sb.from('dishes').delete().eq('id',d.id);if(error)return toast(errMsg(error),1);
    await loadDishes();renderDishes();toast('Jelo obrisano');}
});

/* ================= POSTAVKE (admin) ================= */
function fillSettings(){
  $('#sDays').value=S.days.join(', ');
  [0,1,2].forEach(i=>{$('#sN'+i).value=S.sizes[i]?.n||'';$('#sG'+i).value=S.sizes[i]?.g||''});
  $('#sA1').value=fmtN(S.auto[0]);$('#sA2').value=fmtN(S.auto[1]);$('#sDate').checked=!!S.showDate;$('#sNote').value=S.note||'';$('#sAddr').value=S.addr||'';
}
$('#sForm').addEventListener('submit',async e=>{
  e.preventDefault();
  const days=$('#sDays').value.split(',').map(s=>s.trim().toUpperCase()).filter(Boolean);
  if(!days.length||days.length>7)return toast('Upiši od 1 do 7 dana.',1);
  const a=[parseP($('#sA1').value),parseP($('#sA2').value)];if(a.some(v=>v==null||isNaN(v)))return toast('Doplate moraju biti brojevi.',1);
  const data={days,sizes:[0,1,2].map(i=>({n:$('#sN'+i).value.trim(),g:$('#sG'+i).value.trim()})),auto:a,showDate:$('#sDate').checked,note:$('#sNote').value.trim(),addr:$('#sAddr').value.trim()};
  const{error}=await sb.from('settings').update({data,updated_at:new Date().toISOString()}).eq('id',1);
  if(error)return toast(errMsg(error),1);S=Object.assign(structuredClone(DEF_S),data);toast('Postavke spremljene');
});

/* ================= KORISNICI (admin) ================= */
async function loadUsers(){
  const{data,error}=await sb.from('profiles').select('*').order('created_at');if(error)return toast(errMsg(error),1);
  $('#uRows').innerHTML=data.map(u=>`<tr><td>${esc(u.full_name||'–')}</td><td>${esc(u.email)}</td>
    <td><select data-uid="${u.id}" ${u.id===me.id?'disabled title="Ne možeš mijenjati vlastitu ulogu"':''} style="width:auto">
      ${[['ceka','čeka odobrenje'],['kuhar','kuhar'],['admin','admin']].map(([v,l])=>`<option value="${v}" ${u.role===v?'selected':''}>${l}</option>`).join('')}
    </select></td><td class="mut">${fmtDT(u.created_at)}</td></tr>`).join('');
}
$('#uRows').addEventListener('change',async e=>{
  const s=e.target.closest('select[data-uid]');if(!s)return;
  const{error}=await sb.from('profiles').update({role:s.value}).eq('id',s.dataset.uid);
  if(error){toast(errMsg(error),1);return loadUsers()}toast('Uloga promijenjena');
});

/* ================= START ================= */
(async()=>{
  $('#aLogo').src=LOGO_ICON;$('#aWord').src=LOGO_WORD;$('#hLogo').src=LOGO_ICON;$('#hWord').src=LOGO_WORD;
  if(!C.url||/YOUR-PROJECT/.test(C.url)||!C.anonKey||/YOUR-ANON/.test(C.anonKey))return show('vSetup');
  const recovering=/type=recovery/.test(location.hash);
  sb=window.supabase.createClient(C.url,C.anonKey);
  sb.auth.onAuthStateChange(ev=>{if(ev==='PASSWORD_RECOVERY'){authMode('reset','Upiši novu lozinku.');show('vAuth')}});
  const assets=loadRenderAssets();
  const{data:{session}}=await sb.auth.getSession();
  await assets;syncUI();
  if(recovering){authMode('reset','Upiši novu lozinku.');return show('vAuth')}
  if(session)await enter();else{authMode('login');show('vAuth')}
  if(document.fonts)document.fonts.ready.then(()=>{if(RS)preview()});
})();
}
