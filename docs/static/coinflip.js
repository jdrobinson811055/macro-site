/* Coin-flip chart lab (Natoma Macro). Pure client-side simulation; no data loaded. */
(function(){
const $=s=>document.querySelector(s), NS='http://www.w3.org/2000/svg';
if(!$('#cf-chart'))return;
function rng(seed){let a=seed>>>0;return function(){a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
function walk(n,seed){const r=rng(seed),p=new Int32Array(n+1),f=new Uint8Array(n);for(let i=0;i<n;i++){f[i]=r()<.5?1:0;p[i+1]=p[i]+(f[i]?1:-1)}return{p,f}}
function sma(p,w){const o=new Float64Array(p.length).fill(NaN);let s=0;for(let i=0;i<p.length;i++){s+=p[i];if(i>=w)s-=p[i-w];if(i>=w-1)o[i]=s/w}return o}
function pivots(p,w){const hi=[],lo=[];for(let i=w;i<p.length-w;i++){let H=true,L=true;for(let k=1;k<=w;k++){if(p[i-k]>=p[i]||p[i+k]>p[i])H=false;if(p[i-k]<=p[i]||p[i+k]<p[i])L=false}if(H)hi.push(i);if(L)lo.push(i)}return{hi,lo}}
/* Every signal is dated when it would be known (pivots are confirmed 6 flips later). */
function detect(p){
  const n=p.length-1,W=6,P=pivots(p,W),ev=[];
  let lb=-99,ld=-99;
  for(let t=50;t<=n;t++){let mx=-1e9,mn=1e9;for(let k=t-50;k<t;k++){if(p[k]>mx)mx=p[k];if(p[k]<mn)mn=p[k]}
    if(p[t]>mx&&t-lb>20){ev.push({type:'breakout',t});lb=t}
    if(p[t]<mn&&t-ld>20){ev.push({type:'breakdown',t});ld=t}}
  const a=sma(p,10),b=sma(p,30);
  for(let t=31;t<=n;t++){if(a[t-1]<=b[t-1]&&a[t]>b[t])ev.push({type:'golden',t});if(a[t-1]>=b[t-1]&&a[t]<b[t])ev.push({type:'death',t})}
  for(let j=1;j<P.hi.length;j++){const i1=P.hi[j-1],i2=P.hi[j];if(i2-i1<10||Math.abs(p[i1]-p[i2])>2)continue;
    let tr=1e9;for(let k=i1;k<=i2;k++)tr=Math.min(tr,p[k]);if(Math.min(p[i1],p[i2])-tr<4)continue;
    for(let t=i2+W;t<=Math.min(n,i2+60);t++)if(p[t]<tr){ev.push({type:'doubletop',t,a:i1,b:i2});break}}
  for(let j=1;j<P.lo.length;j++){const i1=P.lo[j-1],i2=P.lo[j];if(i2-i1<10||Math.abs(p[i1]-p[i2])>2)continue;
    let pk=-1e9;for(let k=i1;k<=i2;k++)pk=Math.max(pk,p[k]);if(pk-Math.max(p[i1],p[i2])<4)continue;
    for(let t=i2+W;t<=Math.min(n,i2+60);t++)if(p[t]>pk){ev.push({type:'doublebottom',t,a:i1,b:i2});break}}
  for(let j=2;j<P.hi.length;j++){const L=P.hi[j-2],H=P.hi[j-1],R=P.hi[j];
    if(p[H]-p[L]<3||p[H]-p[R]<3||Math.abs(p[L]-p[R])>3||R-L<15)continue;
    let n1=1e9,n2=1e9;for(let k=L;k<=H;k++)n1=Math.min(n1,p[k]);for(let k=H;k<=R;k++)n2=Math.min(n2,p[k]);const neck=Math.min(n1,n2);
    for(let t=R+W;t<=Math.min(n,R+60);t++)if(p[t]<neck){ev.push({type:'hs',t,L,H,R,lv:neck});break}}
  for(let j=2;j<P.lo.length;j++){const i=P.lo[j],lv=p[i];let c=0;for(let q=0;q<j;q++)if(Math.abs(p[P.lo[q]]-lv)<=1)c++;
    if(c>=2&&i+W<=n)ev.push({type:'support',t:i+W})}
  return ev}
const META={breakout:['Breakout to a 50-flip high','"Buy strength"',1],breakdown:['Breakdown to a 50-flip low','"Sell weakness"',0],
  golden:['Golden cross (10 over 30)','Trend turning up',1],death:['Death cross (10 under 30)','Trend turning down',0],
  doubletop:['Double top, confirmed','Classic reversal down',0],doublebottom:['Double bottom, confirmed','Classic reversal up',1],
  hs:['Head and shoulders, neckline break','"The most reliable top"',0],support:['Bounce off triple-tested support','"Support holds"',1]};
function el(tag,at,par){const e=document.createElementNS(NS,tag);for(const k in at)e.setAttribute(k,at[k]);par&&par.appendChild(e);return e}
function txt(par,at,s){const t=el('text',Object.assign({'font-size':12,fill:'#5d6470'},at),par);t.textContent=s;return t}
function draw(seed,n){
  const {p,f}=walk(n,seed),svg=$('#cf-chart');svg.innerHTML='';
  const W=1000,H=400,ml=44,mr=12,mt=14,mb=26,min=Math.min(...p)-2,max=Math.max(...p)+2;
  const X=i=>ml+(i/n)*(W-ml-mr),Y=v=>mt+(max-v)/(max-min)*(H-mt-mb);
  const span=max-min,st=span>80?20:span>40?10:5;
  for(let v=Math.ceil(min/st)*st;v<=max;v+=st){el('line',{x1:ml,x2:W-mr,y1:Y(v),y2:Y(v),stroke:'#e3e1db'},svg);txt(svg,{x:ml-8,y:Y(v)+4,'text-anchor':'end'},v>0?'+'+v:v)}
  const xs=n<=250?50:n<=500?100:200;for(let i=0;i<=n;i+=xs)txt(svg,{x:X(i),y:H-6,'text-anchor':'middle'},i);
  [[sma(p,10),'4 3'],[sma(p,30),'']].forEach(([m,da])=>{let d='';for(let i=0;i<=n;i++)if(!isNaN(m[i]))d+=(d?'L':'M')+X(i).toFixed(1)+' '+Y(m[i]).toFixed(1);el('path',{d,fill:'none',stroke:'#9aa1ab','stroke-width':1.2,'stroke-dasharray':da},svg)});
  const P=pivots(p,6),lv={};[...P.hi,...P.lo].forEach(i=>{(lv[p[i]]=lv[p[i]]||[]).push(i)});
  Object.entries(lv).filter(([,ix])=>ix.length>=3).sort((a,b)=>b[1].length-a[1].length).slice(0,3).forEach(([v,ix])=>{
    el('line',{x1:X(Math.min(...ix)),x2:X(Math.max(...ix)),y1:Y(+v),y2:Y(+v),stroke:'#1f5fbf','stroke-width':2,'stroke-dasharray':'6 4'},svg);
    txt(svg,{x:X(Math.max(...ix))+4,y:Y(+v)-5,fill:'#1f5fbf'},ix.length+' touches')});
  let d='';for(let i=0;i<=n;i++)d+=(i?'L':'M')+X(i).toFixed(1)+' '+Y(p[i]).toFixed(1);
  el('path',{d,fill:'none',stroke:'#1b1d21','stroke-width':1.8,'stroke-linejoin':'round'},svg);
  const ev=detect(p),pick={};ev.forEach(e=>pick[e.type]=e);
  const mark=(e,label,col,below)=>{const cx=X(e.t),cy=Y(p[e.t]);el('circle',{cx,cy,r:5,fill:col,stroke:'#fbfaf7','stroke-width':2},svg);
    txt(svg,{x:Math.min(cx,W-mr-4),y:Math.max(mt+12,Math.min(H-mb-6,cy+(below?22:-14))),'text-anchor':cx>W-160?'end':'middle','font-weight':600,fill:col},label)};
  if(pick.hs){const e=pick.hs;el('polyline',{points:[e.L,e.H,e.R].map(i=>X(i)+','+Y(p[i])).join(' '),fill:'none',stroke:'#c2502b','stroke-width':1.5,opacity:.8},svg);mark(e,'Head & shoulders','#c2502b',1)}
  if(pick.doubletop)mark(pick.doubletop,'Double top','#c2502b',1);
  if(pick.doublebottom)mark(pick.doublebottom,'Double bottom','#0f8a6c',0);
  if(pick.breakout)mark(pick.breakout,'Breakout','#0f8a6c',0);
  if(pick.breakdown)mark(pick.breakdown,'Breakdown','#c2502b',1);
  let s='';for(let i=0;i<Math.min(n,90);i++)s+=f[i]?'<b class="h">H</b>':'<b class="t">T</b>';
  let run=1,best=1;for(let i=1;i<n;i++){run=f[i]===f[i-1]?run+1:1;best=Math.max(best,run)}
  const heads=f.reduce((a,b)=>a+b,0);$('#cf-tape').innerHTML=s+' …';
  const cnt={};ev.forEach(e=>cnt[e.type]=(cnt[e.type]||0)+1);
  let h=`<div class="chip"><b>${heads} heads, ${n-heads} tails</b>Longest streak ${best} in a row · ends at ${p[n]>0?'+':''}${p[n]}</div>`;
  Object.keys(META).forEach(k=>{if(!cnt[k])return;const nx=ev.filter(e=>e.type===k&&e.t+20<=n).map(e=>p[e.t+20]-p[e.t]);
    const ok=nx.filter(x=>META[k][2]?x>0:x<0).length;
    h+=`<div class="chip"><b>${META[k][0]}</b>${cnt[k]} found${nx.length?` · worked ${ok} of ${nx.length} over the next 20 flips`:''}</div>`});
  $('#cf-found').innerHTML=h}
function stats(v){const n=v.length;if(!n)return null;let s=0,s2=0,up=0,dn=0;v.forEach(x=>{s+=x;s2+=x*x;if(x>0)up++;else if(x<0)dn++});const m=s/n,sd=Math.sqrt(Math.max(0,s2/n-m*m));return{n,m,t:sd?m/(sd/Math.sqrt(n)):0,up:up/n,dn:dn/n}}
let busy=false;
function runLab(){if(busy)return;busy=true;$('#cf-run').disabled=true;
  const N=+$('#cf-n').value,L=1000,res={},base=[];Object.keys(META).forEach(k=>res[k]=[]);let k0=0;const s0=(Math.random()*1e9)|0;
  const chunk=()=>{const end=Math.min(N,k0+50);for(;k0<end;k0++){const {p}=walk(L,s0+k0*7919);
      for(let t=50;t+20<=L;t+=10)base.push(p[t+20]-p[t]);
      detect(p).forEach(e=>{if(e.t+20<=L)res[e.type].push(p[e.t+20]-p[e.t])})}
    $('#cf-pbar').style.width=(100*k0/N)+'%';if(k0<N)setTimeout(chunk,0);else done()};
  const done=()=>{const f=(x,d=2)=>(x>0?'+':'')+x.toFixed(d),pc=x=>(100*x).toFixed(0)+'%';let rows='',maxT=0,tot=0;
    Object.keys(META).forEach(k=>{const s=stats(res[k]);if(!s)return;tot+=s.n;maxT=Math.max(maxT,Math.abs(s.t));const bull=META[k][2];
      rows+=`<tr><td>${META[k][0]}<small>${META[k][1]} · expects ${bull?'up':'down'}</small></td><td>${s.n.toLocaleString()}</td><td>${f(s.m)}</td><td>${f(s.t,1)}</td><td>${pc(bull?s.up:s.dn)}</td><td>${pc(bull?s.dn:s.up)}</td></tr>`});
    const b=stats(base);rows+=`<tr><td><b>No pattern: every 10th point</b><small>The baseline</small></td><td>${b.n.toLocaleString()}</td><td>${f(b.m)}</td><td>${f(b.t,1)}</td><td>${pc(b.up)} up</td><td>${pc(b.dn)} down</td></tr>`;
    $('#cf-tbody').innerHTML=rows;
    $('#cf-verdict').textContent=`${N.toLocaleString()} charts, ${tot.toLocaleString()} patterns. Each one "worked" about as often as a random point did. Largest |t| = ${maxT.toFixed(1)}.`;
    busy=false;$('#cf-run').disabled=false};
  $('#cf-tbody').innerHTML='<tr><td colspan="6">Running…</td></tr>';$('#cf-verdict').textContent='';chunk()}
const render=()=>{const s=parseInt($('#cf-seed').value,10);draw(isNaN(s)?1:s,+$('#cf-len').value)};
$('#cf-again').addEventListener('click',()=>{$('#cf-seed').value=(Math.random()*1e6)|0;render()});
$('#cf-len').addEventListener('change',render);$('#cf-seed').addEventListener('change',render);$('#cf-run').addEventListener('click',runLab);
$('#cf-seed').value=5;render();
})();
