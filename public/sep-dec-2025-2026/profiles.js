import { metrics } from './model.js';

export const profileItems = [...metrics, ['core','中幹']];
const changeBands = [['more','2026 多來了','up'], ['steady','持續有來','flat'], ['less','2026 少來了','down']];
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
export function changeBand(before,after) {
  if (!before && !after) return null;
  if (!before || after-before>5) return 'more';
  if (!after || before-after>5) return 'less';
  return 'steady';
}
function personRow(person, roles, metric) {
  const [before,after]=person.counts;
  const delta=after-before;
  const row=element('li');
  row.append(element('strong',person.name),element('small',roles[person.age]));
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
  for (const person of people) bands.get(changeBand(...person.counts))?.push(person);
  for (const [id,label,color] of changeBands) {
    const members=bands.get(id);
    const section=element('section');section.dataset.band=id;
    const baptismLabels={more:'2026 受浸紀錄增加',steady:'兩期都有受浸紀錄',less:'2026 受浸紀錄減少'};
    section.append(element('h4',metric==='baptism'?baptismLabels[id]:label,color));
    if (members.length) {
      const score=p=>id==='steady'?p.counts[1]:Math.abs(p.counts[1]-p.counts[0]);
      members.sort((a,b)=>score(b)-score(a) || b.counts[1]-a.counts[1] || a.name.localeCompare(b.name,'zh-Hant'));
      const list=element('ul',undefined,'change-roster');
      const preview=5;
      list.append(...members.slice(0,preview).map(p=>personRow(p,roles,metric)));
      section.append(list);
      if (members.length>preview) {
        const more=element('button','顯示其餘名單','more-people');
        more.type='button';
        more.addEventListener('click',()=>{
          list.append(...members.slice(preview).map(p=>personRow(p,roles,metric)));
          more.remove();
        });
        section.append(more);
      }
    } else section.append(element('p','本組沒有符合者。','hint'));
    box.append(section);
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
    if (id==='baptism') panel.append(element('p','這裡只比較兩期登錄的受浸次數。','hint'));
    if (id==='sunday') panel.append(element('p','個人主日次數包含兒童，採全部同期週。','hint'));
    if (id==='core') {
      const link=element('a','查看這一組的中幹資格變化');link.href='#core';
      panel.append(element('p','列出任一期達到中幹標準的人，比較其主日、禱告與小排的出席次數。','hint'),link);
    }
    panel.append(changeDetails(people,roles,id));
    panels.append(panel);
  }
}
