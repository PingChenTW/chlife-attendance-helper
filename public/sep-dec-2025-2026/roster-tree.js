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

export function summarizeRoster(people,catalog,bands,classify,roleNames=[]) {
  const emptyCounts=()=>Object.fromEntries(bands.map(b=>[b.id,0]));
  const bucket=name=>({name,counts:emptyCounts(),members:new Map()});
  const roles=roleNames.map(bucket);
  const unknown=roles[roleNames.indexOf('未註明')];
  const counts=emptyCounts();
  const groups=catalog.map(names=>({
    counts:emptyCounts(),
    districts:new Map(names.map(name=>[name,bucket(name)]))
  }));
  function addMember(bucket,id,person) {
    bucket.counts[id]++;
    if (!bucket.members.has(id)) bucket.members.set(id,[]);
    bucket.members.get(id).push(person);
  }
  for (const p of people) {
    const id=classify(p);
    if (id==null) continue;
    const group=groups[p.group],district=group.districts.get(p.district || unassigned);
    counts[id]++;
    group.counts[id]++;
    addMember(district,id,p);
    if (roles.length) addMember(roles[p.age] ?? unknown,id,p);
  }
  return {counts,groups,roles};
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

function onFirstOpen(detail,render) {
  function toggle() {
    if (!detail.open) return;
    detail.removeEventListener('toggle',toggle);
    render();
  }
  detail.addEventListener('toggle',toggle);
}

function memberBranch(level,bucket,bands,makeList) {
  const detail=branch(level,bucket.name,bucket.counts,bands);
  onFirstOpen(detail,()=>{
    const body=el('div','roster-names');
    for (const {id,label,color} of bands) {
      const members=bucket.members.get(id);
      if (!members) continue;
      const section=el('details');
      section.dataset.band=id;
      const summary=el('summary','roster-category');
      const action=el('span','roster-action');
      action.setAttribute('aria-hidden','true');
      summary.append(el('strong','roster-label '+color,label+'（'+members.length+' 人）'),action);
      section.append(summary);
      const addList=()=>section.append(makeList(members,id,level));
      if (level==='role') onFirstOpen(section,addList);
      else addList();
      body.append(section);
    }
    if (!body.childElementCount) body.append(el('p','hint','此分類沒有符合者。'));
    detail.append(body);
  });
  return detail;
}

export function renderRosterTree(tree,bands,groupNames,openGroups,makeList) {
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
    for (const district of group.districts.values()) groupDetail.append(memberBranch('district',district,bands,makeList));
    if (!group.districts.size) groupDetail.append(el('p','hint','本組無小區紀錄。'));
    church.append(groupDetail);
  }
  for (const role of tree.roles) church.append(memberBranch('role',role,bands,makeList));
  box.append(header,church);
  return box;
}
