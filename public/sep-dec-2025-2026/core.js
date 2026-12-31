import { renderRosterTree, summarizeRoster } from './roster-tree.js';

const bands=[
  {id:'added',label:'2026 新達標',color:'up'},
  {id:'steady',label:'兩期皆達標',color:'flat'},
  {id:'lost',label:'2026 未達標',color:'down'}
];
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
export function showCore(data,groups,roles,catalog,openGroups,filter) {
  const possible=data.weeks.length*3, threshold=coreThreshold(data.weeks.length);
  const categories=[...bands],people=[...data.people];
  if (data.review.length) {
    categories.push({id:'review',label:'未具名達標',color:'flat'});
    people.push(...data.review);
  }
  const review=new Set(data.review);
  const tree=summarizeRoster(people,catalog,categories,p=>
    review.has(p)?'review':bands[coreCategory(...p.counts,threshold)]?.id);
  document.getElementById('core-rule').textContent=filter.label+' · '+'中幹門檻 70%（主日、禱告、小排同期至少 '+threshold+' 次）';
  const content=renderRosterTree(tree,categories,groups,openGroups,members=>{
    const list=node('ul',undefined,'core-people');
    list.append(...members.map(p=>personCard(p,groups,roles,possible)));
    return list;
  });
  content.querySelector('.roster-church>summary strong').textContent=filter.label;
  for (const detail of content.querySelectorAll('.roster-group')) {
    if(filter.group && Number(detail.dataset.group)!==filter.group)detail.remove();
    else if (filter.group) detail.open=true;
    if(filter.district) {
      for(const area of detail.querySelectorAll('.roster-district'))
        if(area.firstChild.firstChild.textContent!==filter.district)area.remove();
    }
  }
  document.getElementById('core-lists').replaceChildren(content);
}
