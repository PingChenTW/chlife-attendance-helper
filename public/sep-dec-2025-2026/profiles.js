import { metrics } from './model.js';

export const profileItems = [...metrics, ['core','中幹']];
const changeBands = [
  [4,'增加逾 10 次','up'], [6,'穩定（−5 至 +5 次）','flat'], [8,'減少逾 10 次','down'],
  [5,'增加 6–10 次','up'], [7,'減少 6–10 次','down']
];
const format = (n,places=0) => n===null?'—':n.toLocaleString('zh-TW',{minimumFractionDigits:places,maximumFractionDigits:places});
const share = (n,denominator) => denominator ? (100*n/denominator).toFixed(1)+'%' : '—';
const signed = n => (n>0?'+':n<0?'−':'')+format(Math.abs(n));
function element(tag,text,cls) {
  const el=document.createElement(tag);
  if (text!==undefined) el.textContent=text;
  if (cls) el.className=cls;
  return el;
}
export function selectedItems(query, fallback) {
  if (query===null) return [fallback];
  const wanted=new Set(query.split(','));
  return profileItems.map(([id])=>id).filter(id=>wanted.has(id));
}
function ageChart(distribution,roles,metric) {
  const {years,unit,places}=distribution;
  const chart=element('div',undefined,'age-chart');
  const max=Math.max(1,...years.flatMap(y=>y.bands.map(b=>b.value??0)));
  for (const [i,role] of roles.entries()) {
    const band=element('div',undefined,'age-band');
    band.append(element('h5',role));
    years.forEach(({bands,total},y)=>{
      const {value,display,frequency}=bands[i];
      const line=element('div',undefined,'age-line y'+y);
      const rail=element('span',undefined,'rail'),bar=element('i');
      bar.style.width=((value??0)/max*100)+'%';rail.append(bar);
      const label=value===null?'缺資料':format(display,places)+' '+unit+'（'+share(value,total)+'）';
      line.append(element('small',String(2025+y)),rail,element('span',label,'age-amount'));
      if (metric!=='baptism' && frequency!==null) line.append(element('small','合計 '+format(frequency)+' 次','frequency'));
      band.append(line);
    });
    chart.append(band);
  }
  return chart;
}
export function changeBand(before,after) {
  const delta=after-before;
  if (delta>10) return 4;
  if (delta>=6) return 5;
  if (delta>=-5) return 6;
  return delta>=-10?7:8;
}
function rosterTotals(people) {
  return people.reduce((acc,p)=>{
    acc[0]+=p.counts[0]; acc[1]+=p.counts[1]; return acc;
  },[0,0]);
}
function countSummary([before,after]) {
  const box=element('span',undefined,'count-summary');
  box.append(element('span','2025　'+format(before)+' 次'),element('span','2026　'+format(after)+' 次'),
    element('span','兩期合計 '+format(before+after)+' 次'));
  const delta=after-before;
  const rate=before?(delta>0?'+':delta<0?'−':'')+share(Math.abs(delta),before):'基期為零';
  box.append(element('span','增減 '+signed(delta)+' 次（'+rate+'）',delta>0?'up':delta<0?'down':'flat'));
  return box;
}
function appendRoster(detail,people,groups,roles) {
  const list=element('ul',undefined,'change-roster');
  const sorted=[...people].sort((a,b)=>Math.abs(b.counts[1]-b.counts[0])-Math.abs(a.counts[1]-a.counts[0]) ||
    a.group-b.group || a.age-b.age || a.name.localeCompare(b.name,'zh-Hant'));
  const more=element('button',undefined,'more-people');more.type='button';
  let shown=0;
  function appendPage(limit) {
    const fragment=document.createDocumentFragment();
    for (const p of sorted.slice(shown,limit)) {
      const item=element('li');
      item.append(element('strong',p.name),element('small',groups[p.group]+' · '+roles[p.age]),countSummary(p.counts));
      fragment.append(item);
    }
    list.append(fragment);
    shown=Math.min(people.length,limit);
    more.hidden=shown===people.length;
    more.textContent='顯示其餘 '+format(people.length-shown)+' 人';
  }
  detail.append(list,more);
  appendPage(50);
  more.addEventListener('click',()=>appendPage(people.length));
}
function changeDetails(people,groups,roles) {
  const box=element('div',undefined,'change-bands');
  const bands=new Map(changeBands.map(([id])=>[id,[]]));
  for (const p of people) bands.get(changeBand(...p.counts)).push(p);
  for (const [col,label,color] of changeBands) {
    const members=bands.get(col),count=members.length;
    const detail=element('details'),summary=element('summary');
    detail.dataset.band=String(col);
    summary.append(element('span',label,color),element('b',format(count)+' 人（'+share(count,people.length)+'）'),
      countSummary(rosterTotals(members)));
    detail.append(summary);
    if (count) {
      const counts=roles.map(()=>0);
      for (const p of members) counts[p.age]++;
      const ages=element('ul',undefined,'change-ages');
      roles.forEach((role,i)=>ages.append(element('li',role+'　'+format(counts[i])+' 人（'+share(counts[i],count)+'）')));
      detail.append(ages);
      detail.addEventListener('toggle',()=>{
        if (detail.open && !detail.querySelector('.change-roster')) appendRoster(detail,members,groups,roles);
      });
    } else detail.append(element('p','這個分類有 0 人。','hint'));
    box.append(detail);
  }
  return box;
}
function profilePanel(id,name,scope) {
  const panel=element('article',undefined,'panel profile');
  panel.dataset.metric=id;
  const heading=element('div',undefined,'section-heading');
  heading.append(element('h3',name),element('span',scope+' · 9–12 月同期','profile-scope'));
  panel.append(heading);
  return panel;
}

