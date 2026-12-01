import {report as data} from './data.js?v=5';
import {people} from './names.js?v=4';
import {describeChange} from './changes.js?v=4';

const el=id=>document.getElementById(id);
const fmt=(v,d=1)=>Number(v).toFixed(d);
const pct=v=>fmt(100*v)+'%';
const signed=(v,d=0)=>(v>0?'+':'')+fmt(v,d);
const tone=v=>v<0?'neg':'pos';
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const names=['主日','小排','禱告聚會'];
let meeting=0,mode='week',position=0;
function table(id,heads,items){
 el(id).innerHTML='<div class="scroll"><table><thead><tr>'+heads.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+items.map(row=>'<tr>'+row.map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
}
function bars(id,rows,maxValue,scale=75){
 el(id).innerHTML=rows.map(([title,items])=>'<div class="brow"><strong>'+esc(title)+'</strong><div class="rails">'+items.map(([count,color,share])=>{
  const label=share===undefined?esc(count):'<b>'+esc(count)+' 人</b><small>（'+pct(share)+'）</small>';
  return '<div class="rail"><i style="width:'+scale*count/maxValue+'%;background:'+color+'"></i><span>'+label+'</span></div>';
 }).join('')+'</div></div>').join('');
}
function getSeries(){
 return mode==='week'?data.week.map((r,i)=>({x:'W'+String(i+1).padStart(2,'0'),m:Number(r[1].slice(5,7)),date:r.slice(0,2),v:r.slice(2+meeting*2,4+meeting*2)})):
 data.monthly.map(r=>({x:r[0]+' 月',m:r[0],date:r.slice(1,3),v:r.slice(3+meeting*2,5+meeting*2)}));
}
function draw(){
 const list=getSeries(),len=list.length,w=Math.max(250,Math.round(el('plot').clientWidth)),h=w<480?212:265;
 const left=30,right=w-9,top=14,bottom=h-40,span=right-left,cell=span/len;
 const max=Math.ceil(Math.max(...list.flatMap(r=>r.v))/20)*20;
 const x=i=>left+(i+.5)*cell,y=v=>bottom-v/max*(bottom-top);
 let picture='<svg viewBox="0 0 '+w+' '+h+'" role="img" aria-label="'+names[meeting]+' 2025 與 2026 出席趨勢"><title>'+names[meeting]+'出席人數</title>';
 for(let m=1;m<=11;m++){
  const a=list.findIndex(r=>r.m===m),count=list.filter(r=>r.m===m).length;
  picture+='<rect x="'+(left+a*cell)+'" y="'+top+'" width="'+(count*cell+.1)+'" height="'+(bottom-top)+'" fill="'+data.colors[m-1]+'"/>';
  picture+='<text text-anchor="middle" x="'+(left+(a+count/2)*cell)+'" y="'+(bottom+16)+'" font-size="'+(w<450?10:13)+'">'+m+'月</text>';
 }
 for(let i=0;i<=4;i++){
  const value=max*i/4,yy=y(value);
  picture+='<path d="M'+left+' '+yy+' H'+right+'" stroke="#75897f" stroke-opacity=".30"/><text x="'+(left-4)+'" y="'+(yy+4)+'" text-anchor="end" font-size="11">'+value+'</text>';
 }
 if(mode==='week')for(let i=0;i<len;i+=w<520?8:4)picture+='<text x="'+x(i)+'" y="'+(bottom+33)+'" text-anchor="middle" font-size="10">'+list[i].x+'</text>';
 picture+='<line x1="'+x(position)+'" x2="'+x(position)+'" y1="'+top+'" y2="'+bottom+'" stroke="#4b5852" stroke-dasharray="2 3"/>';
 for(const [j,color,dash] of [[0,'#546783','6 4'],[1,'#006450','none']]){
  picture+='<polyline fill="none" stroke="'+color+'" stroke-width="'+(j?2.7:2)+'" stroke-dasharray="'+dash+'" stroke-linejoin="round" points="'+list.map((r,i)=>x(i)+','+y(r.v[j])).join(' ')+'"/>';
  picture+='<circle cx="'+x(position)+'" cy="'+y(list[position].v[j])+'" r="4" stroke="white" stroke-width="1.4" fill="'+color+'"/>';
 }
 el('plot').innerHTML=picture+'</svg>';
 const item=list[position],diff=item.v[1]-item.v[0],n=mode==='week'?0:1;
 el('readout').innerHTML='<div class="snapshot"><b>'+esc(item.x)+' · '+esc(item.date.join(' ／ '))+'</b><span>2025　'+fmt(item.v[0],n)+' 人</span><span>2026　'+fmt(item.v[1],n)+' 人</span><strong class="'+tone(diff)+'">'+signed(diff,n)+' 人（'+(item.v[0]?signed(diff/item.v[0]*100,1)+'%':'無基期')+'）</strong></div>';
 el('prev').disabled=position===0;el('next').disabled=position===len-1;el('position').max=len-1;el('position').value=position;el('position').setAttribute('aria-valuetext',item.x);
}
function renderSeries(){
 const isWeek=mode==='week';el('plot-title').textContent=names[meeting]+(isWeek?'每週出席人數':'各月平均每週人數');
 el('period-label').textContent=isWeek?'選擇週次':'選擇月份';
 el('chart-note').textContent=isWeek?'月份色塊依 2026 年主日。第 22 週在 2025 年是 6/1，在 2026 年是 5/31。點選圖表可看該週數字。':'每月按各年實際主日週數計算平均。點選圖表可看該月數字。';
 el('metrics').innerHTML=data.average.map((r,i)=>'<button type="button" data-meeting="'+i+'" aria-pressed="'+(meeting===i)+'">'+names[i]+'<strong>'+fmt(r[2])+' <span class="unit">人／週</span></strong><small>年增 '+pct(r[4])+'</small></button>').join('');
 for(const btn of el('modes').querySelectorAll('button'))btn.setAttribute('aria-pressed',String(btn.dataset.mode===mode));
 const n=isWeek?0:1;table('series-table',[isWeek?'週次':'月份','2025','2026','增減','增減率'],getSeries().map(r=>[r.x,fmt(r.v[0],n),fmt(r.v[1],n),signed(r.v[1]-r.v[0],n),r.v[0]?signed((r.v[1]/r.v[0]-1)*100,1)+'%':'無基期']));
 draw();
}
el('metrics').onclick=e=>{const b=e.target.closest('button');if(b){meeting=Number(b.dataset.meeting);renderSeries();el('metrics').querySelector('[aria-pressed=true]').focus({preventScroll:true})}};
el('modes').onclick=e=>{const b=e.target.closest('button');if(!b||b.dataset.mode===mode)return;const m=getSeries()[position].m;mode=b.dataset.mode;position=getSeries().findIndex(r=>r.m===m);renderSeries()};
el('position').oninput=e=>{position=Number(e.target.value);draw()};el('prev').onclick=()=>{position--;draw()};el('next').onclick=()=>{position++;draw()};
el('plot').onclick=e=>{const rect=el('plot').getBoundingClientRect(),n=getSeries().length;position=Math.max(0,Math.min(n-1,Math.floor((e.clientX-rect.left-30)/(rect.width-39)*n)));draw()};
const observer=new ResizeObserver(()=>draw());observer.observe(el('plot'));
bars('district-bars',data.district.map(r=>[r[0],[[r[3],'#087461'],[r[5],'#ad5044']]]),Math.max(...data.district.flatMap(r=>[r[3],r[5]])));
table('district-table',['小區','新增（占比）','無出席紀錄（占比）','遷出'],data.district.map(r=>[r[0],r[3]+'（'+pct(r[4])+'）',r[5]+'（'+pct(r[6])+'）',r[7]]));
el('member-count').textContent=data.memberCount;
el('class-note').textContent='各類占比以全組 '+data.memberCount+' 人計算。另有 '+data.uncategorized+' 人兩年都有出席，未達上述分類門檻，明細收在 Excel「分區名單」。';
el('class-bars').innerHTML=data.classes.filter(x=>x[1]).map(([k,v,p])=>'<div class="pair"><strong>'+esc(k)+'</strong><span>'+v+' 人　'+pct(p)+'</span></div>').join('');
table('meeting-change',['聚會','明顯增加','明顯減少'],data.meetingChanges);
const countShare=(count,unit,share)=>count.toLocaleString('zh-TW')+' '+unit+'（'+pct(share)+'）';
const ageBars=data.age.map(([band,share25,share26,count25,count26])=>[band,[[count25,'#657892',share25],[count26,'#087461',share26]]]);
const maxAgeCount=Math.max(...ageBars.flatMap(([,years])=>years.map(([count])=>count)));
bars('age-bars',ageBars,maxAgeCount,100);
table('stages',['主日群組','2025','2026'],data.stage.map(([label,a,b,n,m])=>[label,countShare(n,'人次',a),countShare(m,'人次',b)]));
for(const v of ['全大組',...data.district.map(r=>r[0])])el('area').add(new Option(v,v));
for(const v of ['2026 新增','2026 無出席紀錄','遷出','明顯增加','明顯減少','穩定持續','聚會別轉變'])el('kind').add(new Option(v,v));
function nameCard([,name,,note,differences,percent,meetingStats]){
 const change=describeChange(differences,percent,meetingStats);
 const color=n=>n===0?'':tone(n);
 const meetings=change.meetings.map((label,i)=>'<span class="'+color(differences[i])+'">'+esc(label)+'</span>').join('');
 return '<li class="name"><div class="person-total"><strong>'+esc(name)+'</strong><span class="'+color(change.net)+'">'+esc(change.summary)+'</span></div><div class="person-meetings">'+meetings+'</div>'+(note?'<small>'+esc(note)+'</small>':'')+'</li>';
}
function renderNames(){
 const a=el('area').value,k=el('kind').value;
 el('stable-rule').hidden=k!=='穩定持續';
 const matches=people.filter(([area,,kind,note])=>(a==='全大組'||area===a)&&(k==='遷出'?note.split('、').includes('遷出')&&kind==='2026 無出席紀錄':k===kind));
 el('list-info').textContent=a+' · '+k+'　'+matches.length+' 人｜2026 比 2025（次）';
 if(k==='2026 無出席紀錄')el('list-info').textContent+='。2025 年同期有出席，2026 年 1–11 月本大組三種聚會點名均為零。';
 if(k==='遷出')el('list-info').textContent+='。原站已註記遷出，這些人已計入「2026 無出席紀錄」。';
 el('names').innerHTML=data.district.map(([area])=>{const rows=matches.filter(row=>row[0]===area);return rows.length?'<h3>'+esc(area)+'</h3><ul class="name-list">'+rows.map(nameCard).join('')+'</ul>':''}).join('');
}
function showLinkedRoster(){
 if(location.hash==='#stable'){
  const kinds=new Map([['increase','明顯增加'],['decrease','明顯減少'],['absent','2026 無出席紀錄'],['moved','遷出']]);
  el('kind').value=kinds.get(new URLSearchParams(location.search).get('kind'))||'穩定持續';
  el('area').value='全大組';el('stable').open=true;
 }
 renderNames();
}
el('area').onchange=el('kind').onchange=renderNames;
window.addEventListener('hashchange',showLinkedRoster);showLinkedRoster();renderSeries();
