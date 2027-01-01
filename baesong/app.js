'use strict';
{
const DB=supabase.createClient('https://sgngttjtdvfsvmkpeapt.supabase.co','sb_publishable_p5DRy4MmvPWz8lhJKmJjdA_JvYdS9xU',{auth:{storageKey:'baesong-auth',detectSessionInUrl:false}});
const {km,placeKey}=Core,$=s=>document.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const COL=['#6a1b9a','#00838f','#5d4037','#c2185b','#37474f','#827717','#283593','#00695c','#bf360c','#455a64','#8e24aa','#33691e'];
const SP={urgent:['긴급','#e02020'],normal:['보통','#1769e0'],slow:['천천히','#1f9d4d']};
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const HUB={lat:35.868,lng:128.6},isFar=c=>km(c,HUB)>30;
let S={cust:[],courses:[],depot:null},base=null,drivers=[],admin=false,jsKey='',me=null;
let tab='course',sel=null,q='',filt='all',past=[],pick=null,brush=null,map=null,pop=null,flags=new Map(),linesOn=[],homeO=null,hit=null,state='ok',roads=new Map(),pri=true;
const GS=['국대(매)','국대(2)'],GX={'국대(매)':'국매','국대(2)':'국2'},VK='baesong-view';
// 분류별 보이기/가리기는 기기마다 따로 기억한다. 코스에 담긴 업체는 가려도 항상 보인다.
let view={offs:[],hid:[]};try{const v=JSON.parse(localStorage.getItem(VK));if(v&&Array.isArray(v.hid))view={offs:Array.isArray(v.offs)?v.offs:v.off?GS.slice():[],hid:v.hid}}catch{}
const gs=()=>[...new Set([...GS,...S.cust.map(c=>c.grp).filter(Boolean)])].filter(g=>gd(g).length),gd=g=>S.cust.filter(c=>g?c.grp===g:c.grp);
const shown=c=>!view.offs.includes(c.grp)&&!view.hid.includes(c.id),vis=c=>!c.grp||shown(c)||!!owner(c.id);
function setView(fn){fn();try{localStorage.setItem(VK,JSON.stringify(view))}catch{}closePop();draw()}
const freeIds=g=>{const s=new Set(gd(g).map(c=>c.id));return view.hid.filter(x=>!s.has(x))};
function viewAll(g,on){setView(()=>view={offs:[...view.offs.filter(x=>x!==g),...(on?[]:[g])],hid:freeIds(g)})}
function viewOne(id,on){setView(()=>{const g=C(id).grp;if(view.offs.includes(g))view={offs:view.offs.filter(x=>x!==g),hid:[...freeIds(g),...gd(g).map(c=>c.id)]};view.hid=view.hid.filter(x=>x!==id);if(!on)view.hid.push(id);if(gd(g).every(c=>view.hid.includes(c.id)))view={offs:[...view.offs,g],hid:freeIds(g)}})}
const copyS=x=>JSON.parse(JSON.stringify(x));

// ---------- 깃발
function svg(sp,n='',c='#30363f',w=28,g=false){const y=g&&(!SP[sp]||sp==='normal'),f=y?'#e3a81c':SP[sp]?.[1]||SP.normal[1];
  const cloth={urgent:'M5 2 L37 12 L5 23Z',normal:'M5 3 H35 V22 H5Z',slow:'M5 3 H36 L29 12.5 L36 22 H5Z'}[sp]||'M5 3 H35 V22 H5Z',x=sp==='urgent'?14:sp==='slow'?17:20;
  return `<svg width="${w}" height="${w*44/38}" viewBox="0 0 38 44" aria-hidden="true"><path d="${cloth}" fill="${f}" stroke="${g&&!y?'#ffc933':'#fff'}" stroke-width="${g&&!y?3:1.5}" stroke-linejoin="round"/><rect x="3" y="1" width="3" height="38" rx="1.5" fill="#262b33"/><circle cx="4.5" cy="39" r="4.5" fill="${c}" stroke="#fff" stroke-width="1.5"/>${n!==''?`<text x="${x}" y="${sp==='urgent'?17:18}" text-anchor="middle" font-size="${/^국./.test(n)?(sp==='urgent'?10:12.5):sp==='urgent'?13.5:16}" font-weight="700" fill="${y?'#2e1f00':'#fff'}" font-family="sans-serif">${n}</text>`:''}</svg>`}
const spBtns=(cur,attr)=>Object.entries(SP).map(([k,v])=>`<button type="button" ${attr(k)} aria-pressed="${k===cur}">${svg(k,'','#30363f',19)}${v[0]}</button>`).join('');

// ---------- 서버 저장
const toCust=r=>({id:r.id,n:r.name,a:r.addr,p:r.phone,lat:r.lat,lng:r.lng,x:r.approx,speed:r.speed,grp:r.grp||''});
const fromCust=c=>({id:c.id,name:c.n,addr:c.a||'',phone:c.p||'',lat:c.lat,lng:c.lng,approx:!!c.x,speed:c.speed||'normal',grp:c.grp||'',updated_at:new Date().toISOString()});
const toCourse=r=>({id:r.id,name:r.name,color:r.color,sort:r.sort,stops:r.stops||[],driver:r.driver_id,first:r.first_id,last:r.last_id});
const fromCourse=(k,i)=>({id:k.id,name:k.name,color:k.color,sort:i,stops:k.stops,driver_id:k.driver||null,first_id:k.first||null,last_id:k.last||null,updated_at:new Date().toISOString()});
const ok=r=>{if(r.error)throw r.error;return r.data};
async function load(){
  const [c,k,s,m]=await Promise.all([DB.from('route_customers').select('*').order('name').limit(5000),DB.from('route_courses').select('*').order('sort'),DB.from('route_settings').select('*').eq('id',1).maybeSingle(),DB.from('route_members').select('user_id,name,login_id,role').order('name')]).then(a=>a.map(ok));
  S={cust:c.map(toCust),courses:k.map(toCourse),depot:s?.depot||null};const ids=new Set(S.cust.map(c=>c.id));
  S.courses.forEach((x,i)=>{x.stops=x.stops.filter(id=>ids.has(id));x.sort=i});
  jsKey=s?.kakao_js_key||'';drivers=m.filter(x=>x.role==='driver');base=copyS(S)}
let queue=Promise.resolve(),pending=0;
function save(){pending++;state='saving';queue=queue.then(async()=>{const now=copyS(S);now.courses.forEach((k,i)=>k.sort=i);
    const c=Core.diff(base.cust,now.cust),k=Core.diff(base.courses,now.courses);
    if(c.up.length)ok(await DB.from('route_customers').upsert(c.up.map(fromCust)));
    if(k.up.length)ok(await DB.from('route_courses').upsert(k.up.map(x=>fromCourse(x,x.sort))));
    if(k.del.length)ok(await DB.from('route_courses').delete().in('id',k.del));
    for(let i=0;i<c.del.length;i+=100)ok(await DB.from('route_customers').delete().in('id',c.del.slice(i,i+100)));
    if(JSON.stringify(now.depot)!==JSON.stringify(base.depot))ok(await DB.from('route_settings').update({depot:now.depot,updated_at:new Date().toISOString()}).eq('id',1));
    base=now;state='ok'}).catch(e=>{console.error(e);state='fail'}).finally(()=>{pending--;foot()});foot();return queue}
addEventListener('beforeunload',e=>{if(pending||state==='fail')e.preventDefault()});
addEventListener('visibilitychange',async()=>{if(document.visibilityState==='visible'&&me&&!pending&&state==='ok'&&!$('#dlg').open&&!pick&&!document.activeElement?.matches('input,select')){const was=JSON.stringify(S);try{await load();if(JSON.stringify(S)!==was){past=[];if(!K(sel))sel=null;draw()}}catch{}}});
function change(fn,msg){if(!admin)return;past.push(JSON.stringify(S));if(past.length>40)past.shift();fn();save();draw();if(msg)toast(msg,true)}
function undo(){if(!past.length)return;S=JSON.parse(past.pop());if(!K(sel))sel=null;closePop();save();draw();toast('되돌렸습니다')}
let tt;function toast(m,u){const t=$('#toast');t.innerHTML=`<span>${esc(m)}</span>`+(u?'<button id="t-undo">되돌리기</button>':'');t.hidden=false;if(u)$('#t-undo').onclick=undo;clearTimeout(tt);tt=setTimeout(()=>t.hidden=true,5000)}
const WHY={nokey:'카카오 REST API 키가 아직 등록되지 않았습니다',badkey:'카카오가 REST API 키를 거절했습니다',quota:'오늘 쓸 수 있는 카카오 무료 조회량을 다 썼습니다',noroute:'카카오가 이 경로를 찾지 못했습니다',exists:'이미 있는 아이디입니다',weak:'비밀번호가 너무 단순합니다',input:'아이디는 영문·숫자 3~20자, 비밀번호는 8자 이상이어야 합니다'};
async function api(action,body){const r=await DB.functions.invoke('route-api',{body:{action,...body}});if(r.error)throw Error('server');if(r.data.error)throw Error(r.data.error);return r.data}
const why=e=>WHY[e.message]||'서버에 연결하지 못했습니다';

// ---------- 코스 계산
const C=id=>S.cust.find(c=>c.id===id),K=id=>S.courses.find(k=>k.id===id),owner=id=>S.courses.find(k=>k.stops.includes(id));
const stopsOf=k=>k.stops.map(C).filter(c=>c&&c.lat!==null);
const route=k=>Core.legs([...(S.depot?[S.depot]:[]),...stopsOf(k)]);
const sig=k=>route(k).map(placeKey).join('|');
// 카카오 정책에 따라 도로 결과는 화면이 열려 있는 동안만 들고 있고 저장하지 않는다
function road(k){const p=route(k),s=sig(k);if(p.length<2)return null;let r=roads.get(s);if(!r){r={wait:true};roads.set(s,r);
    api('directions',{points:p.map(x=>({x:x.lng,y:x.lat}))}).then(d=>Object.assign(r,{wait:false,km:d.distance/1000,min:Math.round(d.duration/60),path:d.path}),e=>{Object.assign(r,{wait:false,err:why(e)});setTimeout(()=>roads.delete(s),60000)}).finally(()=>{side();lines()})}return r}
const mins=m=>m>=60?`${Math.floor(m/60)}시간 ${m%60}분`:`${m}분`;
function sumText(k){if(!k.stops.length)return'';const r=road(k);if(!r)return'';return r.wait?'도로 거리 계산 중':r.err?`어림 ${Core.rough(route(k)).toFixed(0)}km`:`${r.km.toFixed(1)}km · ${mins(r.min)}`}
const nextColor=()=>COL.find(c=>!S.courses.some(k=>k.color===c))||COL[S.courses.length%COL.length];
function newName(){let i=1;while(S.courses.some(k=>k.name===i+'코스'))i++;return i+'코스'}
const ends=k=>[k.first,k.last].map(x=>x&&k.stops.includes(x)&&C(x)?.lat!=null?x:null);
async function sortCourse(){const k=copyS(K(sel)),[first,last]=ends(k),list=stopsOf(k),P=Core.places(list,S.depot);let mat=null,note='';
  if(P.length>60)note=' (60곳이 넘어 어림 거리로 정리했습니다)';
  else if(P.length>1){toast('도로 거리를 재는 중입니다…');try{mat=(await api('matrix',{points:P.map(p=>({x:p.lng,y:p.lat}))})).matrix.map(r=>r.map(v=>v===null?null:v/1000))}catch(e){note=` (${why(e)}. 어림 거리로 정리했습니다)`}}
  const now=K(k.id);if(!now||now.stops.join()!==k.stops.join()||ends(now).join()!==[first,last].join())return;
  const best=Core.order(list,S.depot,mat,pri,first,last),o=best.map(c=>c.id),a=Core.total(list,S.depot,mat),z=Core.total(best,S.depot,mat),rest=k.stops.filter(x=>C(x).lat===null);
  if(o.join()===stopsOf(k).map(c=>c.id).join())return toast('지금 순서가 가장 좋습니다. 약 '+z.toFixed(1)+'km'+note);
  change(()=>{K(k.id).stops=[...o,...rest]},`추천 순서로 바꿨습니다. 약 ${a.toFixed(1)}km → ${z.toFixed(1)}km${note}`)}

// ---------- 왼쪽 화면
function draw(){side();flagsDraw();lines();legend()}
function foot(){$('#foot').innerHTML=state==='saving'?'저장 중…':state==='fail'?'<span class="warn">저장하지 못했습니다.</span> <button id="f-re">다시 저장</button>':admin?'저장됨':esc(me?.name||'');if($('#f-re'))$('#f-re').onclick=save}
function side(){
  for(const t of['course','cust'])$('#tab-'+t).setAttribute('aria-selected',tab===t);
  $('.tabs').hidden=$('#undo').hidden=!admin;$('#tab-cust').textContent='거래처 '+S.cust.filter(c=>!c.grp).length+(gd().length?' + '+gd().length:'');$('#undo').disabled=!past.length;
  const ae=document.activeElement;if(ae?.id==='kname'&&ae.value!==K(sel)?.name)return;
  const b=$('#body'),top=b.scrollTop,foc=ae?.id==='q';
  b.innerHTML=admin?(tab==='course'?courseHTML():custHTML()):driverHTML();document.querySelectorAll('[data-some]').forEach(x=>x.indeterminate=true);b.scrollTop=top;
  if(foc){const i=$('#q');i?.focus();i?.setSelectionRange(q.length,q.length)}foot()}
function setup(){
  if(!S.cust.length)return `<div class="setup"><b>거래처 자료를 넣어 주세요</b><br>받으신 거래처 자료 파일이나, 예전 앱에서 저장한 백업 파일을 고르면 됩니다.<div class="row"><button class="go" data-a="import">파일 불러오기</button><button data-a="addc">직접 추가</button></div></div>`;
  return ''}
function courseHTML(){const free=S.cust.filter(c=>!owner(c.id)&&vis(c)),cur=K(sel);
  return setup()+`<div class="row"><button class="go grow" data-a="auto">자동으로 나누기</button><button data-a="addk">+ 코스</button></div>
  <div class="depot"><b>${S.depot?'출발지: '+esc(S.depot.n):'출발지가 아직 없습니다'}</b><button data-a="depot">${S.depot?'바꾸기':'출발지 정하기'}</button></div>
  ${gs().map(g=>gdBar(g,true)).join('')}<p class="hint">${cur?`지도에서 깃발을 누르면 <b>${esc(cur.name)}</b>에 담기고, 다시 누르면 빠집니다.`:'코스를 고르면 깃발을 눌러 담을 수 있습니다.'}</p>`+
  S.courses.map(k=>{const on=k.id===sel,n=k.stops.length,t=sumText(k);return `<section class="course${on?' on':''}" style="--c:${k.color}"><button class="chead" data-a="sel" data-k="${esc(k.id)}" aria-expanded="${on}"><span class="dot"></span><b>${esc(k.name)}</b><span>${n}곳${t?' · '+t:''}</span></button>${on?inner(k):''}</section>`}).join('')+
  `<p class="hint">미배정 ${free.length}곳 <button data-a="showfree" style="margin-left:6px">목록 보기</button></p>`}
function nav(k){const ls=kakaoLinks(k);return ls.length?`<div class="acts">${ls.map((l,i)=>`<a class="btn" target="_blank" rel="noopener" href="${esc(l)}">카카오맵 길찾기${ls.length>1?' '+(i+1):''}</a>`).join('')}</div>`:''}
function inner(k){const r=k.stops.length?road(k):null,dis=n=>k.stops.length<n?'disabled':'';
  return `<div class="cin"><div class="row"><input id="kname" aria-label="코스 이름" value="${esc(k.name)}" maxlength="20"><select id="kdriver" aria-label="담당 기사"><option value="">기사 미정</option>${drivers.map(d=>`<option value="${d.user_id}" ${d.user_id===k.driver?'selected':''}>${esc(d.name)} 기사</option>`).join('')}</select></div>
  ${r?.err?`<p class="hint warn">${esc(r.err)}. 지금 거리는 직선으로 어림한 값입니다.</p>`:''}
  <div class="acts"><button data-a="copy" ${dis(1)}>기사용 복사</button><button data-a="clear" ${dis(1)}>비우기</button><button data-a="delk">코스 삭제</button></div>
  ${k.stops.length>1?ladder(k):''}<label class="opt"><input type="checkbox" id="pri" ${pri?'checked':''}>긴급은 먼저, 천천히는 나중에 들르기</label>${nav(k)}
  <ol>${k.stops.map((id,i)=>{const c=C(id);return `<li class="stop" draggable="true" data-i="${i}"><span class="num">${i+1}</span><button class="nm" data-a="fly" data-c="${esc(id)}">${id===ends(k)[0]?'<em>첫</em>':id===ends(k)[1]?'<em>끝</em>':''}${esc(c.n)}<small${c.lat===null?' class="warn"':''}>${c.lat===null?'지도 위치 없음':esc(c.a)}</small></button><button class="fb" data-a="cycle" data-c="${esc(id)}" title="깃발 바꾸기: 지금 ${SP[c.speed][0]}" aria-label="깃발 바꾸기, 지금 ${SP[c.speed][0]}">${svg(c.speed,'','#30363f',22,!!c.grp)}</button><button class="mini" data-a="up" data-i="${i}" aria-label="위로" ${i?'':'disabled'}>▲</button><button class="mini" data-a="down" data-i="${i}" aria-label="아래로" ${i<k.stops.length-1?'':'disabled'}>▼</button><button class="mini" data-a="out" data-c="${esc(id)}" aria-label="코스에서 빼기">✕</button></li>`}).join('')||'<li class="hint">아직 담긴 업체가 없습니다.</li>'}</ol></div>`}
function ladder(k){const[f,l]=ends(k),opt=(cur,no,t)=>`<option value="">${t}</option>`+k.stops.map(C).filter(c=>c.lat!==null).map(c=>`<option value="${esc(c.id)}" ${c.id===cur?'selected':''} ${c.id===no?'disabled':''}>${esc(c.n)}</option>`).join('');
  return `<div class="ends"><label for="k-f">첫 업체</label><select id="k-f">${opt(f,l,'알아서 추천')}</select><label for="k-l">마지막 업체</label><select id="k-l">${opt(l,f,'알아서 추천')}</select><button class="go" data-a="sort">순서 추천받기</button></div>`}
function driverHTML(){if(!S.courses.length)return'<p class="hint">아직 배정된 코스가 없습니다. 사장님께 확인해 주세요.</p>';
  return S.courses.map(k=>`<section style="--c:${k.color};margin-bottom:22px"><div class="row"><span class="dot"></span><b style="font-size:19px">${esc(k.name)}</b></div><p class="sum"><b>${k.stops.length}곳</b> ${sumText(k)}</p>${nav(k)}
  <ol>${k.stops.map((id,i)=>{const c=C(id),tel=c.p.replace(/[^\d+]/g,'');return `<li class="stop"><span class="num">${i+1}</span>${svg(c.speed,'','#30363f',22,!!c.grp)}<button class="nm" data-a="fly" data-c="${esc(id)}">${esc(c.n)}<small>${esc(c.a)}</small></button>${tel?`<a href="tel:${tel}">전화</a>`:''}${c.lat!==null?`<a target="_blank" rel="noopener" href="https://map.kakao.com/link/to/${linkPt(c)}">안내</a>`:''}</li>`}).join('')}</ol></section>`).join('')}
function gdBar(g,pick){const L=gd(g),n=L.length;if(!n)return'';const v=L.filter(shown).length;return `<div class="gd"><label><input type="checkbox" data-gg="${esc(g)}" ${v?'checked':''} ${v&&v<n?'data-some':''}>${esc(g)} <small>${v}/${n}곳 보임</small></label>${pick?`<button data-a="gdlist" data-g="${esc(g)}">골라서 보기</button>`:''}</div>`}
const zip=s=>String(s||'').toLowerCase().replace(/\s/g,''),CHO='ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ',cho=s=>[...s].map(c=>{const n=c.charCodeAt(0)-44032;return n>=0&&n<11172?CHO[Math.floor(n/588)]:c}).join('');
const hitQ=(c,t)=>{const n=zip(c.n);return n.includes(t)||(/[ㄱ-ㅎ]/.test(t)&&cho(n).includes(cho(t)))||zip(c.a).includes(t)||(/^[\d-]{3,}$/.test(t)&&c.p.replace(/\D/g,'').includes(t.replace(/\D/g,'')))};
const nofix=c=>c.lat===null||c.x;
function custHTML(){const fg=filt.startsWith('g:')?filt.slice(2):'',F={all:c=>!c.grp,...Object.fromEntries(gs().map(g=>['g:'+g,c=>c.grp===g])),free:c=>!owner(c.id)&&vis(c),fix:nofix},t=zip(q);
  if(!F[filt])filt='all';const L=S.cust.filter(c=>(F[filt](c)||(t&&filt==='all'))&&(!t||hitQ(c,t)));
  const chip=(f,l)=>`<button data-a="filt" data-f="${esc(f)}" aria-pressed="${filt===f}">${l} ${S.cust.filter(F[f]).length}</button>`;
  return setup()+`<div class="row"><input id="q" class="grow" placeholder="업체명, 주소, 전화 찾기" aria-label="거래처 찾기" value="${esc(q)}"><button class="go" data-a="addc" style="flex:none;height:42px">+ 추가</button></div>
  <div class="chips">${chip('all','기본')}${gs().map(g=>chip('g:'+g,esc(g))).join('')}${chip('free','미배정')}${chip('fix','위치 확인')}</div>${filt==='fix'&&S.cust.some(c=>nofix(c)&&c.a)?'<button data-a="geoall">주소로 위치 다시 찾기</button>':''}
  ${fg?gdBar(fg)+`<div class="acts"><button data-a="gdon" data-g="${esc(fg)}">모두 보이기</button><button data-a="gdoff" data-g="${esc(fg)}">모두 가리기</button></div>`:''}
  <ul id="cl">${L.map(c=>{const k=owner(c.id);return `<li class="cust">${fg?`<input type="checkbox" class="ck" data-gd="${esc(c.id)}" ${vis(c)?'checked':''} ${k?'disabled title="코스에 담긴 업체는 항상 보입니다"':''} aria-label="${esc(c.n)} 지도에 보이기">`:''}<button class="fb" data-a="cycle" data-c="${esc(c.id)}" title="깃발 바꾸기" aria-label="깃발 바꾸기, 지금 ${SP[c.speed][0]}">${svg(c.speed,'','#30363f',22,!!c.grp)}</button><button class="nm" data-a="fly" data-c="${esc(c.id)}">${esc(c.n)}<small>${c.grp&&!fg?`<b class="gt">${esc(c.grp)}</b> `:''}${esc(c.a||'주소 없음')}</small>${nofix(c)?`<small class="warn">${c.lat===null?'지도에 없음. 수정에서 위치를 정하세요':'위치가 대략적입니다. 확인하세요'}</small>`:''}</button>${k?`<span class="tag" style="--c:${k.color}">${esc(k.name)}</span>`:''}<button data-a="edit" data-c="${esc(c.id)}" style="flex:none;font-size:14px;padding:0 9px">수정</button><button class="mini" data-a="delc" data-c="${esc(c.id)}" aria-label="${esc(c.n)} 삭제">✕</button></li>`}).join('')||'<li class="hint">맞는 거래처가 없습니다.</li>'}</ul>`}
const linkPt=p=>encodeURIComponent(p.n.replace(/[,\/]/g,' ').slice(0,30))+','+p.lat+','+p.lng;
function kakaoLinks(k){const p=route(k);if(!p.length)return[];if(p.length===1)return['https://map.kakao.com/link/to/'+linkPt(p[0])];const o=[];for(let i=0;i<p.length-1;i+=6)o.push('https://map.kakao.com/link/by/car/'+p.slice(i,i+7).map(linkPt).join('/'));return o}
function sheet(k){const t=sumText(k);return `[${k.name}] ${k.stops.length}곳${t?' · '+t:''}\n`+(S.depot?`출발: ${S.depot.n}\n`:'')+k.stops.map((id,i)=>{const c=C(id);return `${i+1}. ${c.n}${c.speed!=='normal'?` (${SP[c.speed][0]})`:''}\n   ${c.a||'주소 없음'}${c.p?'\n   '+c.p:''}`}).join('\n')}
async function copy(t){try{await navigator.clipboard.writeText(t);toast('복사했습니다. 카카오톡에 붙여넣으세요.')}catch{box(`<h2>아래 내용을 복사하세요</h2><textarea id="cp" readonly style="width:100%;height:280px;font:inherit">${esc(t)}</textarea><div class="end"><button data-close>닫기</button></div>`);$('#cp').select()}}

// ---------- 누르기
function act(e){const b=e.target.closest('[data-a]');if(!b)return;const d=b.dataset,i=+d.i,swap=(x,y)=>change(()=>{const s=K(sel).stops;[s[x],s[y]]=[s[y],s[x]]});
  ({sel(){sel=sel===d.k?null:d.k;closePop();draw();if(sel)fit(route(K(sel)))},
  addk(){change(()=>{const n={id:uid(),name:newName(),color:nextColor(),sort:0,stops:[],driver:null};S.courses.push(n);sel=n.id})},
  delk(){const n=K(sel).name;change(()=>{S.courses=S.courses.filter(x=>x.id!==sel);sel=null},`${n} 삭제했습니다`)},
  clear(){const n=K(sel).name;change(()=>K(sel).stops=[],`${n} 비웠습니다`)},
  async sort(){b.disabled=true;await sortCourse();b.disabled=false},copy(){copy(sheet(K(sel)))},up(){swap(i,i-1)},down(){swap(i,i+1)},
  out(){change(()=>K(sel).stops=K(sel).stops.filter(x=>x!==d.c))},fly(){fly(d.c)},auto:autoBox,depot:depotBox,import:importFile,geoall,
  showfree(){tab='cust';filt='free';q='';side();$('#body').scrollTop=0},filt(){filt=d.f;side();$('#body').scrollTop=0},
  gdlist(){tab='cust';filt='g:'+d.g;q='';side();$('#body').scrollTop=0},gdon(){viewAll(d.g,true)},gdoff(){viewAll(d.g,false)},
  addc(){custBox()},edit(){closePop();custBox(C(d.c))},delc(){del(d.c)},
  cycle(){const o=Object.keys(SP),n=o[(o.indexOf(C(d.c).speed)+1)%3];change(()=>C(d.c).speed=n,`${C(d.c).n}: ${SP[n][0]}`)},
  speed(){change(()=>C(d.c).speed=d.s);info(at(placeKey(C(d.c))))},
  brush(){brush=brush===d.s?null:d.s;closePop();legend();bar()},popx(){closePop()},
  put(){const o=owner(d.c);change(()=>{S.courses.forEach(k=>k.stops=k.stops.filter(x=>x!==d.c));if(o?.id!==d.k)K(d.k).stops.push(d.c)});info(at(placeKey(C(d.c))))}})[d.a]?.()}
document.addEventListener('click',act);
document.addEventListener('change',e=>{const d=e.target.dataset;if(d?.gg)viewAll(d.gg,e.target.checked);if(d?.gd)viewOne(d.gd,e.target.checked)});
function del(id){const n=C(id).n;closePop();change(()=>{S.cust=S.cust.filter(c=>c.id!==id);S.courses.forEach(k=>k.stops=k.stops.filter(x=>x!==id))},`${n} 삭제했습니다`)}
for(const t of['course','cust'])$('#tab-'+t).onclick=()=>{tab=t;side();$('#body').scrollTop=0};$('#undo').onclick=undo;
const B=$('#body'),li=e=>e.target.closest?.('.stop');let from=null;
B.addEventListener('input',e=>{if(e.target.id==='q'){q=e.target.value;const d=document.createElement('div');d.innerHTML=custHTML();$('#cl').replaceWith(d.querySelector('#cl'))}});
B.addEventListener('change',e=>{const t=e.target;if(t.id==='kname'){const v=t.value.trim();t.value=v;if(v)change(()=>K(sel).name=v);else{t.value=K(sel).name}}if(t.id==='kdriver')change(()=>K(sel).driver=t.value||null);if(t.id==='pri')pri=t.checked;
  if(t.id==='k-f'||t.id==='k-l'){change(()=>K(sel)[t.id==='k-f'?'first':'last']=t.value||null);if(ends(K(sel)).every(Boolean))sortCourse()}});
B.addEventListener('dragstart',e=>{const l=li(e);if(l&&admin){from=+l.dataset.i;e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain','')}});
B.addEventListener('dragover',e=>{const l=li(e);if(l&&from!==null){e.preventDefault();B.querySelectorAll('.over').forEach(x=>x.classList.remove('over'));l.classList.add('over')}});
B.addEventListener('drop',e=>{const l=li(e);if(l&&from!==null){e.preventDefault();const to=+l.dataset.i,f=from;if(to!==f)change(()=>{const s=K(sel).stops,[x]=s.splice(f,1);s.splice(to>f?to-1:to,0,x)})}from=null});
B.addEventListener('dragend',()=>{from=null;B.querySelectorAll('.over').forEach(x=>x.classList.remove('over'))});

// ---------- 창
const dlg=$('#dlg');function box(h){dlg.innerHTML=h;if(!dlg.open)dlg.showModal();dlg.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>dlg.close())}
function autoBox(){const has=S.cust.filter(c=>c.lat!==null&&vis(c)),far=has.filter(isFar),free=has.filter(c=>!owner(c.id));
  box(`<h2>자동으로 나누기</h2><p style="margin:0">지도에 보이는 업체만 가까운 곳끼리 묶습니다. 나눈 뒤 코스를 열어 "순서 추천받기"를 누르면 도로 거리로 순서를 다시 잡습니다.</p>
  <label for="a-n">차량(코스) 수</label><input id="a-n" type="number" inputmode="numeric" min="1" max="12" value="${Math.max(1,Math.min(12,S.courses.length||3))}"><label>대상</label>
  <label class="opt"><input type="radio" name="w" id="w-all" checked>전체 ${has.length}곳을 새로 나누기 (지금 코스는 지워짐)</label>
  <label class="opt"><input type="radio" name="w" id="w-free" ${free.length?'':'disabled'}>미배정 ${free.length}곳만 새 코스로 나누기</label>
  <label class="opt"><input type="checkbox" id="a-far" checked>대구 중심에서 30km 넘는 ${far.length}곳은 빼기</label>
  <div class="end"><button data-close>취소</button><button class="go" id="a-go">나누기</button></div>`);
  $('#a-go').onclick=()=>{const n=Math.max(1,Math.min(12,parseInt($('#a-n').value)||1)),all=$('#w-all').checked,cut=$('#a-far').checked,list=(all?has:free).filter(c=>!cut||!isFar(c));dlg.close();if(!list.length)return toast('나눌 업체가 없습니다');closePop();
    change(()=>{const g=Core.split(list,n).map(x=>Core.order(x,S.depot,null,pri)),old=S.courses;if(all)S.courses=[];g.forEach((s,i)=>S.courses.push({id:uid()+i,name:newName(),color:nextColor(),sort:0,stops:s.map(c=>c.id),driver:all?old[i]?.driver||null:null}));sel=null},`${list.length}곳을 나눴습니다`);fitAll()}}
const geo=a=>new Promise(r=>{if(!map)return r([]);const t=a.replace(/\(.*$/,'').replace(/,.*$/,'').trim();new kakao.maps.services.Geocoder().addressSearch(t,(x,s)=>{if(s===kakao.maps.services.Status.OK)return r(x.map(v=>({t:v.road_address?.address_name||v.address_name,lat:+v.y,lng:+v.x,exact:v.address_type==='ROAD_ADDR'||v.address_type==='REGION_ADDR'})));
  new kakao.maps.services.Places().keywordSearch(a,(y,z)=>r(z===kakao.maps.services.Status.OK?y.slice(0,5).map(v=>({t:v.place_name+' · '+(v.road_address_name||v.address_name),lat:+v.y,lng:+v.x,exact:false})):[]))})});
async function geoall(){if(!map)return toast('카카오 지도가 열린 뒤에 쓸 수 있습니다');const L=S.cust.filter(c=>nofix(c)&&c.a),f=[];for(const c of L){const r=(await geo(c.a)).find(x=>x.exact);if(r)f.push([c.id,r])}
  if(!f.length)return toast('주소로 정확히 찾은 곳이 없습니다. 수정에서 직접 찍어 주세요');change(()=>f.forEach(([id,r])=>Object.assign(C(id),{lat:r.lat,lng:r.lng,x:false})),`${f.length}곳의 위치를 찾았습니다`)}
function place(title,o,done,depot){const v={n:'',a:'',p:'',lat:null,lng:null,speed:'normal',grp:filt.startsWith('g:')&&tab==='cust'&&!o?filt.slice(2):'',...o};
  const show=()=>{box(`<h2>${title}</h2><form id="pf"><label for="f-n">이름</label><input id="f-n" required maxlength="60" value="${esc(v.n)}">
  <label for="f-a">주소</label><div class="row"><input id="f-a" class="grow" value="${esc(v.a)}" placeholder="대구 북구 매천로 1"><button type="button" id="f-s" style="flex:none;height:42px">주소 찾기</button></div><div class="hits" id="f-h"></div>
  ${depot?'':`<label for="f-p">전화</label><input id="f-p" inputmode="tel" value="${esc(v.p)}"><label for="f-g">분류</label><select id="f-g"><option value="">기본</option>${[...new Set([...GS,...gs()])].map(g=>`<option ${v.grp===g?'selected':''}>${esc(g)}</option>`).join('')}</select><label>배송 시간</label><div class="sp">${spBtns(v.speed,k=>`data-s="${k}"`)}</div>`}
  <label>지도 위치</label><div class="row"><span id="f-w" class="grow${v.lat===null?' warn':''}">${v.lat===null?'아직 정하지 않았습니다':'정해졌습니다'}</span><button type="button" id="f-m">지도에서 찍기</button></div>
  <div class="end">${o?.id?'<button type="button" class="left warn" id="f-d">삭제</button>':''}<button type="button" data-close>취소</button><button class="go">저장</button></div></form>`);
    const keep=()=>{v.n=$('#f-n').value.trim();v.a=$('#f-a').value.trim();v.p=$('#f-p')?.value.trim()||'';v.grp=$('#f-g')?.value||''};
    const set=(la,ln)=>{v.lat=la;v.lng=ln;v.x=false};
    dlg.querySelectorAll('.sp button').forEach(b=>b.onclick=()=>{v.speed=b.dataset.s;dlg.querySelectorAll('.sp button').forEach(x=>x.setAttribute('aria-pressed',x===b))});
    $('#f-m').onclick=()=>{if(!map)return toast('카카오 지도가 열린 뒤에 쓸 수 있습니다');keep();dlg.close();closePop();brush=null;legend();pick={ok(p){set(p.lat,p.lng);pick=null;bar();show()},no(){pick=null;bar();show()}};bar();if(v.lat!==null)goTo(v,3)};
    if($('#f-d'))$('#f-d').onclick=()=>{dlg.close();del(o.id)};
    const find=async()=>{const t=$('#f-a').value.trim(),h=$('#f-h');if(!t)return $('#f-a').focus();if(!map){h.textContent='카카오 지도가 열린 뒤에 쓸 수 있습니다.';return}h.textContent='찾는 중…';const j=await geo(t);if(!h.isConnected)return;
      h.innerHTML=j.map((x,i)=>`<button type="button" data-h="${i}">${esc(x.t)}</button>`).join('')||'찾지 못했습니다. 주소를 확인하거나 지도에서 찍으세요.';
      h.querySelectorAll('[data-h]').forEach(b=>b.onclick=()=>{const x=j[+b.dataset.h];set(x.lat,x.lng);h.innerHTML='';const w=$('#f-w');w.textContent='정해졌습니다: '+x.t;w.classList.remove('warn')})};
    $('#f-s').onclick=find;$('#f-a').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();find()}};
    $('#pf').onsubmit=async e=>{e.preventDefault();keep();if(!v.n)return;if(v.lat===null&&v.a&&map){const r=(await geo(v.a)).find(x=>x.exact);if(r)set(r.lat,r.lng)}if(depot&&v.lat===null)return toast('주소를 찾거나 지도에서 위치를 찍어 주세요');dlg.close();done(v)}};show()}
function custBox(c){place(c?'거래처 수정':'거래처 추가',c,v=>{const id=c?.id||uid();change(()=>{if(c)Object.assign(C(id),v);else S.cust.push({...v,id,x:false})},`${v.n} ${c?'저장':'추가'}했습니다`);if(v.lat!==null){hit=id;flagsDraw();goTo(v,4)}})}
function depotBox(){place('출발지',S.depot||{n:'본사'},v=>change(()=>S.depot={n:v.n,a:v.a,lat:v.lat,lng:v.lng},'출발지를 정했습니다'),true)}
function importFile(){const i=document.createElement('input');i.type='file';i.accept='.json';i.onchange=async()=>{let j;try{j=JSON.parse(await i.files[0].text())}catch{}
    const c=Array.isArray(j)?j:j?.cust;if(!Array.isArray(c)||!c.every(x=>typeof x.id==='string'&&typeof x.n==='string'))return toast('거래처 자료 파일이 아닙니다');const ids=new Set(c.map(x=>x.id));
    const num=x=>Number.isFinite(x)?x:null;
    change(()=>{S.cust=c.map(x=>({id:x.id,n:x.n.slice(0,80),a:x.a||'',p:x.p||'',lat:num(x.lng)===null?null:num(x.lat),lng:num(x.lat)===null?null:num(x.lng),x:!!x.x,speed:SP[x.speed]?x.speed:'normal',grp:typeof x.grp==='string'?x.grp.slice(0,30):''}));
      S.courses=(j.courses||[]).map((k,n)=>({id:String(k.id),name:String(k.name).slice(0,30),color:/^#[0-9a-f]{6}$/i.test(k.color)?k.color:COL[n%12],sort:n,stops:(k.stops||[]).filter(x=>ids.has(x)),driver:null}));
      if(!S.courses.length)S.courses=[1,2,3].map(n=>({id:uid()+n,name:n+'코스',color:COL[n-1],sort:n-1,stops:[],driver:null}));if(j.depot&&Number.isFinite(j.depot.lat)&&Number.isFinite(j.depot.lng))S.depot=j.depot},`거래처 ${c.length}곳을 불러왔습니다`);fitAll()};i.click()}
$('#menu').onclick=()=>{box(`<h2>메뉴</h2>${admin?`<div class="row" style="flex-wrap:wrap"><button id="m-l">기본 거래처 목록</button><button id="m-d">기사님 계정</button><button id="m-k">카카오 지도 키</button><button id="m-b">백업 저장</button></div>`:''}${isApp()?'':'<div class="row" style="margin-top:8px"><button data-app>앱으로 설치</button></div>'}<div class="end"><button class="left" id="m-o">로그아웃</button><button data-close>닫기</button></div>`);
  $('#m-o').onclick=async()=>{await queue;await DB.auth.signOut({scope:'local'});location.reload()};if(!admin)return;$('#m-l').onclick=baseBox;$('#m-d').onclick=driverBox;$('#m-k').onclick=keyBox;
  $('#m-b').onclick=()=>{const a=document.createElement('a'),d=new Date();a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download=`배송코스_${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}.json`;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000)}};
async function baseBox(){const r=await DB.from('route_base').select('customers,saved_at').eq('id',1).maybeSingle();if(r.error)return toast('기본 목록을 불러오지 못했습니다');const L=(r.data?.customers||[]).map(c=>({...c,grp:''})),mine=S.cust.filter(c=>!c.grp),now=new Set(mine.map(c=>c.id)),ids=new Set(L.map(c=>c.id)),gone=L.filter(c=>!now.has(c.id)).length,add=mine.filter(c=>!ids.has(c.id)).length;
  box(`<h2>기본 거래처 목록</h2><p style="margin:0">저장된 기본 목록은 <b>${L.length}곳</b>${r.data?` (${new Date(r.data.saved_at).toLocaleDateString('ko-KR')} 저장)`:''}, 지금 목록은 <b>${mine.length}곳</b>입니다.</p><p class="hint">국대 업체는 여기에 포함되지 않고, 되돌려도 그대로 남습니다.</p><p class="hint">기본 목록보다 ${add}곳 늘고 ${gone}곳 빠졌습니다.</p>
  <div class="acts"><button class="go" id="bl-s">지금 목록을 기본으로 저장</button><button id="bl-r" ${L.length?'':'disabled'}>기본 목록으로 되돌리기</button></div><p class="hint">되돌리면 그 뒤에 추가하거나 고친 거래처는 사라집니다.</p><div class="end"><button data-close>닫기</button></div>`);
  $('#bl-s').onclick=async()=>{await queue;if(state==='fail')return toast('먼저 저장 문제를 해결해 주세요');const n=mine.length,w=await DB.from('route_base').upsert([{id:1,customers:mine,saved_at:new Date().toISOString()}]);dlg.close();toast(w.error?'저장하지 못했습니다':`${n}곳을 기본 목록으로 저장했습니다`)};
  $('#bl-r').onclick=()=>{dlg.close();closePop();change(()=>{S.cust=[...copyS(L),...S.cust.filter(c=>c.grp&&!ids.has(c.id))];S.courses.forEach(k=>k.stops=k.stops.filter(x=>C(x)))},`기본 목록 ${L.length}곳으로 되돌렸습니다`)}}
function keyBox(){box(`<h2>카카오 지도 키</h2><form id="kf"><p style="margin:0">카카오 개발자 사이트의 <b>JavaScript 키</b>만 넣으세요. REST API 키나 어드민 키는 여기에 넣으면 안 됩니다.</p><label for="k-v">JavaScript 키</label><input id="k-v" value="${esc(jsKey)}" autocomplete="off" required pattern="[0-9a-fA-F]{32}" title="영문과 숫자 32자리"><div class="end"><button type="button" data-close>취소</button><button class="go">저장</button></div></form>`);
  $('#kf').onsubmit=async e=>{e.preventDefault();const r=await DB.from('route_settings').update({kakao_js_key:$('#k-v').value.trim()}).eq('id',1);if(r.error)return toast('저장하지 못했습니다');await queue;location.reload()}}
function driverBox(){box(`<h2>기사님 계정</h2><p style="margin:0">기사님은 자기에게 배정된 코스만 볼 수 있고 바꿀 수는 없습니다.</p><ul>${drivers.map(d=>`<li class="cust"><span class="nm">${esc(d.name)}<small>아이디 ${esc(d.login_id)}</small></span><button data-p="${d.user_id}">비밀번호 변경</button><button data-x="${d.user_id}" class="warn">삭제</button></li>`).join('')||'<li class="hint">아직 없습니다.</li>'}</ul>
  <form id="df"><label for="d-n">새 기사님 이름</label><input id="d-n" maxlength="30" required><label for="d-i">아이디 (영문·숫자)</label><input id="d-i" pattern="[A-Za-z0-9]{3,20}" autocapitalize="none" autocomplete="off" required><label for="d-p">비밀번호 (8자 이상)</label><input id="d-p" type="password" minlength="8" autocomplete="new-password" required><div class="end"><button type="button" data-close>닫기</button><button class="go">추가</button></div></form>`);
  const again=async m=>{drivers=ok(await DB.from('route_members').select('user_id,name,login_id,role').order('name')).filter(x=>x.role==='driver');driverBox();toast(m)},run=async(a,b,m)=>{try{await api(a,b);await again(m)}catch(e){toast(why(e))}};
  $('#df').onsubmit=e=>{e.preventDefault();run('driver_add',{name:$('#d-n').value,login_id:$('#d-i').value,password:$('#d-p').value},'기사님 계정을 만들었습니다')};
  dlg.querySelectorAll('[data-x]').forEach(b=>b.onclick=()=>{if(b.dataset.y){S.courses.forEach(k=>{if(k.driver===b.dataset.x)k.driver=null});base.courses.forEach(k=>{if(k.driver===b.dataset.x)k.driver=null});past=[];run('driver_delete',{user_id:b.dataset.x},'계정을 삭제했습니다').then(side)}else{b.dataset.y=1;b.textContent='정말 삭제'}});
  dlg.querySelectorAll('[data-p]').forEach(b=>b.onclick=()=>{box(`<h2>비밀번호 변경</h2><form id="wf"><label for="w-p">새 비밀번호 (8자 이상)</label><input id="w-p" type="password" minlength="8" autocomplete="new-password" required><div class="end"><button type="button" id="w-c">취소</button><button class="go">변경</button></div></form>`);$('#w-c').onclick=driverBox;$('#wf').onsubmit=e=>{e.preventDefault();run('driver_password',{user_id:b.dataset.p,password:$('#w-p').value},'비밀번호를 바꿨습니다')}})}

// ---------- 카카오 지도
const LL=p=>new kakao.maps.LatLng(p.lat,p.lng);
function bar(){const t=pick?'지도를 눌러 위치를 찍으세요':brush?`깃발을 누르면 "${SP[brush][0]}"로 바뀝니다`:'';$('#bar').innerHTML=t?`<div><span>${t}</span><button id="p-no">${pick?'취소':'끝내기'}</button></div>`:'';if(t)$('#p-no').onclick=()=>{if(pick)pick.no();else{brush=null;legend();bar()}};map?.setCursor(pick?'crosshair':'')}
function legend(){const n=k=>S.cust.filter(c=>c.lat!==null&&c.speed===k&&vis(c)).length;$('#legend').innerHTML=Object.entries(SP).map(([k,v])=>`<button ${admin?`data-a="brush" data-s="${k}" aria-pressed="${brush===k}" title="눌러서 깃발 바꾸기"`:'disabled style="opacity:1"'}>${svg(k,'','#30363f',20)}${v[0]} ${n(k)}</button>`).join('')+(admin?'<button class="go add" data-a="addc">+ 업체 추가</button>'+gs().map(g=>`<label class="gl"><input type="checkbox" data-gg="${esc(g)}" ${gd(g).some(shown)?'checked':''}>${svg('normal',GX[g]||'국','#30363f',24,true)}${esc(g)}</label>`).join(''):'')}
const at=key=>S.cust.filter(c=>c.lat!==null&&vis(c)&&placeKey(c)===key);
const top3=cs=>['urgent','normal','slow'].find(s=>cs.some(c=>c.speed===s));
function flagsDraw(){if(!map)return;const g=new Map();for(const c of S.cust)if(c.lat!==null&&vis(c)){const k=placeKey(c);g.has(k)?g.get(k).push(c):g.set(k,[c])}
  for(const[k,f]of flags)if(!g.has(k)){f.ov.setMap(null);flags.delete(k)}
  const where=new Map();S.courses.forEach(k=>k.stops.forEach((id,i)=>where.set(id,[k,i+1])));
  for(const[key,cs]of g){let f=flags.get(key);if(!f){const el=document.createElement('button');el.className='flag';el.onclick=e=>{e.stopPropagation();tap(key)};const ov=new kakao.maps.CustomOverlay({position:LL(cs[0]),content:el,xAnchor:.12,yAnchor:.89,clickable:true,zIndex:2});ov.setMap(map);f={ov,el,html:''};flags.set(key,f)} // 카카오 객체에 직접 속성을 붙이면 내부 이름과 겹쳐 지도가 깨진다
    const w=cs.map(c=>where.get(c.id)).find(Boolean),nm=cs[0].n+(cs.length>1?` 외 ${cs.length-1}`:''),s=f.sp=top3(cs),el=f.el,gk=cs.every(c=>c.grp),h=svg(s,w?w[1]:gk?(cs.every(c=>c.grp===cs[0].grp)&&GX[cs[0].grp]||'국'):'',w?w[0].color:'#fff',28,gk)+`<i>${esc(nm)}</i>`;
    if(f.html!==h){el.innerHTML=h;f.html=h;el.setAttribute('aria-label',`${nm}, ${SP[s][0]}`)}
    el.classList.toggle('dim',!!(w&&sel&&w[0].id!==sel));const on=cs.some(c=>c.id===hit);el.classList.toggle('hit',on);f.ov.setZIndex(on?5:s==='urgent'?3:2)}
  homeO?.setMap(null);homeO=null;if(S.depot){const el=document.createElement('div');el.className='home';el.innerHTML='<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M3 21V9l9-6 9 6v12h-6v-7H9v7z"/></svg><span></span>';el.lastChild.textContent=S.depot.n;homeO=new kakao.maps.CustomOverlay({position:LL(S.depot),content:el,yAnchor:1,zIndex:6});homeO.setMap(map)}labels()}
// 업체명: 조금만 확대해도 보이되 이름과 깃발이 서로 가리지 않을 때만 띄운다
let labT=0;function labels(){cancelAnimationFrame(labT);labT=requestAnimationFrame(()=>{if(!map)return;const lv=map.getLevel(),box=$('#map').getBoundingClientRect(),F=[];
  for(const f of flags.values()){const a=f.el.getBoundingClientRect(),seen=lv<=8&&a.right>box.left&&a.left<box.right&&a.bottom>box.top&&a.top<box.bottom;if(seen){const i=f.el.querySelector('i');f.el.classList.add('lab');F.push({f,a,w:i.offsetWidth,h:i.offsetHeight,p:f.el.classList.contains('hit')?0:f.el.classList.contains('dim')?3:f.sp==='urgent'?1:2})}else f.el.classList.remove('lab','side')}
  F.sort((x,y)=>x.p-y.p);const used=[],cut=(r,s)=>r[0]<s[2]&&r[2]>s[0]&&r[1]<s[3]&&r[3]>s[1];
  const put=F.map(o=>{const a=o.a,x=a.left+a.width*.12,below=[x-o.w/2,a.bottom,x+o.w/2,a.bottom+o.h+2],side=[a.right,a.top+1,a.right+o.w+2,a.top+1+o.h],
    free=q=>!used.some(u=>cut(q,u))&&(lv<=3||!F.some(z=>z!==o&&cut(q,[z.a.left+1,z.a.top+1,z.a.right-3,z.a.bottom-2])));
    const k=free(below)?1:free(side)?2:o.p===0||lv<=2?1:0;if(k)used.push(k===1?below:side);return[o.f.el,k]});
  put.forEach(([el,k])=>{el.classList.toggle('lab',!!k);el.classList.toggle('side',k===2)})})}
function tap(key){const cs=at(key);if(!cs.length)return;if(pick)return pick.ok(cs[0]);hit=null;const ids=cs.map(c=>c.id),nm=cs.length>1?`${cs[0].n} 외 ${cs.length-1}곳`:cs[0].n;
  if(brush)return change(()=>ids.forEach(i=>C(i).speed=brush),`${nm}: ${SP[brush][0]}`);
  if(admin&&sel&&tab==='course'){const k=K(sel),all=cs.every(c=>k.stops.includes(c.id)),old=cs.map(c=>owner(c.id)).find(o=>o&&o!==k);
    change(()=>{if(all)K(sel).stops=K(sel).stops.filter(x=>!ids.includes(x));else{S.courses.forEach(o=>{if(o.id!==sel)o.stops=o.stops.filter(x=>!ids.includes(x))});const s=K(sel).stops;ids.forEach(x=>s.includes(x)||s.push(x))}},all?`${nm} 뺐습니다`:old?`${nm}: ${old.name}에서 ${k.name}로 옮겼습니다`:`${nm} 담았습니다`)}
  else info(cs)}
function closePop(){pop?.setMap(null);pop=null}
function info(cs){closePop();if(!map||!cs.length||cs[0].lat===null)return;const el=document.createElement('div');el.className='pop';
  el.innerHTML='<button class="x" data-a="popx" aria-label="닫기">✕</button>'+cs.map(c=>{const o=owner(c.id);return `<section><b>${esc(c.n)}</b><p>${c.grp?`<span class="gt">${esc(c.grp)}</span> `:''}${esc(c.a)}</p>${c.p?`<p>${esc(c.p)}</p>`:''}${admin?`<div class="sp">${spBtns(c.speed,k=>`data-a="speed" data-c="${esc(c.id)}" data-s="${k}"`)}</div><div class="acts">${S.courses.map(k=>`<button data-a="put" data-c="${esc(c.id)}" data-k="${esc(k.id)}" style="border-color:${k.color};${o===k?`background:${k.color};color:#fff`:''}">${esc(k.name)}</button>`).join('')}<button data-a="edit" data-c="${esc(c.id)}">수정</button><button class="warn" data-a="delc" data-c="${esc(c.id)}">삭제</button></div>`:`<p><b style="color:${SP[c.speed][1]}">${SP[c.speed][0]}</b></p>`}</section>`}).join('');
  for(const t of['mousedown','touchstart','wheel','dblclick'])el.addEventListener(t,e=>e.stopPropagation(),{passive:true});
  el.addEventListener('click',e=>{e.stopPropagation();act(e)}); // 지도가 클릭을 가로채도 버튼이 눌리게
  if(innerWidth<=760){el.classList.add('sheet');document.body.append(el);pop={setMap(){el.remove()}};return}
  pop=new kakao.maps.CustomOverlay({position:LL(cs[0]),content:el,yAnchor:1.18,zIndex:9,clickable:true});pop.setMap(map);
  requestAnimationFrame(()=>requestAnimationFrame(()=>{if(!el.isConnected)return;const gap=$('#legend').getBoundingClientRect().bottom+10-el.getBoundingClientRect().top;if(gap>0)map.panBy(0,-Math.ceil(gap))}))}
function goTo(p,l){if(!map)return;if(map.getLevel()>l)map.setLevel(l);map.setCenter(LL(p))}
function fly(id){const c=C(id);if(c.lat===null)return admin&&custBox(c);hit=id;flagsDraw();goTo(c,4);if(tab==='cust'||!admin)info([c])}
function fit(p){if(!map||!p.length)return;if(p.length===1)return goTo(p[0],4);const b=new kakao.maps.LatLngBounds();p.forEach(x=>b.extend(LL(x)));map.setBounds(b,70,50,50,50)}
function fitAll(){fit(admin?S.cust.filter(c=>c.lat!==null&&vis(c)&&km(c,HUB)<17):S.courses.flatMap(route))}
function lines(){if(!map)return;linesOn.forEach(l=>l.setMap(null));linesOn=S.courses.flatMap(k=>{const p=route(k);if(p.length<2)return[];const r=road(k),real=r?.path,path=[];if(real)for(let i=0;i<real.length;i+=2)path.push(new kakao.maps.LatLng(real[i+1],real[i]));else p.forEach(x=>path.push(LL(x)));
  const on=!sel||sel===k.id,l=new kakao.maps.Polyline({path,strokeColor:k.color,strokeWeight:on?5:3,strokeOpacity:on?.85:.25,strokeStyle:real?'solid':'shortdash',zIndex:on?2:1});l.setMap(map);return[l]})}
function noMap(t,btn){const n=$('#note');n.hidden=false;n.innerHTML=`<b>${t}</b>`+(btn&&admin?'<div style="margin-top:8px"><button class="go" id="n-k">카카오 지도 키 넣기</button></div>':'');if($('#n-k'))$('#n-k').onclick=keyBox}
function mapStart(){if(!jsKey)return noMap('카카오 지도 키를 넣으면 지도가 나옵니다.',true);const s=document.createElement('script');s.src='https://dapi.kakao.com/v2/maps/sdk.js?autoload=false&libraries=services&appkey='+encodeURIComponent(jsKey);
  s.onerror=()=>noMap('카카오 지도를 열지 못했습니다. JavaScript 키와 사이트 주소 등록, 카카오맵 사용 설정을 확인하세요.',true);
  s.onload=()=>kakao.maps.load(()=>{map=new kakao.maps.Map($('#map'),{center:LL(HUB),level:8});map.addControl(new kakao.maps.ZoomControl(),kakao.maps.ControlPosition.RIGHT);
    kakao.maps.event.addListener(map,'idle',labels);
    kakao.maps.event.addListener(map,'click',e=>{if(pick)pick.ok({lat:+e.latLng.getLat().toFixed(6),lng:+e.latLng.getLng().toFixed(6)});else closePop()});
    let rz=0;new ResizeObserver(()=>{clearTimeout(rz);rz=setTimeout(()=>{const c=map.getCenter();map.relayout();map.setCenter(c)},60)}).observe($('#map'));draw();fitAll()});document.head.append(s)}

// ---------- 지도 위 검색
{const I=$('#find-q'),R=$('#find-r'),X=$('#find-x');let L=[];
  const show=()=>{const t=zip(I.value);X.hidden=!I.value;if(!t){R.hidden=true;L=[];return}
    const rank=c=>zip(c.n).startsWith(t)?0:zip(c.n).includes(t)?1:2,all=S.cust.filter(c=>hitQ(c,t)).sort((a,b)=>rank(a)-rank(b));L=all.slice(0,30);const cur=admin&&K(sel);
    R.innerHTML=L.map((c,i)=>{const k=owner(c.id);return `<li><button class="nm" data-f="${i}">${svg(c.speed,'','#30363f',22,!!c.grp)}<span>${esc(c.n)}<small>${c.grp?`<b class="gt">${esc(c.grp)}</b> `:''}${esc(c.a||'주소 없음')}</small></span></button>${k?`<span class="tag" style="--c:${k.color}">${esc(k.name)}</span>`:''}${cur&&k!==cur?`<button class="go" data-p="${i}">담기</button>`:''}</li>`}).join('')+(all.length>L.length?`<li class="hint">${all.length}곳 중 30곳만 보입니다. 더 자세히 적어 주세요.</li>`:'')||'<li class="hint">맞는 거래처가 없습니다.</li>';R.hidden=false;R.scrollTop=0};
  const go=c=>{if(!c)return;I.blur();R.hidden=true;if(c.lat===null)return admin?custBox(c):toast('지도 위치가 없는 업체입니다');if(!vis(c))viewOne(c.id,true);hit=c.id;flagsDraw();goTo(c,4);info(at(placeKey(c)))};
  I.addEventListener('input',show);I.addEventListener('focus',show);
  I.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();go(L[0])}if(e.key==='Escape'){R.hidden=true;I.blur()}});
  X.onclick=()=>{I.value='';show();I.focus()};
  R.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;if(b.dataset.f)return go(L[+b.dataset.f]);
    const c=L[+b.dataset.p],k=K(sel),o=owner(c.id);if(!k)return;change(()=>{S.courses.forEach(x=>x.stops=x.stops.filter(i=>i!==c.id));K(k.id).stops.push(c.id)},o?`${c.n}: ${o.name}에서 ${k.name}로 옮겼습니다`:`${c.n} ${k.name}에 담았습니다`);show()});
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#find'))R.hidden=true})}

// ---------- 휴대폰: 아래 칸 줄이기/되돌리기
{const sd=$('#side'),bd=document.body,phone=()=>innerWidth<=760,small=()=>bd.classList.contains('small');
  const H=()=>{const a=Math.round(innerHeight*.54),h=$('#side header').offsetHeight;return{big:a,min:Math.min(a,h+4)}};
  const fold=on=>{bd.classList.toggle('small',on);bd.style.removeProperty('--sh');bd.style.setProperty('--min',H().min+'px');const g=$('#grip');g.setAttribute('aria-expanded',!on);g.setAttribute('aria-label',on?'아래 칸 펴기':'아래 칸 줄이기')};
  let s=null,ate=false;
  sd.addEventListener('touchstart',e=>{if(!phone()||e.touches.length>1||e.target.closest('input,select'))return s=null;const b=$('#body');s={y:e.touches[0].clientY,x:e.touches[0].clientX,h:sd.offsetHeight,head:!!e.target.closest('header')||small(),top:b.contains(e.target)&&b.scrollTop<=0,go:false,v:0,t:e.timeStamp,ly:e.touches[0].clientY}},{passive:true});
  sd.addEventListener('touchmove',e=>{if(!s)return;const y=e.touches[0].clientY,d=y-s.y;
    if(!s.go){if(Math.abs(d)<8)return;if(Math.abs(e.touches[0].clientX-s.x)>Math.abs(d)||!(s.head||(s.top&&d>0)))return s=null;s.go=true;bd.classList.add('drag')}
    if(e.cancelable)e.preventDefault();const{big,min}=H();s.v=(y-s.ly)/Math.max(1,e.timeStamp-s.t);s.ly=y;s.t=e.timeStamp;s.now=Math.max(min,Math.min(big,s.h-d));bd.style.setProperty('--sh',s.now+'px')},{passive:false});
  const end=()=>{if(!s)return;if(s.go){const{big,min}=H();bd.classList.remove('drag');ate=true;setTimeout(()=>ate=false,60);fold(Math.abs(s.v)>.35?s.v>0:s.now<(big+min)/2)}s=null};
  sd.addEventListener('touchend',end);sd.addEventListener('touchcancel',end);
  sd.addEventListener('click',e=>{if(ate){e.preventDefault();e.stopPropagation()}},true);
  $('#grip').onclick=()=>fold(!small());for(const t of['course','cust'])$('#tab-'+t).addEventListener('click',()=>{if(phone()&&small())fold(false)});
  addEventListener('resize',()=>bd.style.setProperty('--min',H().min+'px'))}

// ---------- 앱 설치
let ask=null;const isApp=()=>matchMedia('(display-mode:standalone)').matches||navigator.standalone===true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e});addEventListener('appinstalled',()=>{ask=null;$('#l-app').hidden=true;dlg.close();toast('앱을 설치했습니다. 홈 화면에서 여세요.')});
$('#l-app').hidden=isApp();
document.addEventListener('click',async e=>{if(!e.target.closest('[data-app]'))return;if(ask){const a=ask;ask=null;a.prompt();return}
  const ua=navigator.userAgent,ios=/iPhone|iPad|iPod/.test(ua)||(/Mac/.test(ua)&&navigator.maxTouchPoints>1),kk=/KAKAOTALK|NAVER\(/i.test(ua);
  box(`<h2>앱으로 설치</h2>${kk?`<p>지금은 카카오톡이나 네이버 안에서 열려 있어 설치할 수 없습니다. 이 주소를 <b>${ios?'사파리':'크롬'}</b>에서 열어 주세요.</p><p style="user-select:all">${esc(location.href)}</p>`:ios?'<ol style="list-style:decimal;padding-left:22px"><li><b>사파리</b>에서 이 화면을 엽니다.</li><li>공유 버튼(네모에 위쪽 화살표)을 누릅니다.</li><li><b>홈 화면에 추가</b>를 누르고 <b>추가</b>를 누릅니다.</li></ol>':'<ol style="list-style:decimal;padding-left:22px"><li><b>크롬</b>에서 이 화면을 엽니다.</li><li>오른쪽 위 <b>⋮</b> 메뉴를 누릅니다.</li><li><b>홈 화면에 추가</b> 또는 <b>앱 설치</b>를 누릅니다.</li></ol>'}<div class="end"><button data-close>닫기</button></div>`)});

// ---------- 로그인
async function start(u){
  const [a,m]=await Promise.all([DB.rpc('route_is_admin'),DB.from('route_members').select('name,role').eq('user_id',u.id).maybeSingle()]);
  if(a.error||m.error){$('#l-e').textContent='서버에 연결하지 못했습니다. 잠시 뒤 다시 해 주세요.';return}
  admin=a.data===true;if(!admin&&!m.data){await DB.auth.signOut({scope:'local'});$('#l-e').textContent='배송 코스를 볼 수 있는 계정이 아닙니다.';return}
  me={id:u.id,name:m.data?.name||'사장님'};
  try{await load()}catch(e){console.error(e);me=null;$('#l-e').textContent='자료를 불러오지 못했습니다. 잠시 뒤 다시 해 주세요.';return}
  document.body.classList.remove('out');draw();mapStart()}
$('#lf').onsubmit=async e=>{e.preventDefault();const b=$('#l-go');b.disabled=true;$('#l-e').textContent='';const id=$('#l-id').value.trim().toLowerCase();
  const r=await DB.auth.signInWithPassword({email:id.includes('@')?id:id+'@driver.invalid',password:$('#l-pw').value});
  if(r.error)$('#l-e').textContent=r.error.status===400?'아이디 또는 비밀번호가 맞지 않습니다.':'로그인하지 못했습니다. 잠시 뒤 다시 해 주세요.';else await start(r.data.user);b.disabled=false};
DB.auth.getSession().then(r=>{if(r.data.session)start(r.data.session.user)});
}
