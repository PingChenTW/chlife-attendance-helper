import { weeklyValue, pairWeeks, summarize, change } from './model.js';
import { createTrend } from './trend.js';
import { showCore } from './core.js';
import { profileItems, selectedItems, renderProfiles } from './profiles.js';

const byId = id => document.getElementById(id);
const groupInput = byId('scope'), ageInput = byId('age');
const fmt = (n, places = 1) => n === null ? '—' : n.toLocaleString('zh-TW', {
  minimumFractionDigits:places, maximumFractionDigits:places
});
const md = date => date.slice(5).replace('-', '/').replace(/^0/, '');
const unit = m => m === 'home' ? '人次' : '人';
const places = m => m === 'baptism' || m === 'core' ? 0 : 1;
const measure = m => ({
  sunday:'剔除四週後的週平均', baptism:'期間受浸合計', core:'同期達標中幹', home:'出訪＋受訪 · 週平均'
}[m] ?? '平均每週人數');
const signed = (n, p) => n === null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), p);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let source, allAges, ages, core, coreWeekly, profiles, chosen, activeMetric;
const sources = new Map(), panels = new Map(), cards = new Map();
function ageSource(age) {
  if (!sources.has(age)) {
    const weeks = allAges.weeks.map(w => ({...w, rows:w.rows.map((original,g) => {
      const row = [...(age<0 ? original : ages.weeks[w.date][g][age])];
      if (age===0) row[allAges.fields.indexOf('sunday')] += row[allAges.fields.indexOf('childrenSundaySeparate')];
      const active = coreWeekly[w.date]?.[g];
      row.push(active ? (age<0 ? active.reduce((n,v)=>n+v,0) : active[age]) : null);
      return row;
    })}));
    sources.set(age,{...allAges,fields:[...allAges.fields,'core'],weeks});
  }
  return sources.get(age);
}
function results(group, key) {
  return pairWeeks(source, group, key).map(weeks => summarize(weeks, key));
}
function deltaLabel(a, b, key) {
  const {delta, rate} = change(a,b);
  const cls = delta > 0 ? 'up' : delta < 0 ? 'down' : 'flat';
  const box = el('span', undefined, 'delta ' + cls);
  box.append(el('b', signed(delta, places(key)) + ' ' + unit(key)));
  box.append(el('span', rate === null ? (a === 0 ? '基期為零' : '—') : signed(rate, 1) + '%'));
  return box;
}
function bars(values, key, maximum, showYear = false) {
  const box = el('div', undefined, 'bars');
  values.forEach((v,i) => {
    const row = el('div', undefined, 'bar-row y' + i);
    const rail = el('div', undefined, 'rail'), fill = el('i');
    fill.style.width = (v === null || !maximum ? 0 : 100*v/maximum) + '%';
    rail.append(fill);
    if (showYear) row.append(el('small', String(2025+i)));
    row.append(rail, el('b',fmt(v,places(key))));
    row.setAttribute('aria-label', (2025+i) + ' 年 ' + fmt(v,places(key)) + ' ' + unit(key));
    box.append(row);
  });
  return box;
}
function periodValues(group,key,age) {
  if (key!=='core') return results(group,key).map(r=>r.value);
  const rows=profiles.core[group];
  return [0,1].map(y=>age<0 ? rows.reduce((n,r)=>n+r[y],0) : rows[age][y]);
}
function addItem(key,name) {
  const card=el('label',undefined,'card');
  const input=el('input');
  input.type='checkbox';input.value=key;input.setAttribute('aria-label',name);
  input.setAttribute('aria-controls','trend-panels group-panels age-panels change-panels');
  const title=el('span',undefined,'card-title');title.append(el('strong',name),input);
  const values=el('span',undefined,'card-values');
  card.append(title,el('small',measure(key)+'（'+unit(key)+'）','card-unit'),values);
  byId('cards').append(card);cards.set(key,{input,values});
  input.addEventListener('change',()=>{
    chosen=profileItems.map(([id])=>id).filter(id=>cards.get(id).input.checked);
    activeMetric=input.checked?key:chosen.includes(activeMetric)?activeMetric:chosen[0];
    if (!chosen.includes('core') && location.hash==='#core')
      history.replaceState(null,'',location.pathname+location.search+'#people-change');
    render();
  });
  const panel=byId('trend-template').content.firstElementChild.cloneNode(true);
  panel.dataset.metric=key;panel.hidden=true;
  panel.querySelector('.metric-title').textContent=name;
  byId('trend-panels').append(panel);
  const trend=createTrend(panel.querySelector('.trend-plot'),panel.querySelector('.trend-week'),panel.querySelector('.trend-values'));
  panels.set(key,{panel,trend});
}
function showMonths(panel,pair,key) {
  const maximum = Math.max(0,...pair.flatMap(y => y.months.map(m => m.value ?? 0)));
  panel.querySelector('.months').replaceChildren(...pair[0].months.map((_,i) => {
    const [a,b] = pair.map(y => y.months[i]);
    const box = el('article',undefined,'month m' + i);
    box.append(el('h3',(i+9)+' 月'),bars([a.value,b.value],key,maximum,true));
    const weeks = a.count === b.count ? '兩年各 ' + a.count + ' 週' :
      '2025 採 ' + a.count + ' 週 ／ 2026 採 ' + b.count + ' 週';
    box.append(el('small',weeks,'month-count'),deltaLabel(a.value,b.value,key));
    return box;
  }));
  panel.querySelector('.trim').hidden = key !== 'sunday';
  if (key === 'sunday') {
    panel.querySelector('.trim-years').replaceChildren(...pair.map((y,i) => {
      const block = el('div');
      block.append(el('h3',String(2025+i)+' 年'));
      for (const kind of ['最高','最低']) {
        const text = y.excluded.filter(w => w.kind === kind)
          .map(w => md(w.date) + '（' + fmt(w.value,0) + ' 人）').join('、');
        block.append(el('p',kind + '兩週　' + text));
      }
      return block;
    }));
  }
}
function makeTable(headings, rows) {
  const table = el('table'), head = table.createTHead().insertRow(), body = table.createTBody();
  for (const text of headings) { const th = el('th',text); th.scope='col'; head.append(th); }
  for (const cells of rows) {
    const row = body.insertRow();
    cells.forEach((content,i) => {
      const cell = el(i ? 'td' : 'th');
      if (!i) cell.scope = 'row';
      if (content instanceof Node) cell.append(content); else cell.textContent = content;
      row.append(cell);
    });
  }
  return table;
}
function showWeekly(group,key,name,pair,panel,updateTrend) {
  const newer = new Map(source.weeks.filter(w => w.date.startsWith('2026')).map(w => [w.week,w]));
  const older = source.weeks.filter(w => w.date.startsWith('2025') && (key!=='core' || coreWeekly[w.date]));
  const trendWeeks = older.map(w => {
    const samples = [w,newer.get(w.week)].map((item,i) => ({
      date:item?.date, value:weeklyValue(source,item,group,key),
      omitted:item && pair[i].excluded.find(x => x.date === item.date)?.kind
    }));
    return {week:w.week, samples};
  });
  updateTrend(trendWeeks, unit(key), source.groups[group] + ' ' + ageInput.selectedOptions[0].text + ' ' + name);
  const rows = older.map((w,index) => {
    const cells = [w.week+' 週'];
    [w,newer.get(w.week)].forEach((item,i) => {
      const box = el('div',undefined,'raw-cell');
      if (item) {
        const sample = trendWeeks[index].samples[i];
        box.append(el('small',md(item.date)),el('b',fmt(sample.value,0)));
        if (sample.omitted) box.append(el('small',sample.omitted+' · 剔除','omitted'));
        if (key === 'home') box.append(el('small','出 ' + fmt(weeklyValue(source,item,group,'homeOut'),0) + ' ／ 受 ' + fmt(weeklyValue(source,item,group,'homeIn'),0)));
        if (!newer.has(w.week)) box.append(el('small','未納入同期'));
      } else box.append(el('small','待結週'));
      cells.push(box);
    });
    return cells;
  });
  panel.querySelector('.weekly-table').replaceChildren(makeTable(['週次','2025（'+unit(key)+'）','2026（'+unit(key)+'）'],rows));
}
function groupPanel(key,name,group,age) {
  const rows=source.groups.map((label,g)=>{
    const [a,b]=periodValues(g,key,age);
    return [label,fmt(a,places(key)),fmt(b,places(key)),deltaLabel(a,b,key)];
  });
  const panel=el('article',undefined,'panel');panel.dataset.metric=key;
  const table=makeTable(['範圍','2025','2026','增減'],rows);
  table.tBodies[0].rows[group].classList.add('selected');
  const note=(age<0?'全部年齡層':ages.roles[age])+' · '+measure(key)+'（'+unit(key)+'）';
  panel.append(el('h3',name),el('p',note+(key==='sunday'?'。各組按自己的出席剔除四週。':''),'hint'),table);
  return panel;
}
function render() {
  const group=Number(groupInput.value),age=Number(ageInput.value);
  source=ageSource(age);
  const scope=source.groups[group], label=scope+(age<0?'':' · '+ages.roles[age]);
  byId('overview').textContent=scope+' · 九項總覽';
  byId('selection-status').textContent=chosen.length?'已勾選 '+chosen.length+' 項':'請在總覽勾選項目以顯示比較。';
  const tables=[];
  for (const [key,name] of profileItems) {
    const {input,values}=cards.get(key);
    const [a,b]=periodValues(group,key,age);
    input.checked=chosen.includes(key);
    values.replaceChildren(bars([a,b],key,Math.max(a??0,b??0),true),deltaLabel(a,b,key));
    const {panel,trend}=panels.get(key);
    panel.hidden=!input.checked;
    if (!input.checked) continue;
    const pair=results(group,key);
    const note= key==='core'?'每點為該年同期達標中幹中，該週出席主日、禱告或小排至少一次的人數。同人同週只計一人。':
      key==='sunday'?'每點為當週主日人數。兩年各有 '+pair[0].compared+' 個同期週，平均各剔除最高及最低兩週。':
      key==='baptism'?'每點為當週受浸人數，期間合計採全部同期週。':
      '每點為當週'+(key==='home'?'出訪與受訪合計人次':'出席人數')+'，週平均採全部 '+pair[0].compared+' 個同期週。';
    panel.querySelector('.trend-note').textContent=label+'｜'+note+(key==='sunday'&&age===0?' 兒童主日含原站另列的兒童福音朋友。':'');
    panel.querySelector('.marker-key').hidden=key!=='sunday';
    panel.querySelector('.month-note').textContent=key==='sunday'?'先剔除整段期間的四週，再依月份計算保留週平均。':
      key==='baptism'?'每月合計受浸人數。':key==='core'?'每月平均每週有出席的同期中幹人數。':'每月按配對週計算週平均。';
    showWeekly(group,key,name,pair,panel,trend);
    showMonths(panel,pair,key==='core'?'core-week-average':key);
    tables.push(groupPanel(key,name,group,age));
  }
  byId('group-panels').replaceChildren(...tables);
  renderProfiles(profiles,chosen,group,age,source.groups,ages.roles);
  byId('core').hidden=!chosen.includes('core');
  if (chosen.includes('core')) showCore(core,source.groups,ages.roles,group,age,label);
  for (const chapter of document.querySelectorAll('.chapter')) chapter.hidden=!chosen.length;
  byId('profiles').querySelector('nav').hidden=!chosen.length;
  const url=new URL(location.href);
  url.searchParams.set('group',String(group));url.searchParams.set('items',chosen.join(','));
  if (activeMetric) url.searchParams.set('metric',activeMetric); else url.searchParams.delete('metric');
  if (age>=0) url.searchParams.set('age',String(age)); else url.searchParams.delete('age');
  history.replaceState(null,'',url);
}
async function start() {
  [allAges,ages,core,profiles,coreWeekly] = await Promise.all(['weekly.json','ages.json','core.json','profiles.json','core-weekly.json'].map(async name => {
    const response=await fetch(name);
    if (!response.ok) throw new Error('report');
    return response.json();
  }));
  source=allAges;
  source.groups.forEach((label,i)=>groupInput.options[i]=new Option(label,String(i)));
  ageInput.replaceChildren(new Option('全部年齡層','-1'),...ages.roles.map((label,i)=>new Option(label,String(i))));
  const params=new URLSearchParams(location.search);
  ageInput.value=/^[0-6]$/.test(params.get('age'))?params.get('age'):'-1';
  groupInput.value=/^[0-8]$/.test(params.get('group'))?params.get('group'):'0';
  const fallback=profileItems.some(([key])=>key===params.get('metric'))?params.get('metric'):'sunday';
  chosen=selectedItems(params.get('items'),location.hash==='#core'?'core':fallback);
  if(location.hash==='#core' && !chosen.includes('core')) chosen.push('core');
  activeMetric=chosen.includes(fallback)?fallback:chosen[0];
  for(const [key,name] of profileItems) addItem(key,name);
  const [a,b] = pairWeeks(source,0,'sunday');
  byId('coverage').textContent = '同期各 ' + a.length + ' 週｜2025/' + md(a[0].date) + '–' + md(a.at(-1).date) +
    '、2026/' + md(b[0].date) + '–' + md(b.at(-1).date) + '。資料核對於 ' + source.asOf.replaceAll('-','/') + '。' +
    (source.weeks.filter(w => w.date.startsWith('2025')).length > b.length ? '2026/12/27 該週待結，未列入比較。' : '');
  groupInput.disabled = false; ageInput.disabled = false;
  for (const select of [groupInput,ageInput]) select.addEventListener('change',render);
  render();
  byId('status').hidden=true;byId('report').hidden=false;
  const target=byId(location.hash.slice(1));
  if (target) requestAnimationFrame(()=>target.scrollIntoView());
}
start().catch(() => { byId('status').textContent = '週報載入失敗，請重新整理頁面。'; });
