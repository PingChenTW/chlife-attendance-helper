import {colors,sum,yearlyAverage,periods,sign,percent,personalLine,reason} from './model.js';
const el=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const change=(a,b)=>b>a?'up':b<a?'down':'';
const opts=(node,options)=>node.replaceChildren(...options.map(([text,value])=>new Option(text,value)));
const namesOpts=names=>names.map((s,i)=>[s,i]);
const nf=(v,d=0)=>v.toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d});
const table=(header,rows)=>'<table><thead><tr>'+header.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
async function load(file){const r=await fetch(file);if(!r.ok)throw Error(file);return r.json()}
try{
 const [base,ind,reading]=await Promise.all([load('summary.json'),load('people.json'),load('life-study/data.json')]);
 const personalMeetings=base.meetings;
 const readingByDate=new Map(reading.dates.map((date,i)=>[date,reading.weekly[i].map(sum)]));
 const groupIndex=base.groups.map(name=>reading.groups.indexOf(name));
 if(groupIndex.includes(-1))throw Error('生命讀經大組資料不完整');
 const data={...base,meetings:[...personalMeetings,reading.meeting],
  weekly:base.weekly.map((year,y)=>year.map((row,w)=>{
   const counts=readingByDate.get(base.dates[y][w]);
   if(!counts)throw Error('生命讀經週次資料不完整');
   return row.map((meetings,g)=>[...meetings,counts[groupIndex[g]]]);
  }))};
 const groups=data.groups,meetings=data.meetings;
 const readingIndex=meetings.indexOf(reading.meeting);
 const query=new URLSearchParams(location.search);
 let scope=/^[1-8]$/.test(query.get('group'))?Number(query.get('group')):0;
 const meetingKeys=['sunday','small-groups','prayer','life-study'];
 let meeting=Math.max(0,meetingKeys.indexOf(query.get('meeting'))),shown=24;
 opts(el('scope'),namesOpts(groups));opts(el('listGroup'),namesOpts(['全部大組',...groups.slice(1)]));
 for(const id of ['meeting','groupMeeting'])opts(el(id),namesOpts(meetings));
 el('meeting').value=el('groupMeeting').value=meeting;
 opts(el('kind'),[...namesOpts(ind.categories),['遷出（無出席之內）',6]]);
 function updateMeetingLinks(){
   const page=new URL(location.href);
   if(scope)page.searchParams.set('group',scope);else page.searchParams.delete('group');
   if(meeting)page.searchParams.set('meeting',meetingKeys[meeting]);else page.searchParams.delete('meeting');
   if(page.href!==location.href)history.replaceState(null,'',page);
   for(const link of document.querySelectorAll('.meeting-report')){
     const target=new URL(link.href);
     target.search=scope?'group='+scope:'';
     link.href=target.href;
   }
 }
 function trend(){
   updateMeetingLinks();
  const monthly=el('period').value==='month',rows=periods(data,scope,meeting,monthly),d=monthly?1:0;
  el('chartTitle').textContent=groups[scope]+' · '+meetings[meeting]+(monthly?'每月平均每週人數':'逐週出席人數');
  const W=660,H=245,l=49,r=650,t=12,b=208,step=(r-l)/rows.length;
  const max=Math.max(...rows.flat()),unit=max>700?250:max>250?100:max>100?50:max>40?20:10,ceil=Math.ceil(max/unit)*unit||unit;
  const x=i=>l+(i+.5)*step,y=v=>b-v/ceil*(b-t);
  let svg='<svg role="img" aria-label="'+esc(el('chartTitle').textContent)+'；完整數字見下表" viewBox="0 0 '+W+' '+H+'">';
  rows.forEach((_,i)=>{const m=monthly?i:+data.dates[1][i].slice(5,7)-1;svg+='<rect x="'+(l+i*step)+'" y="'+t+'" width="'+(step+.3)+'" height="'+(b-t)+'" fill="'+colors[m]+'"/>'});
  for(let i=0;i<=4;i++){const v=ceil*i/4;svg+='<path d="M '+l+' '+y(v)+' H '+r+'" stroke="#c3cfca"/><text x="'+(l-6)+'" y="'+(y(v)+5)+'" text-anchor="end" font-size="15" fill="#41575b">'+Math.round(v)+'</text>'}
  for(let k=0;k<2;k++){svg+='<polyline fill="none" stroke="'+['#667080','#097666'][k]+'" stroke-width="'+(k?3.8:2.8)+'" '+(k?'':'stroke-dasharray="6 3"')+' points="'+rows.map((p,i)=>x(i)+','+y(p[k])).join(' ')+'"/>'}
  rows.forEach((_,i)=>{if(monthly||i===0||data.dates[1][i].slice(5,7)!==data.dates[1][i-1].slice(5,7))svg+='<text text-anchor="middle" x="'+x(i)+'" y="233" fill="#40565a" font-size="15">'+(monthly?i+1:+data.dates[1][i].slice(5,7))+'月</text>'});
  el('chart').innerHTML=svg+'</svg>';
  el('chartnote').textContent=monthly?'每月按該年實際主日歸月，以該月週數計算平均。':'每個色塊依 2026 年主日月份區分。第 22 週分別為 2025/6/1 與 2026/5/31。';
  if(meeting===readingIndex)el('chartnote').textContent+=' 生命讀經依八組逐人點名，2025 年無點名紀錄。全召會首筆為 2026/5/3 當週，平均包含期間內全部週次。';
  el('reading-download').hidden=meeting!==readingIndex;
  el('series').innerHTML=table([monthly?'月份':'週次／日期¹','2025','2026','增減','增減率'],rows.map(([a,b],i)=>['<span style="background:'+colors[monthly?i:+data.dates[1][i].slice(5,7)-1]+'">'+(monthly?(i+1)+' 月':'W'+String(i+1).padStart(2,'0')+'<br>'+data.dates[0][i].slice(5)+' / '+data.dates[1][i].slice(5))+'</span>',nf(a,d),nf(b,d),'<span class="'+change(a,b)+'">'+sign(b-a,d)+'</span>',percent(a,b)]))+(!monthly?'<small>¹ 左為 2025 主日，右為 2026 主日。</small>':'');
  el('grouptable').innerHTML=table(['組別','2025','2026','差額','增減率'],[...groups.keys()].map(g=>{const [a,b]=[0,1].map(y=>yearlyAverage(data,g,meeting,y));return ['<button class="link" data-scope="'+g+'">'+groups[g]+'</button>',nf(a,1),nf(b,1),'<span class="'+change(a,b)+'">'+sign(b-a,1)+'</span>',percent(a,b)]}));
 }
 function age(){
  const [a,b]=data.age.map(y=>y[scope]);const max=Math.max(...a.slice(4),...b.slice(4),1);
  el('ageStats').innerHTML='<p><b>平均年齡 '+a[2]+' → '+b[2]+' 歲</b>　中位數 '+a[3]+' → '+b[3]+' 歲</p><p class="muted">2025 有出生年 '+nf(a[0])+' 人、缺 '+nf(a[1])+' 人。2026 有出生年 '+nf(b[0])+' 人、缺 '+nf(b[1])+' 人。</p>';
  el('ageBars').innerHTML=data.bands.map((band,i)=>'<div class="agepair"><strong>'+band+'</strong>'+[a,b].map((v,y)=>'<div class="agebar"><span>'+(2025+y)+'</span><div class="track"><span class="bar" style="width:'+(100*v[i+4]/max)+'%"></span></div><span>'+nf(v[i+4])+' 人（'+(100*v[i+4]/v[0]).toFixed(1)+'%）</span></div>').join('')+'</div>').join('');
 }
 function setArea(){
  const g=+el('listGroup').value,by=new Map();
  for(const p of ind.people){if(g&&p[0]!==g)continue;const key=p[0]+'|'+p[1];if(!by.has(key))by.set(key,{g:p[0],area:p[1],added:0,lost:0,moved:0,before:0,after:0});const x=by.get(key);x.added+=p[3]===0;x.lost+=p[3]===1;x.moved+=p[8]==='遷出';x.before+=sum(p[4])>0;x.after+=sum(p[5])>0}
  opts(el('area'),[['全部小區',''],...[...by].map(([key,x])=>[(g?'':groups[x.g]+'／')+x.area,key])]);
  const countShare=(n,total)=>n+' 人<br><small>'+(total?(100*n/total).toFixed(1)+'%':'—')+'</small>';
  el('areaStats').innerHTML=table(['大組／小區','新增','無出席','其中遷出'],[...by.values()].map(x=>[esc(groups[x.g]+'／'+x.area),'<span class="up">'+countShare(x.added,x.after)+'</span>','<span class="down">'+countShare(x.lost,x.before)+'</span>',x.moved+' 人']));
 }
 function list(){
  const g=+el('listGroup').value,area=el('area').value,k=+el('kind').value;
  const rows=ind.people.filter(p=>(!g||p[0]===g)&&(!area||p[0]+'|'+p[1]===area)&&(k===6?p[8]==='遷出':p[3]===k));
  el('listcount').textContent=(g?groups[g]:'全召會')+' · '+el('kind').selectedOptions[0].text+' · 共 '+nf(rows.length)+' 人，已顯示 '+Math.min(rows.length,shown)+' 人。';
  let last='';el('names').innerHTML=rows.slice(0,shown).map(p=>{const [g,a,n,k,old,now,,,note]=p,title=groups[g]+' · '+a;let section='';if(title!==last){last=title;section='<h4 class="district">'+esc(title)+'</h4>'}
   return section+'<div class="person"><h4>'+esc(n)+'　<span class="muted">'+esc([note,reason(p,personalMeetings)].filter(Boolean).join(' · '))+'</span></h4><p class="'+change(sum(old),sum(now))+'">'+personalLine('合計',sum(old),sum(now))+'</p><div class="values">'+personalMeetings.map((m,i)=>'<span class="'+change(old[i],now[i])+'">'+personalLine(m,old[i],now[i])+'</span>').join('')+'</div></div>'}).join('');
  el('more').hidden=shown>=rows.length;
  document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.kind===k)));
 }
 function overview(){
  el('smallGroupReport').href=scope?'small-groups/group-'+scope+'.html':'small-groups/';
  document.querySelectorAll('.scopeName').forEach(e=>e.textContent=groups[scope]);el('scope').value=scope;el('listGroup').value=scope;setArea();
  el('cards').innerHTML=meetings.map((m,j)=>{
   const [a,b]=[0,1].map(y=>yearlyAverage(data,scope,j,y));
   const noReadingBaseline=j===readingIndex&&!a;
   const detail=noReadingBaseline
    ? '<span>2026 有點名 '+data.weekly[1].filter(row=>row[scope][j]>0).length+'／'+data.weekly[1].length+' 週</span>'
    : '<span class="'+change(a,b)+'">'+sign(b-a,1)+' 人（'+percent(a,b)+'）</span>';
   return '<article class="card"><b>'+m+'</b><div><strong>'+nf(b,1)+'</strong> 人</div><small>2025　'+(noReadingBaseline?'無點名紀錄':nf(a,1)+' 人')+'</small>'+detail+'</article>';
  }).join('');
  const pp=ind.people.filter(p=>!scope||p[0]===scope),nn=pp.length;const count=k=>pp.filter(p=>p[3]===k).length;
  el('denom').textContent='兩年同期至少出席一次、可比對身分的具名者共 '+nf(nn)+' 人。各類占比皆以這些人為分母。';
  el('classes').innerHTML=ind.categories.map((v,k)=>'<button type="button" data-kind="'+k+'"><span>'+v+'</span><small><strong class="'+([0,2].includes(k)?'up':[1,3].includes(k)?'down':'')+'">'+nf(count(k))+'</strong>人　'+(count(k)*100/nn).toFixed(1)+'%</small></button>').join('');
  const [zero,weak,unclear]=ind.audit[scope];el('moved').textContent='無出席紀錄者中有 '+pp.filter(p=>p[8]==='遷出').length+' 人標為遷出。另有 '+count(-1)+' 人兩年皆有出席、變化未達分類門檻。身分待核 '+unclear+' 筆及訪客、泛稱等 '+weak+' 筆另計；'+nf(zero)+' 筆兩年皆無出席。';
  shown=24;trend();age();list();
 }
 el('scope').onchange=()=>{scope=+el('scope').value;overview()};el('grouptable').onclick=e=>{const b=e.target.closest('[data-scope]');if(b){scope=+b.dataset.scope;overview();el('overview').scrollIntoView()}};
 el('meeting').onchange=el('groupMeeting').onchange=e=>{meeting=+e.target.value;el('meeting').value=el('groupMeeting').value=meeting;trend()};el('period').onchange=trend;
 el('classes').onclick=e=>{const b=e.target.closest('[data-kind]');if(b){el('kind').value=b.dataset.kind;shown=24;list();el('listcount').scrollIntoView()}};
 el('listGroup').onchange=()=>{setArea();shown=24;list()};el('area').onchange=el('kind').onchange=()=>{shown=24;list()};el('more').onclick=()=>{shown+=36;list()};
 overview();el('report').hidden=false;el('status').hidden=true;
}catch(error){el('status').textContent='資料未能載入。請重新整理，或使用上方的手機版 Excel。';console.error(error)}
