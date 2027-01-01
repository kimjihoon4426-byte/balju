// 계산만 하는 부분 (화면과 분리)
const Core=(()=>{
  const rad=Math.PI/180,R=1.35;
  const km=(a,b)=>6371*Math.hypot((b.lng-a.lng)*rad*Math.cos((a.lat+b.lat)/2*rad),(b.lat-a.lat)*rad);
  const placeKey=c=>c.lat.toFixed(5)+','+c.lng.toFixed(5);
  const RANK={urgent:0,normal:1,slow:2};
  // 이어지는 같은 주소는 한 지점으로 본다
  const legs=pts=>pts.filter((p,i)=>!i||placeKey(p)!==placeKey(pts[i-1]));
  // d(i,j): 지점 i에서 j까지의 거리. 일방통행 때문에 왕복 거리가 다를 수 있다.
  function path(ids,start,d){
    if(!ids.length)return[];
    const cost=r=>{let t=start==null?0:d(start,r[0]);for(let i=1;i<r.length;i++)t+=d(r[i-1],r[i]);return t};
    const near=f=>{const left=ids.slice(),r=[];let cur=start;if(f!=null){r.push(f);left.splice(left.indexOf(f),1);cur=f}
      while(left.length){let b=0;for(let i=1;i<left.length;i++)if(d(cur,left[i])<d(cur,left[b]))b=i;cur=left.splice(b,1)[0];r.push(cur)}return r};
    const better=r=>{let c=cost(r),go=true,g=0;while(go&&g++<25){go=false;
      for(let i=0;i<r.length-1;i++)for(let j=i+1;j<r.length;j++){const t=[...r.slice(0,i),...r.slice(i,j+1).reverse(),...r.slice(j+1)],n=cost(t);if(n<c-1e-9){r=t;c=n;go=true}}
      for(let i=0;i<r.length;i++)for(let len=1;len<=3&&i+len<=r.length;len++)for(let j=0;j<=r.length-len;j++){if(j===i)continue;const t=r.slice(),s=t.splice(i,len);t.splice(j,0,...s);const n=cost(t);if(n<c-1e-9){r=t;c=n;go=true}}}
      return[r,c]};
    const starts=start!=null?[null]:ids.filter((_,i)=>i%Math.ceil(ids.length/6)===0);
    return starts.map(f=>better(near(f))).reduce((a,b)=>b[1]<a[1]?b:a)[0]}
  // list: 거래처, depot: 출발지|null, mat: 지점 간 도로거리(km)|null, pri: 긴급 먼저
  function places(list,depot){const g=new Map();for(const c of list){const k=placeKey(c);g.has(k)?g.get(k).push(c):g.set(k,[c])}
    const P=[...g.values()].map(v=>({lat:v[0].lat,lng:v[0].lng,v}));if(depot)P.unshift({lat:depot.lat,lng:depot.lng,v:[]});return P}
  function order(list,depot,mat,pri){
    const P=places(list,depot),d=(i,j)=>mat?.[i]?.[j]??km(P[i],P[j])*R;let ids=P.map((_,i)=>i);let cur=null;if(depot){ids.shift();cur=0}
    const rank=i=>Math.min(...P[i].v.map(c=>RANK[c.speed]??1)),groups=pri?[0,1,2].map(r=>ids.filter(i=>rank(i)===r)):[ids],out=[];
    for(const g of groups){const r=path(g,cur,d);if(r.length){out.push(...r);cur=r.at(-1)}}
    return out.flatMap(i=>P[i].v)}
  function split(list,n){
    const P=places(list,null);n=Math.min(n,P.length);if(!n)return[];
    const avg=a=>({lat:a.reduce((t,p)=>t+p.lat,0)/a.length,lng:a.reduce((t,p)=>t+p.lng,0)/a.length});
    const far=f=>P.reduce((a,b)=>f(b)>f(a)?b:a),mid=avg(P);let ctr=[far(p=>km(p,mid))];
    while(ctr.length<n)ctr.push(far(p=>Math.min(...ctr.map(c=>km(c,p)))));
    const cap=Math.ceil(P.length/n*1.12);let out;
    for(let it=0;it<25;it++){out=ctr.map(()=>[]);const pair=[];P.forEach((p,i)=>ctr.forEach((c,j)=>pair.push([km(p,c),i,j])));pair.sort((a,b)=>a[0]-b[0]);const done=new Set();
      for(const[,i,j]of pair)if(!done.has(i)&&out[j].length<cap){out[j].push(P[i]);done.add(i)}
      ctr=out.map((o,j)=>o.length?avg(o):ctr[j])}
    return out.filter(o=>o.length).map(o=>o.flatMap(p=>p.v))}
  const rough=pts=>{let t=0;for(let i=1;i<pts.length;i++)t+=km(pts[i-1],pts[i]);return t*R};
  // 바뀐 줄만 골라낸다
  function diff(a,b){const A=new Map(a.map(x=>[x.id,JSON.stringify(x)])),B=new Set(b.map(x=>x.id));return{up:b.filter(x=>A.get(x.id)!==JSON.stringify(x)),del:a.filter(x=>!B.has(x.id)).map(x=>x.id)}}
  return{km,placeKey,legs,order,places,split,rough,diff}})();
if(typeof module!=='undefined')module.exports=Core;
