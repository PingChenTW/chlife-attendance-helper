import { metrics } from './model.js';

export const profileItems = [...metrics, ['core','中幹']];
const changeBands = [
  [4,'增加逾 10 次','up'], [6,'穩定（−5 至 +5 次）','flat'], [8,'減少逾 10 次','down'],
  [5,'增加 6–10 次','up'], [7,'減少 6–10 次','down']
];
const format = n => n.toLocaleString('zh-TW');
const share = (n,denominator) => denominator ? (100*n/denominator).toFixed(1)+'%' : '—';
const sum = (rows,col) => rows.reduce((acc,row)=>acc+row[col],0);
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
function ageChart(rows,roles,age) {
  const chart=element('div',undefined,'age-chart');
  const yearTotals=[sum(rows,0),sum(rows,1)];
  const max=Math.max(1,...rows.flatMap(row=>row.slice(0,2)));
  for (const [i,row] of rows.entries()) {
    const band=element('div',undefined,'age-band'+(i===age?' active-age':''));
    band.append(element('h5',roles[i]));
    for (const year of [0,1]) {
      const line=element('div',undefined,'age-line y'+year);
      const rail=element('span',undefined,'rail'),bar=element('i');
      bar.style.width=(row[year]/max*100)+'%';rail.append(bar);
      line.append(element('small',String(2025+year)),rail,
        element('span',format(row[year])+' 人（'+share(row[year],yearTotals[year])+'）'),
        element('small',format(row[2+year])+' 次','frequency'));
      band.append(line);
    }
    chart.append(band);
  }
  return chart;
}
function changeDetails(rows,roles,age) {
  const box=element('div',undefined,'change-bands');
  const shown=age<0?rows:[rows[age]];
  const total=changeBands.reduce((acc,[col])=>acc+sum(shown,col),0);
  for (const [col,label,color] of changeBands) {
    const count=sum(shown,col);
    const detail=element('details'),summary=element('summary');
    summary.append(element('span',label,color),element('b',format(count)+' 人（'+share(count,total)+'）'));
    const list=element('ul');
    for (const [i,row] of rows.entries()) {
      if (age>=0 && age!==i) continue;
      list.append(element('li',roles[i]+'　'+format(row[col])+' 人（'+share(row[col],count)+'）'));
    }
    detail.append(summary,list);box.append(detail);
  }
  return {box,total};
}
function profilePanel(id,name,scope) {
  const panel=element('article',undefined,'panel profile');
  panel.dataset.metric=id;
  const heading=element('div',undefined,'section-heading');
  heading.append(element('h3',name),element('span',scope+' · 9–12 月同期','profile-scope'));
  panel.append(heading);
  return panel;
}

export function renderProfiles(data, chosen, group, age, groups, roles) {
  const ages=[], changes=[];
  for (const [id,name] of profileItems) {
    if (!chosen.includes(id)) continue;
    const rows=data[id][group], scope=groups[group];
    const agePanel=profilePanel(id,name,scope);
    const counts=element('p',undefined,'profile-totals');
    for (const y of [0,1]) counts.append(element('b',(2025+y)+' 同期　'+format(sum(rows,y))+' 人'));
    agePanel.append(counts,element('p','長條比較人數，括號為該年同期占比。次數為該年齡層同期合計。','hint'),ageChart(rows,roles,age));
    ages.push(agePanel);

    const changePanel=profilePanel(id,name,scope);
    const {box,total}=changeDetails(rows,roles,age);
    changePanel.append(element('p',(age<0?'全部年齡層':roles[age])+'共 '+format(total)+' 人。'+
      (id==='core'?'納入任一期達 70% 者，比較兩期主日、禱告、小排合計次數。':
       id==='baptism'?'以兩期受浸登錄次數相減。差 1 次也列入 ±5 次。':
       '納入任一期有出席者，以 2026 次數減 2025 次數。')+' 展開分類可看各年齡層。','hint'),box);
    if (id==='core') {
      const link=element('a','查看中幹新增、持續達標及退出名單');link.href='#core';changePanel.append(link);
    }
    changes.push(changePanel);
  }
  document.getElementById('age-panels').replaceChildren(...ages);
  document.getElementById('change-panels').replaceChildren(...changes);
}
