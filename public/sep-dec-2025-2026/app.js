import { metrics, weeklyValue, pairWeeks, summarize, change } from './model.js';
import { createTrend } from './trend.js';
import { showCore } from './core.js';
import { profileItems, selectedItems, renderProfiles } from './profiles.js';

const byId = id => document.getElementById(id);
const groupInput = byId('scope'), metricInput = byId('metric'), ageInput = byId('age');
const fmt = (n, places = 1) => n === null ? '—' : n.toLocaleString('zh-TW', {
  minimumFractionDigits:places, maximumFractionDigits:places
});
const md = date => date.slice(5).replace('-', '/').replace(/^0/, '');
const unit = m => m === 'home' ? '人次' : '人';
const places = m => m === 'baptism' ? 0 : 1;
const measure = m => ({
  sunday:'剔除四週後的週平均', baptism:'期間受浸合計', home:'出訪＋受訪 · 週平均'
}[m] ?? '平均每週人數');
const signed = (n, p) => n === null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), p);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
const metricName = key => metrics.find(([id]) => id === key)[1];
let source, allAges, ages, core, profiles, chosen;
const sources = new Map();
function ageSource(age) {
  if (age < 0) return allAges;
  if (!sources.has(age)) {
    const weeks = allAges.weeks.map(w => ({...w, rows:ages.weeks[w.date].map(group => {
      const row = [...group[age]];
      if (age === 0) row[allAges.fields.indexOf('sunday')] += row[allAges.fields.indexOf('childrenSundaySeparate')];
      return row;
    })}));
    sources.set(age,{...allAges,weeks});
  }
  return sources.get(age);
}
const updateTrend = createTrend(byId('trend-plot'), byId('trend-week'), byId('trend-values'));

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
function showCards(group) {
  const cards = metrics.map(([key,name]) => {
    const [a,b] = results(group,key).map(v => v.value);
    const button = el('button', undefined, 'card');
    button.type = 'button';
    button.setAttribute('aria-controls','detail');
    button.setAttribute('aria-pressed', String(key === metricInput.value));
    const title = el('span',name,'card-title');
    title.append(el('span','↗','arrow'));
    button.append(title, el('small',measure(key) + '（' + unit(key) + '）','card-unit'),
      bars([a,b],key,Math.max(a ?? 0,b ?? 0),true), deltaLabel(a,b,key));
    button.addEventListener('click', () => {
      metricInput.value = key;
      if (!chosen.includes(key)) chosen.push(key);
      render();
      byId('detail-title').focus({preventScroll:true});
      byId('detail').scrollIntoView({block:'start'});
    });
    return button;
  });
  byId('cards').replaceChildren(...cards);
}
function showMonths(pair, key) {
  const maximum = Math.max(0,...pair.flatMap(y => y.months.map(m => m.value ?? 0)));
  byId('months').replaceChildren(...pair[0].months.map((_,i) => {
    const [a,b] = pair.map(y => y.months[i]);
    const box = el('article',undefined,'month m' + i);
    box.append(el('h3',(i+9)+' 月'),bars([a.value,b.value],key,maximum,true));
    const weeks = a.count === b.count ? '兩年各 ' + a.count + ' 週' :
      '2025 採 ' + a.count + ' 週 ／ 2026 採 ' + b.count + ' 週';
    box.append(el('small',weeks,'month-count'),deltaLabel(a.value,b.value,key));
    return box;
  }));
  byId('trim').hidden = key !== 'sunday';
  if (key === 'sunday') {
    byId('trim-weeks').replaceChildren(...pair.map((y,i) => {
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
function showWeekly(group,key,pair) {
  const newer = new Map(source.weeks.filter(w => w.date.startsWith('2026')).map(w => [w.week,w]));
  const older = source.weeks.filter(w => w.date.startsWith('2025'));
  const trendWeeks = older.map(w => {
    const samples = [w,newer.get(w.week)].map((item,i) => ({
      date:item?.date, value:weeklyValue(source,item,group,key),
      omitted:item && pair[i].excluded.find(x => x.date === item.date)?.kind
    }));
    return {week:w.week, samples};
  });
  updateTrend(trendWeeks, unit(key), source.groups[group] + ' ' + ageInput.selectedOptions[0].text + ' ' + metricName(key));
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
  byId('weekly').replaceChildren(makeTable(['週次','2025（'+unit(key)+'）','2026（'+unit(key)+'）'],rows));
}
function showGroups(key,group) {
  const rows = source.groups.map((label,g) => {
    const [a,b] = results(g,key).map(v => v.value);
    return [label,fmt(a,places(key)),fmt(b,places(key)),deltaLabel(a,b,key)];
  });
  const table = makeTable(['範圍','2025','2026','增減'],rows);
  table.tBodies[0].rows[group].classList.add('selected');
  byId('groups').replaceChildren(table);
}
function render() {
  const group = Number(groupInput.value), key = metricInput.value, age = Number(ageInput.value);
  source = ageSource(age);
  const pair = results(group,key), label = source.groups[group] + (age < 0 ? '' : ' · ' + ages.roles[age]);
  renderProfiles(profiles,chosen,group,age,source.groups,ages.roles);
  for (const input of byId('item-options').querySelectorAll('input')) input.checked=chosen.includes(input.value);
  byId('core').hidden=!chosen.includes('core');
  showCore(core,source.groups,ages.roles,group,age,label);
  byId('overview').textContent = label + ' · 八項週報';
  byId('detail-title').textContent = metricName(key) + ' · 逐週折線圖';
  byId('trend-note').textContent = label + '｜' + (key === 'baptism' ? '每點為當週受浸人數，期間合計採全部同期週。' :
    key === 'sunday' ? '每點為當週主日人數。兩年各有 ' + pair[0].compared + ' 個同期週，各剔除最高、最低各兩週後，以 ' + pair[0].count + ' 週計算平均。' :
    '每點為當週' + (key === 'home' ? '出訪＋受訪人次' : '人數') + '，週平均採全部 ' + pair[0].compared + ' 個同期週。');
  if (key === 'sunday' && age === 0) byId('trend-note').append(' 兒童人數包含原站另列的兒童福音朋友。');
  byId('marker-key').hidden = key !== 'sunday';
  byId('month-title').textContent = metricName(key) + ' · 月份比較';
  byId('detail-note').textContent = label + '｜' + measure(key) + '（' + unit(key) + '）。' +
    (key === 'sunday' ? '先按整段期間剔除四週，再以各月保留週計算平均。' :
     key === 'baptism' ? '各月加總當週受浸人數。' : '每月以納入的週數計算平均。');
  byId('groups-title').textContent = metricName(key) + ' · ' + (age < 0 ? '' : ages.roles[age]+' · ') + '八組比較';
  byId('groups-note').textContent = measure(key) + '（' + unit(key) + '）' +
    (key === 'sunday' ? '。各大組按自己的出席剔除四週。' : '。');
  showCards(group); showMonths(pair,key); showWeekly(group,key,pair); showGroups(key,group);
  const url = new URL(location.href);
  url.searchParams.set('group',String(group)); url.searchParams.set('metric',key);
  url.searchParams.set('items',chosen.join(','));
  if (age >= 0) url.searchParams.set('age',String(age)); else url.searchParams.delete('age');
  history.replaceState(null,'',url);
}
async function start() {
  [allAges,ages,core,profiles] = await Promise.all(['weekly.json','ages.json','core.json','profiles.json'].map(async name => {
    const response = await fetch(name);
    if (!response.ok) throw new Error('report');
    return response.json();
  }));
  source = allAges;
  source.groups.forEach((label,i) => groupInput.options[i] = new Option(label,String(i)));
  for (const [key,label] of metrics) metricInput.add(new Option(label,key));
  const params = new URLSearchParams(location.search);
  ageInput.replaceChildren(new Option('全部年齡層','-1'),...ages.roles.map((label,i)=>new Option(label,String(i))));
  ageInput.value = /^[0-6]$/.test(params.get('age')) ? params.get('age') : '-1';
  groupInput.value = /^[0-8]$/.test(params.get('group')) ? params.get('group') : '0';
  metricInput.value = metrics.some(([key]) => key === params.get('metric')) ? params.get('metric') : 'sunday';
  chosen=selectedItems(params.get('items'),location.hash==='#core'?'core':metricInput.value);
  if (location.hash==='#core' && !chosen.includes('core')) chosen.push('core');
  for (const [id,caption] of profileItems) {
    const label=el('label'),input=el('input');input.type='checkbox';input.value=id;
    label.append(input,el('span',caption));byId('item-options').append(label);
    input.addEventListener('change',()=>{
      chosen=Array.from(byId('item-options').querySelectorAll(':checked'),box=>box.value);
      if (input.checked && id!=='core') metricInput.value=id;
      if (id==='core' && !input.checked && location.hash==='#core') history.replaceState(null,'',location.pathname+location.search+'#profiles');
      render();
    });
  }
  const [a,b] = pairWeeks(source,0,'sunday');
  byId('coverage').textContent = '同期各 ' + a.length + ' 週｜2025/' + md(a[0].date) + '–' + md(a.at(-1).date) +
    '、2026/' + md(b[0].date) + '–' + md(b.at(-1).date) + '。資料核對於 ' + source.asOf.replaceAll('-','/') + '。' +
    (source.weeks.filter(w => w.date.startsWith('2025')).length > b.length ? '2026/12/27 該週待結，未列入比較。' : '');
  groupInput.disabled = false; ageInput.disabled = false;
  for (const select of [groupInput,ageInput]) select.addEventListener('change',render);
  metricInput.addEventListener('change',()=>{
    if (!chosen.includes(metricInput.value)) chosen.push(metricInput.value);
    render();
  });
  render();
  byId('status').hidden = true; byId('report').hidden = false;
  if (location.hash === '#weekly-trend') requestAnimationFrame(() => byId('weekly-trend').scrollIntoView());
  if (location.hash === '#core') requestAnimationFrame(() => byId('core').scrollIntoView());
  if (location.hash === '#profiles') requestAnimationFrame(() => byId('profiles').scrollIntoView());
}
start().catch(() => { byId('status').textContent = '週報載入失敗，請重新整理頁面。'; });
