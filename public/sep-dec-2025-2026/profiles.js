import { metrics } from './model.js';
import { renderRosterTree, summarizeRoster } from './roster-tree.js';

export const profileItems = [...metrics, ['core','中幹']];
const minimumIncrease = 3;
const changeBands = [
  {id:'new',label:'新人或恢復',color:'up'},
  {id:'more',label:'2026 出席增加',shortLabel:'出席增加',color:'up'},
  {id:'steady',label:'堅定持續',color:'flat'},
  {id:'less',label:'2026 出席減少',shortLabel:'出席減少',color:'down'}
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
    const isYouth=years[0].bands[i].derongVisits!==undefined;
    if (isYouth || years[0].bands[i].excludedChildren!==undefined) {
      const note=element('div',undefined,isYouth?'derong-youth':'excluded-children');
      note.append(element('strong',isYouth?'其中得榮少年（已計入）':'未受浸兒童（未計入）'));
      years.forEach(({bands},y)=>{
        const {excludedChildren,derongVisits,frequency}=bands[i];
        const average=isYouth && derongVisits!==null ? derongVisits/distribution.weeks : excludedChildren;
        const ratio=isYouth && derongVisits!==null ? `（${share(derongVisits,frequency)}）` : '';
        const label=average==null?'缺資料':'週平均 '+format(average,places)+' 人'+ratio;
        note.append(element('div',`${2025+y}　${label}`));
      });
      if (isYouth) note.append(element('small','占比以當年青少年主日出席人次計算。','hint'));
      band.append(note);
    }
    chart.append(band);
  }
  return chart;
}
export function changeBandFor(before,after) {
  if (after-before>=minimumIncrease) return before<=1 ? 'new' : 'more';
  if (before-after>=5) return 'less';
  if (before>=11 && after>=11) return 'steady';
  return null;
}
function personRow(person, roles, metric, groupName) {
  const [before,after]=person.counts;
  const delta=after-before;
  const row=element('li');
  const location=[groupName,person.district || '小區未註明',roles[person.age] ?? '未註明'].filter(Boolean).join(' · ');
  row.append(element('strong',person.name),element('small',location));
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
function profilePanel(id,name,scope) {
  const panel=element('article',undefined,'panel profile');
  panel.dataset.metric=id;
  const heading=element('div',undefined,'section-heading');
  heading.append(element('h3',name),element('span',scope+(id==='baptism'?' · 全年受浸':' · 9–12 月同期'),'profile-scope'));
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
    distribution.years.forEach((year,i)=>counts.append(element('b',(2025+i)+(id==='baptism' ? (i?' 至 12/27　':' 全年　') : ' 同期　')+format(year.total,distribution.places)+' '+distribution.unit)));
    const period=id==='core'?'兩期分別按達標人數計算。':id==='baptism'?'2025 採全年，2026 統計至 12/27。':
      (id==='sunday'?'各年齡層共用全召會剔除四週後保留的 ':'各年齡層共用總覽的 ')+distribution.weeks+' 個同期週。';
    const coverage=distribution.aggregateYear?' '+distribution.aggregateYear+' 年週報只提供大組人數，未提供年齡分布。':'';
    agePanel.append(counts,element('p',distribution.measure+'。'+period+' 括號為該年占比。'+coverage,'hint'),ageChart(distribution,roles,id));
    ages.push(agePanel);

  }
  document.getElementById('age-panels').replaceChildren(...ages);
}

export function createChangePanel(metric,name,people,catalog,groups,roles,openGroups,aggregateYear) {
  const panel=profilePanel(metric,name,'2025／2026');
  if (aggregateYear) {
    panel.append(element('p',aggregateYear+' 年週報只有各大組人數，缺少逐人點名，無法判定個人出席增減。','hint'));
    return panel;
  }
  if (metric==='baptism') {
    const bands=[{id:'2025',label:'2025 受浸',color:'flat'},{id:'2026',label:'2026 受浸',color:'up'}];
    const tree=summarizeRoster(people,catalog,bands,p=>p.counts[1]?'2026':'2025',roles);
    panel.append(element('p','此處列具名者。總覽另含姓名欄僅有訪客、福友等註記的受浸紀錄。','hint'));
    panel.append(renderRosterTree(tree,bands,groups,openGroups,members=>{
      const list=element('ul',undefined,'change-roster');
      for (const p of members) {
        const row=element('li');
        row.append(element('strong',p.name),element('small',[groups[p.group],p.district || '小區未註明',roles[p.age]].join(' · ')));
        list.append(row);
      }
      return list;
    }));
    return panel;
  }
  const tree=summarizeRoster(people,catalog,changeBands,p=>changeBandFor(...p.counts),roles);
  panel.append(renderRosterTree(tree,changeBands,groups,openGroups,(members,band,level)=>{
    const score=p=>band==='steady'?p.counts[1]:Math.abs(p.counts[1]-p.counts[0]);
    members.sort((a,b)=>score(b)-score(a) || b.counts[1]-a.counts[1] || a.name.localeCompare(b.name,'zh-Hant'));
    const list=element('ul',undefined,'change-roster');
    list.append(...members.map(p=>personRow(p,roles,metric,level==='role' ? groups[p.group] : null)));
    return list;
  }));
  if (metric==='core') {
    const link=element('a','查看中幹資格名單');
    link.href='#core';
    panel.append(link);
  }
  return panel;
}
