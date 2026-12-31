const total = counts => counts.reduce((sum,n) => sum+n,0);
export const coreThreshold = weeks => Math.ceil(weeks*3*70/100);

const categories = [
  {id:'both', index:1, label:'兩年都達標', years:[true,true], color:'flat'},
  {id:'new', index:0, label:'2026 新達標', years:[false,true], color:'up'},
  {id:'previous', index:2, label:'2025 達標、2026 未達標', years:[true,false], color:'down'}
];

function node(tag,text,cls) {
  const item=document.createElement(tag);
  if (text!==undefined) item.textContent=text;
  if (cls) item.className=cls;
  return item;
}

export function coreCategory(before,after,threshold) {
  if (total(before)>=threshold) return total(after)>=threshold?1:2;
  return total(after)>=threshold?0:-1;
}

function personCard(person,groups,roles,possible,threshold) {
  const card=node('li',undefined,'core-person');
  const location=[groups[person.group],person.district || '小區未註明',roles[person.age] || '身分未註明'];
  card.append(node('strong',person.name || '未具名紀錄'),node('small',location.join(' · ')));
  const comparison=node('div',undefined,'core-years');
  for (const [i,counts] of person.counts.entries()) {
    const sum=total(counts);
    const qualified=sum>=threshold;
    const period=node('div',undefined,'core-year');
    const percent=(100*sum/possible).toLocaleString('zh-TW',{maximumFractionDigits:1});
    const year=node('div',undefined,'core-year-title');
    year.append(node('b',String(2025+i)),node('span',qualified?'達標':'未達標',qualified?'up':'flat'));
    period.append(year,node('strong',sum+' / '+possible+' 次（'+percent+'%）'),
      node('span','主日 '+counts[0]+'、禱告 '+counts[1]+'、小排 '+counts[2]));
    comparison.append(period);
  }
  card.append(comparison);
  if (person.note) card.append(node('small',person.note));
  return card;
}

const format = number => number.toLocaleString('zh-TW');

export function createCorePanel(data,groups,roles,filter) {
  const possible=data.weeks.length*3;
  const threshold=coreThreshold(data.weeks.length);
  const matches=[[],[],[]];
  for (const person of [...data.people,...data.review]) {
    if (!filter.filterPerson(person)) continue;
    const index=coreCategory(...person.counts,threshold);
    if (index>=0) matches[index].push(person);
  }
  const totals=[0,1].map(year=>categories.reduce((sum,{index,years})=>sum+(years[year]?matches[index].length:0),0));
  const delta=totals[1]-totals[0];
  const panel=node('article',undefined,'panel profile core-summary');
  panel.id='core';
  panel.dataset.metric='core';
  panel.setAttribute('aria-labelledby','core-title');
  const heading=node('div',undefined,'section-heading');
  const title=node('h3','中幹達標');
  title.id='core-title';
  heading.append(title,node('span',filter.label+' · '+(data.periodLabel ?? '9–12 月同期'),'profile-scope'));
  const years=node('p',undefined,'core-totals');
  years.append(node('strong','2025 年 '+format(totals[0])+' 人'),
    node('span','→'),node('strong','2026 年 '+format(totals[1])+' 人'),
    node('b',delta===0?'淨增減 0 人':(delta>0?'淨增 ':'淨減 ')+format(Math.abs(delta))+' 人',delta>0?'up':delta<0?'down':'flat'));
  panel.append(heading,years,node('p','同期 '+data.weeks.length+' 週，主日、禱告、小排三項合計至少 '+threshold+' 次達標（70%）。點分類可查看圈名與兩年次數。','hint'));

  const table=node('table',undefined,'core-transition');
  table.setAttribute('aria-label','中幹資格變化與各年達標人數');
  const head=table.createTHead().insertRow();
  for (const label of ['資格變化','人數','計入 2025','計入 2026']) {
    const cell=node('th',label);
    cell.scope='col';
    head.append(cell);
  }
  const body=table.createTBody();
  for (const {id,index,label,years,color} of categories) {
    const people=matches[index];
    const row=body.insertRow();
    row.dataset.category=id;
    const name=node('th');
    name.scope='row';
    row.append(name,node('td',format(people.length)),...years.map(year=>node('td',year?format(people.length):'—')));
    if (!people.length) {
      name.textContent=label;
      continue;
    }
    const button=node('button',label,'core-toggle '+color);
    button.type='button';
    button.setAttribute('aria-expanded','false');
    const detail=body.insertRow();
    detail.className='core-roster-row';
    detail.id='core-roster-'+id;
    detail.hidden=true;
    button.setAttribute('aria-controls',detail.id);
    const cell=detail.insertCell();
    cell.colSpan=4;
    name.append(button);
    button.addEventListener('click',()=>{
      const open=detail.hidden;
      if (open && !cell.firstChild) {
        const list=node('ul',undefined,'core-people');
        list.setAttribute('aria-label',label+'圈名名單');
        list.append(...people.map(person=>personCard(person,groups,roles,possible,threshold)));
        cell.append(list);
      }
      detail.hidden=!open;
      button.setAttribute('aria-expanded',String(open));
    });
  }
  const foot=table.createTFoot().insertRow();
  const label=node('th','各年達標合計');
  label.scope='row';
  foot.append(label,node('td',''),...totals.map(n=>node('td',format(n))));
  panel.append(table);
  return panel;
}
