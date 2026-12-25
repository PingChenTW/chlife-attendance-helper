const unassigned='小區未註明';
const collator=new Intl.Collator('zh-Hant',{numeric:true});

export function districtCatalog(groups,rosters) {
  const catalog=groups.map(()=>new Set());
  for (const people of rosters) {
    for (const p of people) catalog[p.group].add(p.district || unassigned);
  }
  return catalog.map(names=>[...names].sort((a,b)=>
    Number(a===unassigned)-Number(b===unassigned) || collator.compare(a,b)));
}

export function summarizeRoster(people,catalog,bands,classify) {
  const emptyCounts=()=>Object.fromEntries(bands.map(b=>[b.id,0]));
  const counts=emptyCounts();
  const groups=catalog.map(names=>({
    counts:emptyCounts(),
    districts:new Map(names.map(name=>[name,{counts:emptyCounts(),members:new Map()}]))
  }));
  for (const p of people) {
    const id=classify(p);
    if (id==null) continue;
    const group=groups[p.group],district=group.districts.get(p.district || unassigned);
    counts[id]++;
    group.counts[id]++;
    district.counts[id]++;
    if (!district.members.has(id)) district.members.set(id,[]);
    district.members.get(id).push(p);
  }
  return {counts,groups};
}

function el(tag,cls,text) {
  const n=document.createElement(tag);
  if (cls) n.className=cls;
  if (text!==undefined) n.textContent=text;
  return n;
}

function branch(level,name,counts,bands) {
  const details=el('details','roster-'+level);
  const summary=el('summary','roster-row');
  summary.append(el('strong','roster-label',name));
  for (const {id,label,color} of bands) {
    const amount=el('span','roster-number '+color);
    amount.dataset.band=id;
    amount.append(el('span','roster-sr',label+' '),document.createTextNode(counts[id].toLocaleString('zh-TW')),el('small','roster-unit','人'));
    summary.append(amount);
  }
  details.append(summary);
  return details;
}

export function renderRosterTree(tree,bands,groupNames,openGroups,makeList,{collapsibleCategories=false}={}) {
  const box=el('div','roster-tree');
  box.style.setProperty('--bands',String(bands.length));
  const header=el('div','roster-row roster-columns');
  header.setAttribute('aria-hidden','true');
  header.append(el('span',null,'人數'));
  for (const {label,shortLabel,color} of bands) header.append(el('span',color,shortLabel || label));
  const church=branch('church','全召會',tree.counts,bands);
  church.open=true;
  for (let g=1;g<groupNames.length;g++) {
    const group=tree.groups[g],groupDetail=branch('group',groupNames[g],group.counts,bands);
    groupDetail.dataset.group=String(g);
    groupDetail.open=openGroups.has(g);
    for (const [name,district] of group.districts) {
      const detail=branch('district',name,district.counts,bands);
      detail.addEventListener('toggle',()=>{
        if (!detail.open || detail.childElementCount>1) return;
        const body=el('div','roster-names');
        for (const {id,label,color} of bands) {
          const members=district.members.get(id);
          if (!members) continue;
          const section=el(collapsibleCategories?'details':'section');
          section.dataset.band=id;
          const title=label+'（'+members.length+' 人）';
          if (collapsibleCategories) {
            const summary=el('summary','roster-category');
            const action=el('span','roster-action');
            action.setAttribute('aria-hidden','true');
            summary.append(el('strong','roster-label '+color,title),action);
            section.append(summary);
          } else section.append(el('h4',color,title));
          section.append(makeList(members,id));
          body.append(section);
        }
        if (!body.childElementCount) body.append(el('p','hint','本小區沒有符合者。'));
        detail.append(body);
      });
      groupDetail.append(detail);
    }
    if (!group.districts.size) groupDetail.append(el('p','hint','本組無小區紀錄。'));
    church.append(groupDetail);
  }
  box.append(header,church);
  return box;
}
