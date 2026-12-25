import { metrics } from './model.js';

export const profileItems = [...metrics, ['core','中幹']];
const minimumIncrease = 3;
const changeBands = [
  ['new','新人或恢復',`2025 年同期出席 0 或 1 次，且 2026 年多來至少 ${minimumIncrease} 次。`,'up'],
  ['more','2026 出席增加',`比 2025 年同期多來至少 ${minimumIncrease} 次。`,'up'],
  ['steady','堅定持續','2025、2026 年同期各有 11 次以上。','flat'],
  ['less','2026 出席減少','2025 年同期至少 5 次，且 2026 年比去年少至少 5 次。','down']
];
const format = (n,places=0) => n===null?'—':n.toLocaleString('zh-TW',{minimumFractionDigits:places,maximumFractionDigits:places});
const share = (n,denominator) => denominator ? (100*n/denominator).toFixed(1)+'%' : '—';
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
export function changeBandsFor(before,after) {
  const bands=[];
  if (after-before>=minimumIncrease) {
    if (before<=1) bands.push('new');
    bands.push('more');
  }
  if (before>=11 && after>=11) bands.push('steady');
  if (before-after>=5) bands.push('less');
  return bands;
}
function personRow(person, roles, metric) {
  const [before,after]=person.counts;
  const delta=after-before;
  const row=element('li');
  row.append(element('strong',person.name),element('small',(person.district || '小區未註明')+' · '+roles[person.age]));
  const years=element('div',undefined,'person-years');
  years.append(element('span','2025　'+before+' 次'),element('span','→'),element('span','2026　'+after+' 次'));
  const label=delta===0?'次數相同':(delta>0?'多 ':'少 ')+Math.abs(delta)+' 次';
  const change=element('div',label,delta>0?'up':delta<0?'down':'flat');
  const record=metric==='baptism'?'受浸紀錄':'出席紀錄';
  if (!before || !after) change.append(element('small',' · '+(!before?'2025':'2026')+' 同期無'+record));
  else if (Math.abs(delta)>10) change.append(element('small',delta>0?' · 明顯增加':' · 明顯減少'));
  row.append(years,change);
  return row;
}
function changeDetails(people,roles,metric) {
  const box=element('div',undefined,'change-bands');
  const bands=new Map(changeBands.map(([id])=>[id,[]]));
  for (const person of people) {
    for (const id of changeBandsFor(...person.counts)) bands.get(id).push(person);
  }
  for (const [id,label,rule,color] of changeBands) {
    const members=bands.get(id);
    const category=element('details');
    category.dataset.band=id;
    const heading=element('summary');
    heading.append(element('strong',label,color),element('span',format(members.length)+' 人','cohort-size'));
    category.append(heading,element('p',rule,'hint'));
    const districts=new Map();
    for (const person of members) {
      const district=person.district || '小區未註明';
      if (!districts.has(district)) districts.set(district,[]);
      districts.get(district).push(person);
    }
    const ordered=[...districts].sort(([a],[b])=>a.localeCompare(b,'zh-Hant',{numeric:true}));
    for (const [district,peopleInDistrict] of ordered) {
      const detail=element('details',undefined,'district-roster');
      const summary=element('summary');
      summary.append(element('span',district),element('span',format(peopleInDistrict.length)+' 人','district-size'));
      detail.append(summary);
      detail.addEventListener('toggle',()=>{
        if (!detail.open || detail.querySelector('ul')) return;
        const score=p=>id==='steady'?p.counts[1]:Math.abs(p.counts[1]-p.counts[0]);
        peopleInDistrict.sort((a,b)=>score(b)-score(a) || b.counts[1]-a.counts[1] || a.name.localeCompare(b.name,'zh-Hant'));
        const list=element('ul',undefined,'change-roster');
        list.append(...peopleInDistrict.map(p=>personRow(p,roles,metric)));
        detail.append(list);
      });
      category.append(detail);
    }
    if (!members.length) category.append(element('p','本組沒有符合者。','hint'));
    box.append(category);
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

export function renderAgeProfiles(distributions,chosen,group,groups,roles) {
  const ages=[];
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

  }
  document.getElementById('age-panels').replaceChildren(...ages);
}

export function renderChangeProfiles(rosters,chosen,group,groups,roles) {
  const panels=document.getElementById('change-panels');
  panels.replaceChildren();
  if (!group) return;
  for (const [id,name] of profileItems) {
    if (!chosen.includes(id)) continue;
    const people=rosters[id].filter(p=>p.group===group);
    const panel=profilePanel(id,name,groups[group]);
    if (id==='baptism') panel.append(element('p','本項依兩期登錄的受浸次數分類。「新人或恢復」在此表示今年新增受浸紀錄。','hint'));
    if (id==='sunday') panel.append(element('p','個人主日次數包含兒童，採全部同期週。','hint'));
    if (id==='core') {
      const link=element('a','查看這一組的中幹資格變化');link.href='#core';
      panel.append(element('p','列出任一期達到中幹標準的人，比較其主日、禱告與小排的出席次數。','hint'),link);
    }
    panel.append(changeDetails(people,roles,id));
    panels.append(panel);
  }
}