export function renderProfiles(distributions,rosters,chosen,group,groups,roles) {
  const ages=[], changes=[];
  for (const [id,name] of profileItems) {
    if (!chosen.includes(id)) continue;
    const scope=groups[group],distribution=distributions[id];
    const agePanel=profilePanel(id,name,scope);
    const counts=element('p',undefined,'profile-totals');
    distribution.years.forEach((year,i)=>counts.append(element('b',(2025+i)+' 同期　'+format(year.total,distribution.places)+' '+distribution.unit)));
    const period=id==='core'?'兩期分別按達標人數計算。':id==='baptism'?'按同期受浸紀錄加總。':
      (id==='sunday'?'各年齡層共用總覽剔除四週後保留的 ':'各年齡層共用總覽的 ')+distribution.weeks+' 個同期週。';
    agePanel.append(counts,element('p',distribution.measure+'。'+period+' 括號為該年同期占比。','hint'),ageChart(distribution,roles,id));
    ages.push(agePanel);

    const people=group?rosters[id].filter(p=>p.group===group):rosters[id];
    const changePanel=profilePanel(id,name,scope);
    changePanel.append(element('p','兩期共 '+format(people.length)+' 人。'+
      (id==='core'?'任一期達 70% 即列入，兩期都取主日、禱告、小排實際出席次數。':
       id==='baptism'?'比較兩期受浸紀錄次數。差 1 次也列入 ±5 次。':
       '按同名合併後的實際出席次數比較，納入任一期有出席的人。')+
      (id==='sunday'?' 個人主日含兒童，兩期各計全部配對週。':'')+' 點開分類可查看遮名名單。','hint'),
      countSummary(rosterTotals(people)),changeDetails(people,groups,roles));
    if (id==='core') {
      const link=element('a','查看中幹新增、持續達標及退出名單');link.href='#core';changePanel.append(link);
    }
    changes.push(changePanel);
  }
  document.getElementById('age-panels').replaceChildren(...ages);
  document.getElementById('change-panels').replaceChildren(...changes);
}
