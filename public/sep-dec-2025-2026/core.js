const labels = ['2026 新達標','兩期皆達標','2026 未達標'];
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
  li.append(node('strong',p.name),node('small',groups[p.group]+' · '+(p.district || '小區未註明')+' · '+roles[p.age]));
  for (const [i,counts] of p.counts.entries()) {
    const sum=total(counts), year=node('div',undefined,'core-year');
    const percent=(100*sum/possible).toLocaleString('zh-TW',{maximumFractionDigits:1});
    year.append(node('b',String(2025+i)),node('span','主日 '+counts[0]+'、禱告 '+counts[1]+'、小排 '+counts[2]),
      node('strong','出席 '+sum+' 次（'+percent+'%）'));
    li.append(year);
  }
  if (p.note) li.append(node('small',p.note));
  return li;
}
export function showCore(data,groups,roles,group) {
  const possible=data.weeks.length*3, threshold=coreThreshold(data.weeks.length);
  const cohorts=[[],[],[]];
  for (const p of data.people) {
    if (p.group!==group) continue;
    const category=coreCategory(...p.counts,threshold);
    if (category>=0) cohorts[category].push(p);
  }
  document.getElementById('core-title').textContent=groups[group]+' · 中幹資格名單';
  document.getElementById('core-rule').textContent='兩年各取 '+data.weeks.length+' 個同期週。每年主日、禱告與小排出席至少 '+threshold+' 次，即達 70% 門檻。';
  const lists=document.getElementById('core-lists');
  lists.replaceChildren(...cohorts.map((people,i)=>{
    const details=node('details'), summary=node('summary');
    summary.append(node('b',labels[i]),node('small',descriptions[i]));
    details.append(summary);
    details.addEventListener('toggle',()=>{
      if (!details.open || details.childElementCount>1) return;
      if (!people.length) {details.append(node('p','此範圍無符合者。'));return;}
      const list=node('ul',undefined,'core-people');
      for (const p of people) list.append(personCard(p,groups,roles,possible));
      details.append(list);
    });
    return details;
  }));
  const review=data.review.filter(p=>p.group===group);
  if (review.length) {
    const details=node('details');
    details.append(node('summary','未具名達標紀錄'),
      node('p','這些點名使用訪客等代稱，另列供查閱。','hint'));
    const list=node('ul',undefined,'core-people');
    for (const p of review) list.append(personCard(p,groups,roles,possible));
    details.append(list); lists.append(details);
  }
}
