const labels = ['2026 新增','穩定','2026 消失'];
const descriptions = ['2025 未達標、2026 達標','兩年皆達標','2025 達標、2026 未達標'];
const total = counts => counts.reduce((sum,n) => sum+n,0);
export const coreThreshold = weeks => Math.ceil(weeks*3*70/100);
const node = (tag,text,cls) => {
  const item=document.createElement(tag);
  if (text !== undefined) item.textContent=text;
  if (cls) item.className=cls;
  return item;
};
export function coreCategory(before,after,threshold) {
  if (total(before)>=threshold) return total(after)>=threshold?1:2;
  return total(after)>=threshold?0:-1;
}
function personCard(p,groups,roles,possible) {
  const li=node('li',undefined,'core-person');
  li.append(node('strong',p.name),node('small',groups[p.group]+' · '+roles[p.age]));
  for (const [i,counts] of p.counts.entries()) {
    const sum=total(counts), year=node('div',undefined,'core-year');
    const percent=(100*sum/possible).toLocaleString('zh-TW',{maximumFractionDigits:1});
    year.append(node('b',String(2025+i)),node('span','主日 '+counts[0]+'、禱告 '+counts[1]+'、小排 '+counts[2]),
      node('strong','合計 '+sum+' 次（'+percent+'%）'));
    li.append(year);
  }
  if (p.note) li.append(node('small',p.note));
  return li;
}
let previousFilter;
export function showCore(data,groups,roles,group,age,scope) {
  const filter=group+'/'+age;
  if (previousFilter===filter) return;
  previousFilter=filter;
  const possible=data.weeks.length*3, threshold=coreThreshold(data.weeks.length);
  const cohorts=[[],[],[]];
  for (const p of data.people) {
    if ((group && p.group!==group) || (age>=0 && p.age!==age)) continue;
    const category=coreCategory(...p.counts,threshold);
    if (category>=0) cohorts[category].push(p);
  }
  const [added,stable,lost]=cohorts.map(c=>c.length);
  document.getElementById('core-title').textContent=scope+' · 中幹總覽';
  document.getElementById('core-rule').textContent='兩年各取 9–12 月同期 '+data.weeks.length+' 週 × 3 項聚會，共 '+possible+' 次。中幹門檻為 70%，主日、禱告、小排合計至少 '+threshold+' 次。這裡的「穩定」指兩年同期皆達標。';
  const counts=document.getElementById('core-counts');
  counts.replaceChildren(...[[2025,stable+lost],[2026,stable+added]].map(([year,n])=>{
    const box=node('div');box.append(node('small',year+' 年中幹'),node('strong',n+' 人'));return box;
  }));
  const delta=added-lost, change=node('div',undefined,delta<0?'down':delta>0?'up':'flat');
  change.append(node('small','兩年增減'),node('strong',(delta>0?'+':'')+delta+' 人'));
  counts.append(change);
  const lists=document.getElementById('core-lists');
  lists.replaceChildren(...cohorts.map((people,i)=>{
    const details=node('details'), summary=node('summary');
    summary.append(node('b',labels[i]+'　'+people.length+' 人'),node('small',descriptions[i]));
    details.append(summary);
    details.addEventListener('toggle',()=>{
      if (!details.open || details.childElementCount>1) return;
      if (!people.length) {details.append(node('p','此範圍無符合者。'));return;}
      if (i===2) {
        const zero=people.filter(p=>total(p.counts[1])===0).length;
        details.append(node('p','2026 仍有出席 '+(people.length-zero)+' 人，三項皆零 '+zero+' 人。','hint'));
      }
      const list=node('ul',undefined,'core-people');
      for (const p of people) list.append(personCard(p,groups,roles,possible));
      details.append(list);
    });
    return details;
  }));
  const review=data.review.filter(p=>(!group || p.group===group) && (age<0 || p.age===age));
  if (review.length) {
    const details=node('details');
    details.append(node('summary','未具名達標紀錄　'+review.length+' 筆（另列）'),
      node('p','這些點名使用訪客等代稱，另列供查閱。','hint'));
    const list=node('ul',undefined,'core-people');
    for (const p of review) list.append(personCard(p,groups,roles,possible));
    details.append(list); lists.append(details);
  }
  const breakdown=document.getElementById('core-breakdown-tables');
  const matched=cohorts.flat();
  const tableFor=(title,options,field)=>{
    const table=node('table'), caption=table.createCaption();
    caption.textContent=title;
    const head=table.createTHead().insertRow();
    for(const col of [title,'2025','2026','新增','穩定','消失']) {
      const th=node('th',col); th.scope='col'; head.append(th);
    }
    const body=table.createTBody();
    for(const [value,caption] of options) {
      const counts=[0,0,0];
      for(const p of matched.filter(p=>p[field]===value))counts[coreCategory(...p.counts,threshold)]++;
      const row=body.insertRow(), cell=node('th',caption);cell.scope='row';row.append(cell);
      for(const n of [counts[1]+counts[2],counts[0]+counts[1],...counts])row.insertCell().textContent=n;
    }
    return table;
  };
  const tables=[];
  if (!group) tables.push(tableFor('大組',groups.map((s,i)=>[i,s]).slice(1),'group'));
  if (age<0) tables.push(tableFor('年齡層',roles.map((s,i)=>[i,s]),'age'));
  breakdown.replaceChildren(...tables);
  document.getElementById('core-breakdown').hidden=!tables.length;
}
