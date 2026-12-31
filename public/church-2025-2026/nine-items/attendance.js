import {changeBandFor} from '../../sep-dec-2025-2026/profiles.js';

const labels=[
  ['new','新增或恢復','up'], ['more','出席增加','up'],
  ['same','出席次數相近','flat'], ['less','出席減少','down'], ['gone','今年無出席','down']
];
const format=(n,digits=0)=>n===null?'—':n.toLocaleString('zh-TW',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const total=(people,year)=>people.reduce((sum,p)=>sum+p.counts[year],0);

function el(tag,text,cls) {
  const node=document.createElement(tag);
  if (text!==undefined) node.textContent=text;
  if (cls) node.className=cls;
  return node;
}

function detail(label,cls,body) {
  const block=el('details',undefined,cls);
  block.append(el('summary',label));
  block.addEventListener('toggle',function load() {
    if (!block.open) return;
    block.removeEventListener('toggle',load);
    block.append(body());
  });
  return block;
}

function roster(people,data,reading,baptism) {
  const list=el('ul',undefined,'change-roster');
  const ordered=[...people].sort((a,b)=>
    Math.abs(b.counts[1]-b.counts[0])-Math.abs(a.counts[1]-a.counts[0])||
    b.counts[1]-a.counts[1]||a.name.localeCompare(b.name,'zh-Hant'));
  for (const p of ordered) {
    const row=el('li');
    row.append(el('strong',p.name),el('small',[data.groups[p.group],p.district||'小區未註明',data.roles[p.age]].join(' · ')));
    const [a,b]=p.counts;
    if (baptism) row.append(el('span',b?'2026 年受浸':'2025 年受浸'));
    else if (reading) row.append(el('span','2026　'+b+' 次'));
    else {
      const years=el('div',undefined,'person-years');
      years.append(el('span','2025　'+a+' 次'),el('span','→'),el('span','2026　'+b+' 次'));
      const delta=b-a;
      row.append(years,el('div',delta===0?'次數相同':(delta>0?'多 ':'少 ')+Math.abs(delta)+' 次',delta>0?'up':delta<0?'down':'flat'));
    }
    list.append(row);
  }
  return list;
}

export function attendanceDetails(data,key,name,filter,official,matchedWeeks) {
  const panel=el('article',undefined,'panel profile');
  panel.dataset.metric=key;
  const baptism=key==='baptism', reading=key==='lifeStudy';
  const short=key==='morning'||key==='gospel';
  const divisor=baptism?1:short?17:52;
  const digits=baptism?0:1;
  const unit=baptism?'人數':key==='home'?'週平均人次':'週平均人數';
  const staff=reading?data.rosters[key].filter(p=>p.counts[1]>0):data.rosters[key];
  const people=staff.filter(filter.filterPerson);
  const title=el('div',undefined,'section-heading');
  title.append(el('h3',name),el('span',filter.label+' · '+(short?'9–12 月具名資料':'全年'),'profile-scope'));
  panel.append(title);
  const note=baptism?'依受浸年度列出圈名。':reading?'2025 年只有彙總，以下列可核對的 2026 名單。':
    '兩年都有出席時，增減至少 3 次分別列為增加、減少。差 0–2 次列為次數相近。';
  panel.append(el('p',note+(short?' 1–8 月具名紀錄不足，以下比較兩年各 17 週。':''),'hint'));
  const descriptors=baptism?[['prev','2025 受浸','flat'],['current','2026 受浸','up']]:
    reading?[['current','2026 有出席','up']]:labels;
  const category=p=>baptism?(p.counts[1]?'current':'prev'):reading?'current':changeBandFor(...p.counts);
  const matches=descriptors.map(([id,label,color])=>({id,label,color,members:people.filter(p=>category(p)===id)}));
  const heading=el('div',undefined,'flow-line flow-head');
  for (const label of [unit,'2025','2026','增減']) heading.append(el('span',label));
  panel.append(heading);

  function addNumbers(line,a,b) {
    const diff=a===null||b===null?null:Math.round((b-a)*10**digits)/10**digits;
    line.append(el('span',format(a,digits)),el('span',format(b,digits)),
      el('b',diff>0?'+'+format(diff,digits):format(diff,digits),diff>0?'up':diff<0?'down':'flat'));
  }
  const numbers=(subset)=>[reading?null:total(subset,0)/divisor,total(subset,1)/divisor];
  function comparison(label,values,className='') {
    const row=el('div',undefined,'flow-line '+className);
    row.append(el('strong',label));
    addNumbers(row,...values);
    return row;
  }
  function frequency(members,id) {
    const box=el('div',undefined,'frequency-breakdown');
    const ranges=short?[[1,3],[4,7],[8,10],[11,14],[15,17]]:[[1,3],[4,11],[12,25],[26,39],[40,key==='home'?Infinity:52]];
    const count=p=>id==='new'?p.counts[1]:id==='gone'?p.counts[0]:Math.min(...p.counts);
    const rule=id==='new'?'按 2026 年出席次數分層。':id==='gone'?'按 2025 年出席次數分層。':'按兩年中出席較少一年的次數分層。';
    box.append(el('p',rule,'frequency-help'));
    for (const [first,last] of ranges) {
      const people=members.filter(p=>count(p)>=first&&count(p)<=last);
      const label=(Number.isFinite(last)?first+'–'+last+' 次':first+' 次以上')+'（'+format(people.length)+' 人）';
      if (!people.length) {
        box.append(comparison(label,[0,0],'frequency-empty'));
        continue;
      }
      const tier=detail(label,'frequency-band',()=>{
        const body=el('div');
        body.append(el('p','2025 合計 '+format(total(people,0))+' 次，2026 合計 '+format(total(people,1))+' 次','hint'),
          roster(people,data,false,false));
        return body;
      });
      tier.firstChild.className='flow-line';
      addNumbers(tier.firstChild,...numbers(people));
      box.append(tier);
    }
    return box;
  }
  for (const {id,label,color,members} of matches) {
    if (!members.length) {
      panel.append(comparison(label,numbers(members),'empty '+color));
      continue;
    }
    const block=detail(label,'flow-band',()=>baptism||reading?roster(members,data,reading,baptism):frequency(members,id));
    block.firstChild.replaceChildren(el('strong',label,'roster-label '+color));
    block.firstChild.className='flow-line';
    addNumbers(block.firstChild,...numbers(members));
    panel.append(block);
  }
  const named=numbers(people);
  panel.append(comparison('具名小計',named,'flow-total'));
  if(!filter.district&&!filter.role) {
    const rounded=n=>Math.round(n*10**digits)/10**digits;
    const comparable=matchedWeeks===divisor||baptism;
    const differences=named.map((n,i)=>!comparable||n===null||official[i]===null?null:rounded(official[i])-rounded(n));
    if (differences.some(n=>n!==null&&Math.abs(n)>1e-8)) panel.append(comparison('與週報差額',differences));
    panel.append(comparison('總覽採計',official,'flow-total'));
    if (!baptism) panel.append(el('p',comparable?
      '週報與具名資料的差額包含報列範圍、歸屬地，以及未具名或重複登錄。分項數字各自四捨五入。':
      '總覽週平均使用 '+matchedWeeks+' 個配對週。具名小計採 '+divisor+' 週。','hint'));
  }
  return panel;
}
