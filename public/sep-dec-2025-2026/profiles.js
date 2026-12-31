import { metrics } from './model.js';

export const profileItems = [...metrics, ['core','中幹']];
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

const attendanceBands = [
  ['new','新增或恢復','up'], ['more','出席增加','up'], ['same','出席次數相近','flat'],
  ['less','出席減少','down'], ['gone','今年無出席','down']
];
export function changeBandFor(a,b) {
  if (!a && !b) return null;
  if (!a) return 'new';
  if (!b) return 'gone';
  if (b-a>=3) return 'more';
  if (a-b>=3) return 'less';
  return 'same';
}
function detailRow(title,level,opened=false) {
  const block=element('details',undefined,level);
  const head=element('summary',undefined,'flow-line');
  head.append(element('strong',title,'roster-label'));
  block.open=opened;
  block.append(head);
  return block;
}
function lazyOpen(details,render) {
  function open() {
    if (!details.open) return;
    details.removeEventListener('toggle',open);
    render();
  }
  details.addEventListener('toggle',open);
}
function allocate(rows,year,divisor,target=null) {
  const raw=rows.map(r=>r.visits[year]), result=raw.map(n=>Math.floor(10*n/divisor));
  const count=(target===null?Math.round(raw.reduce((s,n)=>s+n,0)*10/divisor):Math.round(target*10))-result.reduce((s,n)=>s+n,0);
  const order=raw.map((n,i)=>({i,rem:10*n%divisor})).sort((a,b)=>b.rem-a.rem || a.i-b.i);
  for (const {i} of order.slice(0,count)) result[i]++;
  return result.map(n=>n/10);
}
export function createChangePanel(metric,name,people,groups,roles,openGroups,group,overview,resultsForGroup,filter) {
  const scope=filter.label;
  const partial=Boolean(filter.district || filter.role);
  const panel=profilePanel(metric,name,scope);
  const isCore=metric==='core', baptism=metric==='baptism', reading=metric==='lifeStudy';
  const weekly=!isCore && !baptism;
  const divisor=metric==='sunday'?13:17;
  const unit=weekly?(metric==='home'?'週平均人次':'週平均人數'):isCore?'達標人數':'全年受浸人數';
  const digits=weekly?1:0;
  const display=n=>n==null?'—':format(n,digits);
  const available=reading?[false,true]:[true,true];
  const bands=isCore ? [['new','新達標','up'],['same','兩期皆達標','flat'],['gone','今年未達標','down']]
    : baptism ? [['old','2025 受浸','flat'],['new','2026 受浸','up']]
    : reading ? [['current','2026 有出席','flat']] : attendanceBands;
  const records=people.map(p=>{
    if (p.extra) return {...p,band:'extra'};
    const [a,b]=p.counts;
    const band=isCore?(a<36?'new':b<36?'gone':'same'):baptism?(b?'new':'old'):reading?'current':changeBandFor(a,b);
    const visits=isCore?[Number(a>=36),Number(b>=36)]:p.visits??p.counts;
    return {...p,band,visits};
  });
  const note=isCore?'主日、禱告、小排共 51 次，達 36 次列入當年中幹。':
    baptism?'2025 全年及 2026 至 12/27，各年每人計一次。':
    reading?'2025 僅有大組週報，個人名單與身分只列 2026 年。':
    '兩年各 17 週。兩年皆出席，增減 3 次以上列增加或減少，相差 0–2 次列「出席次數相近」。';
  panel.append(element('p',note+(metric==='sunday'?' 主日依 17 週含兒童紀錄分類，週平均依總覽採計的 13 週主日欄計算。':'')+
    (metric==='home'?' 出訪、受訪分別計次，同一人只列一筆。':''),'hint'));
  if (!reading&&!isCore&&!baptism) {
    const rules=element('details',undefined,'flow-rule');
    rules.append(element('summary','查看分類標準'),element('p','2025 零次、2026 有出席列新增或恢復。2025 有出席、2026 零次列今年無出席。新增或恢復按 2026 出席次數分層。增加、相近、減少按兩年中較少一年的出席次數分層。兩年採最後歸屬的大組、小區及最近出席身分。','hint'));
    panel.append(rules);
  }
  const unitLabel=element('div',undefined,'flow-line flow-head');
  for(const t of [unit,'2025','2026','增減']) unitLabel.append(element('span',t));
  panel.append(unitLabel);
  function values(line,a,b) {
    const diff=a===null||b===null?null:Math.round((b-a)*10)/10;
    line.append(element('span',display(a)),element('span',display(b)),
      element('b',diff===null?'—':(diff>0?'+':'')+display(diff),diff>0?'up':diff<0?'down':'flat'));
  }
  function listOf(rows) {
    const list=element('ul',undefined,'change-roster');
    for(const p of rows){
      const item=personRow(p,roles,metric,groups[p.group]);
      if(metric==='sunday') {
        const years=item.querySelector('.person-years');
        years.prepend(element('b','17 週出席'));
        const included=element('div',undefined,'person-years included');
        included.append(element('b','13 週採計'),element('span','2025　'+p.visits[0]+' 次'),
          element('span','→'),element('span','2026　'+p.visits[1]+' 次'));
        item.insertBefore(included,years.nextElementSibling);
        if(p.visits.every(n=>n===0)) item.append(element('small','兩年均未計入週平均','uncounted'));
      }
      if(reading||baptism) {
        item.replaceChildren(item.firstChild,item.children[1]);
        item.append(element('span',reading?'2026 出席 '+p.counts[1]+' 次':(p.counts[1]?'2026':'2025')+' 年受浸'));
      }
      list.append(item);
    }
    return list;
  }
  function renderFrequency(item,people,a,b,id) {
    const ranges=[[1,3],[4,7],[8,10],[11,14],[15,metric==='home'?Infinity:17]];
    const buckets=ranges.map(([low,high])=>{
      const members=people.filter(p=>{
        const minimum=id==='new' ? p.counts[1] : Math.min(...p.counts);
        return minimum>=low && minimum<=high;
      });
      const visits=[0,1].map(i=>members.reduce((sum,p)=>sum+p.visits[i],0));
      const label=Number.isFinite(high)?low+'–'+high+' 次':low+' 次以上';
      return {label,members,visits};
    });
    const averages=[a,b].map((target,i)=>allocate(buckets,i,divisor,target));
    const box=element('div',undefined,'frequency-breakdown');
    const explanation={
      new:'2025 年為 0 次，按 2026 年出席次數分層。例如 0 次變 12 次，列入 11–14 次。',
      more:'按較少的 2025 年出席次數分層。例如 2 次變 15 次，列入 1–3 次。',
      same:'按兩年中較少一年的出席次數分層。例如 10 次變 12 次，列入 8–10 次。',
      less:'按較少的 2026 年出席次數分層。例如 15 次變 2 次，列入 1–3 次。'
    };
    box.append(element('p',explanation[id],'frequency-help'));
    if ((id==='more'||id==='less') && metric!=='home') {
      box.append(element('p','每年最多 17 次，增減至少 3 次，因此較少的一年最多 14 次。','frequency-help'));
    }
    const header=element('div',undefined,'flow-line frequency-columns');
    for(const label of ['出席次數','2025','2026','增減'])header.append(element('span',label));
    box.append(header);
    for(const [i,bucket] of buckets.entries()) {
      const {label,members,visits}=bucket;
      const detail=detailRow(label,'frequency-band');
      detail.dataset.range=label;
      const line=detail.firstChild;
      const caption=element('span',undefined,'frequency-name');
      caption.append(element('strong',label),element('small',format(members.length)+' 人'));
      line.firstChild.replaceChildren(caption);
      values(line,averages[0][i],averages[1][i]);
      if(!members.length) {
        const empty=element('div',undefined,'flow-line frequency-empty');
        empty.append(...line.children);
        box.append(empty);
        continue;
      }
      lazyOpen(detail,()=>{
        const title='總覽採計的 '+divisor+' 週';
        const sums=visits.map((n,y)=>(2025+y)+' 年 '+format(n)+' 次');
        detail.append(element('p',title+'　'+sums.join('，'),'frequency-sums'),listOf(members));
      });
      box.append(detail);
    }
    const subtotal=element('div',undefined,'flow-line frequency-total');
    subtotal.append(element('strong','五層合計'));
    values(subtotal,a,b);
    box.append(subtotal);
    if(metric==='sunday') {
      const zero=people.filter(p=>p.visits.every(n=>n===0)).length;
      if(zero) box.append(element('p','其中 '+format(zero)+' 人兩年均未計入週平均。展開名單可核對完整 17 週與總覽採計的次數。','frequency-help'));
    }
    item.append(box);
  }
  function renderBands(box,members,root=false,number=null,targets=[null,null]) {
    const rows=bands.map(([id,label,color])=>{
      const people=members.filter(p=>p.band===id);
      return {id,label,color,people,visits:[0,1].map(i=>people.reduce((n,p)=>n+p.visits[i],0))};
    });
    const extra=members.filter(p=>p.extra);
    if ((weekly||baptism)&&extra.length)rows.push({id:'extra',label:'週報另計',color:'flat',people:extra,
      visits:[0,1].map(i=>extra.reduce((s,p)=>s+p.visits[i],0))});
    const table=element('div',undefined,'flow-table');
    const totals=[0,0];
    const columns=[0,1].map(i=>weekly?allocate(rows,i,divisor,targets[i]):rows.map(row=>row.visits[i]));
    for (const [j,row] of rows.entries()){
      const {id,label,color,people}=row;
      const item=detailRow(label,'flow-band',root && id==='new' && bands===attendanceBands && people.length>0);
      item.dataset.band=id;
      const line=item.firstChild;
      line.firstChild.classList.add(color);
      const [a,b]=columns.map((col,i)=>available[i]?col[j]:null);
      totals[0]+=a;totals[1]+=b;
      values(line,a,b);
      if (!people.length) {
        const empty=element('div',undefined,'flow-line empty');
        empty.append(...line.children);
        table.append(empty);
        continue;
      }
      lazyOpen(item,()=>{
        if(id==='extra'){
          for(const [key,title] of [['label','訪客、福友等未具名紀錄'],['repeat','同人同週同項重複登錄']]){
            const hits=people.filter(p=>p.extra===key);
            if (hits.length) item.append(element('p',title+'　'+[0,1].map(i=>available[i]?hits.reduce((s,p)=>s+p.visits[i],0)+' 次':'—').join(' → '),'hint'));
          }
          return;
        }
        item.append(element('p',label+'（'+format(people.length)+' 人）','flow-count'));
        const sorted=people.slice().sort((x,y)=>Math.abs(y.counts[1]-y.counts[0])-Math.abs(x.counts[1]-x.counts[0])||y.counts[1]-x.counts[1]);
        if (bands===attendanceBands && id!=='gone') {
          renderFrequency(item,sorted,a,b,id);
        } else item.append(listOf(sorted));
      });
      table.append(item);
    }
    const foot=element('div',undefined,'flow-line flow-total');
    foot.append(element('strong',root?'合計':'小計'));
    const overall=totals.map((n,i)=>available[i]?Math.round(n*10)/10:weekly&&!partial&&(root||number)?Math.round((root?overview:targets)[i]*10)/10:null);
    if(root&&!partial&&(weekly||isCore||baptism)) {
      for(const i of [0,1])if(available[i]&&overall[i]!==Math.round(overview[i]*10)/10)throw Error('合計差異 '+metric+' '+group);
    }
    if(!partial&&(root||number)&&reading&&weekly){
      const summary=element('div',undefined,'flow-line empty');
      summary.append(element('span','2025 週報彙總'),element('span',display(overall[0])),element('span','—'),element('span','—'));
      table.prepend(summary);
    }
    values(foot,...overall);
    table.append(foot);
    box.append(table);
  }
  function addBranches(box,parent,level,labels,locate,target) {
    const buckets=labels.map(label=>{
      const rows=parent.filter(p=>locate(p)===label);
      const visits=[0,1].map(i=>rows.reduce((sum,p)=>sum+p.visits[i],0));
      return {label,rows,visits};
    });
    if (reading && weekly && level==='group') {
      for(const b of buckets)b.visits[0]=Math.round(resultsForGroup(groups.indexOf(b.label),metric)[0]*divisor);
    }
    const values=[0,1].map(i=>weekly?allocate(buckets,i,divisor,target[i]):buckets.map(b=>b.visits[i]));
    buckets.forEach(({label,rows},i)=>{
      const number=level==='group'?groups.indexOf(label):null;
      const pair=values.map((col,y)=>available[y]?col[i]:weekly&&number?col[i]:null);
      box.append(branch(label,rows,level,number,pair));
    });
  }
  const areaOf=p=>p.district||'小區未註明';
  function districtsFor(box,rows,pair) {
    const areas=[...new Set(rows.map(areaOf))].sort((a,b)=>a.localeCompare(b,'zh-Hant',{numeric:true}));
    addBranches(box,rows,'district',areas,areaOf,pair);
  }
  function branch(label,rows,level,number,pair){
    const detail=detailRow(label,'roster-'+level+' flow-scope',level==='group'&&openGroups.has(number));
    if(level==='group')detail.dataset.group=number;
    values(detail.firstChild,...pair.map(n=>n===null?null:Math.round(n*10)/10));
    lazyOpen(detail,()=>{
      renderBands(detail,rows,false,number,pair);
      if(level==='group')districtsFor(detail,rows,pair);
    });
    return detail;
  }
  renderBands(panel,records,true);
  const hint=weekly?'週報另計包含未具名與重複登錄的人次。各分類分攤四捨五入尾差。':baptism?'週報另計為未具名受浸紀錄，身分列於未註明。':isCore?'點選分類查看具名者及兩年三項出席合計。':'各年度按具名者去重。點選分類可查看兩年次數。';
  panel.append(element('p',hint,'hint'));
  if (filter.area && !group) {
    const tree=element('div',undefined,'flow-tree');
    const heading=unitLabel.cloneNode(true);
    heading.firstChild.textContent='範圍';
    tree.append(heading);
    const target=weekly?overview.map(n=>Math.round(n*10)/10):[null,null];
    addBranches(tree,records,'group',groups.slice(1),p=>groups[p.group],target);
    panel.append(tree);
  }
  if (isCore) {
    const link=element('a','查看中幹資格名單');
    link.href='#core';
    panel.append(link);
  }
  return panel;
}
