import {colors,sum,avg,yearlyAverage,periods,sign,percent,annualStats} from './model.js';
const el=id=>document.getElementById(id);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const change=(a,b)=>b>a?'up':b<a?'down':'';
const opts=(node,options)=>node.replaceChildren(...options.map(([text,value])=>new Option(text,value)));
const namesOpts=names=>names.map((s,i)=>[s,i]);
const nf=(v,d=0)=>v===null?'缺資料':v.toLocaleString('zh-TW',{minimumFractionDigits:d,maximumFractionDigits:d});
const table=(header,rows)=>'<table><thead><tr>'+header.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(v=>'<td>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
async function load(file){const r=await fetch(file+new URL(import.meta.url).search);if(!r.ok)throw Error(file);return r.json()}
try{
 const [data,ind]=await Promise.all([load('summary.json'),load('people.json')]);
 const groups=data.groups,meetings=data.meetings;
 const personalMeetings=meetings.slice(0,3);
 const readingIndex=meetings.indexOf('生命讀經');
 const query=new URLSearchParams(location.search);
 let scope=/^[1-8]$/.test(query.get('group'))?Number(query.get('group')):0;
 const meetingKeys=['sunday','small-groups','prayer','life-study'];
 let meeting=Math.max(0,meetingKeys.indexOf(query.get('meeting'))),shown=24;
 opts(el('scope'),namesOpts(groups));
 for(const id of ['meeting','groupMeeting'])opts(el(id),namesOpts(meetings));
 el('meeting').value=el('groupMeeting').value=meeting;
 const band=weeks=>ind.frequency.findIndex(([,min])=>weeks>=min);
 const choices=[['全部人員','all'],...namesOpts(ind.categories),...[0,1].flatMap(y=>
   ind.frequency.map(([label],i)=>[`${2025+y} ${label}`,`f${y}${i}`]))];
 opts(el('kind'),choices);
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
  const max=Math.max(0,...rows.flat().filter(Number.isFinite)),unit=max>700?250:max>250?100:max>100?50:max>40?20:10,ceil=Math.ceil(max/unit)*unit||unit;
  const x=i=>l+(i+.5)*step,y=v=>b-v/ceil*(b-t);
  let svg='<svg role="img" aria-label="'+esc(el('chartTitle').textContent)+'；完整數字見下表" viewBox="0 0 '+W+' '+H+'">';
  rows.forEach((_,i)=>{const m=monthly?i:+data.dates[1][i].slice(5,7)-1;svg+='<rect x="'+(l+i*step)+'" y="'+t+'" width="'+(step+.3)+'" height="'+(b-t)+'" fill="'+colors[m]+'"/>'});
  for(let i=0;i<=4;i++){const v=ceil*i/4;svg+='<path d="M '+l+' '+y(v)+' H '+r+'" stroke="#c3cfca"/><text x="'+(l-6)+'" y="'+(y(v)+5)+'" text-anchor="end" font-size="15" fill="#41575b">'+Math.round(v)+'</text>'}
  for(let k=0;k<2;k++){
   let segment='';
   rows.forEach((p,i)=>{
    if (!Number.isFinite(p[k])) return;
    const newSegment=i===0 || !Number.isFinite(rows[i-1][k]);
    segment+=(newSegment?'M':'L')+x(i)+' '+y(p[k])+' ';
   });
   svg+='<path fill="none" stroke="'+['#667080','#097666'][k]+'" stroke-width="'+(k?3.8:2.8)+'" '+(k?'':'stroke-dasharray="6 3"')+' d="'+segment+'"/>';
  }
  rows.forEach((_,i)=>{if(monthly||i===0||data.dates[1][i].slice(5,7)!==data.dates[1][i-1].slice(5,7))svg+='<text text-anchor="middle" x="'+x(i)+'" y="233" fill="#40565a" font-size="15">'+(monthly?i+1:+data.dates[1][i].slice(5,7))+'月</text>'});
  el('chart').innerHTML=svg+'</svg>';
  el('chartnote').textContent=monthly?'每月按該年實際主日歸月，以該月週數計算平均。':'每個色塊依 2026 年主日月份區分。第 22 週分別為 2025/6/1 與 2026/5/31。';
  const halves=data.weekly.map((year,i)=>{
   const weeks=year.map(row=>row[scope][meeting]);
   return `${2025+i} 上半年 ${nf(avg(weeks.slice(0,26)),1)} 人、下半年 ${nf(avg(weeks.slice(26)),1)} 人。`;
  });
  el('chartnote').textContent=halves.join(' ')+el('chartnote').textContent;
  if(meeting===readingIndex)el('chartnote').textContent+=' 2025 年 1/26 缺週報，全年採 51 週。8/31 原表全召會 518 人，八組合計 521 人。2026 年採完整 52 週。';
  el('series').innerHTML=table([monthly?'月份':'週次／日期¹','2025','2026','增減','增減率'],rows.map(([a,b],i)=>['<span style="background:'+colors[monthly?i:+data.dates[1][i].slice(5,7)-1]+'">'+(monthly?(i+1)+' 月':'W'+String(i+1).padStart(2,'0')+'<br>'+data.dates[0][i].slice(5)+' / '+data.dates[1][i].slice(5))+'</span>',nf(a,d),nf(b,d),'<span class="'+(a===null||b===null?'':change(a,b))+'">'+(a===null||b===null?'—':sign(b-a,d))+'</span>',a===null||b===null?'—':percent(a,b)]))+(!monthly?'<small>¹ 左為 2025 主日，右為 2026 主日。</small>':'');
  el('grouptable').innerHTML=table(['組別','2025','2026','差額','增減率','基數比'],groups.map((name,g)=>{
   const [a,b]=[0,1].map(y=>yearlyAverage(data,g,meeting,y));
   return [`<button class="link" data-scope="${g}">${name}</button>`,nf(a,1),nf(b,1),sign(b-a,1),percent(a,b),nf(b*100/ind.baseline2026[g],1)+'%'];
  }));
 }
 function age(){
  const [a,b]=data.age.map(y=>y[scope]);const max=Math.max(...a.slice(4),...b.slice(4),1);
  el('ageStats').innerHTML='<p><b>平均年齡 '+a[2]+' → '+b[2]+' 歲</b>　中位數 '+a[3]+' → '+b[3]+' 歲</p><p class="muted">2025 有出生年 '+nf(a[0])+' 人、缺 '+nf(a[1])+' 人。2026 有出生年 '+nf(b[0])+' 人、缺 '+nf(b[1])+' 人。</p>';
  el('ageBars').innerHTML=data.bands.map((band,i)=>'<div class="agepair"><strong>'+band+'</strong>'+[a,b].map((v,y)=>'<div class="agebar"><span>'+(2025+y)+'</span><div class="track"><span class="bar" style="width:'+(100*v[i+4]/max)+'%"></span></div><span>'+nf(v[i+4])+' 人（'+(100*v[i+4]/v[0]).toFixed(1)+'%）</span></div>').join('')+'</div>').join('');
 }
 const areaKey=p=>groups[p[0]]+'／'+p[1];
 function setArea(pp){
  const by=new Map();
  for(const p of pp){
   const key=areaKey(p);
   if(!by.has(key))by.set(key,[0,0,0,0,0]);
   const row=by.get(key);
   row[0]+=p[6][0]>0;row[1]+=p[6][1]>0;
   row[2]+=p[3]===0;row[3]+=p[3]===5;row[4]+=p[3]===6;
  }
  opts(el('area'),[['全部小區',''],...[...by.keys()].map(key=>[key,key])]);
  el('areaStats').innerHTML=table(['大組／小區','2025','2026','新增或恢復','今年未出席','已遷出'],
    [...by].map(([key,row])=>[esc(key),...row]));
 }
 function list(){
  const area=el('area').value,k=el('kind').value,transfer=el('transfer').value;
  const rows=ind.people.filter(p=>(!scope||p[0]===scope)&&(!area||areaKey(p)===area)&&
   (!transfer||(p[8]==='遷出')===(transfer==='yes'))&&
   (k==='all'||(k.startsWith('f')?band(p[6][+k[1]])===+k[2]:p[3]===+k)));
  el('listcount').textContent=groups[scope]+' · '+el('kind').selectedOptions[0].text+' · 共 '+nf(rows.length)+' 人，已顯示 '+Math.min(rows.length,shown)+' 人。';
  el('names').innerHTML=rows.slice(0,shown).map(p=>{
   const [,,name,kind,old,now,weeks,months,note]=p;
   const values=[old,now].map((v,y)=>[2025+y,...v,sum(v),weeks[y],months[y]]);
   const diff=sum(now)-sum(old);
   return `<div class="person"><h4>${esc(areaKey(p))} · ${esc(name)} ${note?'（已標記遷出）':''}</h4>
    <p>${ind.categories[kind]} · ${sign(diff)} 人次</p>`+
    table(['年',...personalMeetings,'人次','週','月'],values)+'</div>';
  }).join('');
  el('more').hidden=shown>=rows.length;
  document.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===k)));
 }
 function totals(pp){
  const stats=[0,1].map(y=>annualStats(pp,y,ind.frequency));
  const metrics=[['出席人數','人',s=>s.people],['累計出席','人次',s=>s.visits],
   ['規律聚會','人',s=>s.bands[0]],['至少 26 週','人',s=>s.bands[0]+s.bands[1]],['平均每人出席','次',s=>s.mean]];
  el('highlights').innerHTML=metrics.slice(0,4).map(([label,unit,get])=>{
   const [a,b]=stats.map(get);
   return `<article class="card"><b>${label}</b><div><strong>${nf(b)}</strong> ${unit}</div>
    <small class="${change(a,b)}">較去年 ${sign(b-a)} ${unit}</small></article>`;
  }).join('');
  el('yearStats').innerHTML=table(['指標','2025','2026','增減'],metrics.map(([label,unit,get],i)=>{
   const [a,b]=stats.map(get),d=i===4?1:0;
   return [`${label}（${unit}）`,nf(a,d),nf(b,d),a===null||b===null?'—':sign(b-a,d)];
  }));
  el('visits').innerHTML=table(['聚會','2025 人','2026 人','2025 人次','2026 人次'],personalMeetings.map((m,j)=>{
   const visits=[4,5].map(i=>pp.map(p=>p[i][j]));
   return [m,...visits.map(v=>nf(v.filter(Boolean).length)),...visits.map(v=>nf(sum(v)))];
  }));
  el('excluded').innerHTML=table(['排除紀錄（筆）','2025','2026 上','2026 下'],
   ['訪客／福友等代稱','泛稱、編號或待核'].map((label,i)=>[label,...ind.excluded.map(p=>nf(p[scope][i]))]));
  const bands=ind.frequency.map(([label,min],i)=>{
   const top=i?ind.frequency[i-1][1]-1:52;
   const counts=stats.map(s=>s.bands[i]);
   return [`${label}<br><small>${min}–${top} 週</small>`,...counts.map((n,y)=>
    `<button class="link" data-kind="f${y}${i}">${nf(n)} 人</button><span class="track"><i class="bar" style="width:${100*n/(stats[y].people||1)}%"></i></span>`),sign(counts[1]-counts[0])];
  });
  el('bands').innerHTML=table(['頻率','2025','2026','增減'],[...bands,['合計',...stats.map(s=>nf(s.people)),sign(stats[1].people-stats[0].people)]]);
 }
 function overview(){
  el('smallGroupReport').href=scope?'small-groups/group-'+scope+'.html':'small-groups/';
  document.querySelectorAll('.scopeName').forEach(e=>e.textContent=groups[scope]);el('scope').value=scope;
  el('cards').innerHTML=meetings.map((m,j)=>{
   const [a,b]=[0,1].map(y=>yearlyAverage(data,scope,j,y));
   const coverage=j===readingIndex?'（51 週）':'';
   return '<article class="card"><b>'+m+'</b><div><strong>'+nf(b,1)+'</strong> 人</div><small>2025　'+nf(a,1)+' 人'+coverage+'</small><span class="'+change(a,b)+'">'+sign(b-a,1)+' 人（'+percent(a,b)+'）</span></article>';
  }).join('');
  const pp=ind.people.filter(p=>!scope||p[0]===scope),nn=pp.length;const count=k=>pp.filter(p=>p[3]===k).length;
  setArea(pp);totals(pp);
  el('denom').textContent=`兩年不重複出席 ${nf(nn)} 人，其中兩年皆有出席 ${nf(nn-count(0)-count(5)-count(6))} 人。每人只歸一類，點分類查看名單。`;
  el('classes').innerHTML=ind.categories.map((v,k)=>`<button type="button" data-kind="${k}"><span>${v}</span><small><strong>${nf(count(k))}</strong>人　${nf(count(k)*100/nn,1)}%</small></button>`).join('');
  el('moved').textContent=`另有 ${pp.filter(p=>p[8]&&p[6][1]).length} 人今年有出席且有遷出標記，保留在原出席分類，不重複加計。`;
  shown=24;trend();age();list();
 }
 el('scope').onchange=()=>{scope=+el('scope').value;overview()};el('grouptable').onclick=e=>{const b=e.target.closest('[data-scope]');if(b){scope=+b.dataset.scope;overview();el('overview').scrollIntoView()}};
 el('meeting').onchange=el('groupMeeting').onchange=e=>{meeting=+e.target.value;el('meeting').value=el('groupMeeting').value=meeting;trend()};el('period').onchange=trend;
 el('classes').onclick=el('bands').onclick=e=>{
  const b=e.target.closest('[data-kind]');if(!b)return;
  el('kind').value=b.dataset.kind;el('area').value=el('transfer').value='';
  shown=24;list();el('directory').open=true;el('directory').scrollIntoView();
 };
 el('transfer').onchange=el('area').onchange=el('kind').onchange=()=>{shown=24;list()};el('more').onclick=()=>{shown+=36;list()};
 overview();el('report').hidden=false;el('status').hidden=true;
}catch(error){el('status').textContent='資料未能載入。請重新整理，或使用上方的手機版 Excel。';console.error(error)}
