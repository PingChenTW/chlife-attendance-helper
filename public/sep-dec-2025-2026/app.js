import { weeklyValue, pairWeeks, summarize, agePeriod, districtValues, change } from './model.js';
import { createTrend } from './trend.js';
import { showCore } from './core.js';
import { districtCatalog } from './roster-tree.js';
import { profileItems, selectedItems, renderAgeProfiles, createChangePanel } from './profiles.js';

const byId = id => document.getElementById(id);
const groupInput = byId('scope');
const openPeopleGroups = new Set();
const fmt = (n, places = 1) => n === null ? '—' : n.toLocaleString('zh-TW', {
  minimumFractionDigits:places, maximumFractionDigits:places
});
const md = date => date.slice(5).replace('-', '/').replace(/^0/, '');
const unit = m => m === 'home' ? '人次' : '人';
const places = m => m === 'baptism' || m === 'core' ? 0 : 1;
const measure = m => ({
  sunday:'剔除四週後的週平均', baptism:'全年受浸人數', core:'同期達標中幹', home:'出訪＋受訪 · 週平均'
}[m] ?? '平均每週人數');
const signed = (n, p) => n === null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), p);
const el = (tag, text, cls) => {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
};
let source, annual, ages, core, coreWeekly, profiles, rosters, districts, chosen, activeMetric, peopleDistricts, churchSundays;
const panels = new Map(), cards = new Map(), changePanels = new Map();
function results(group, key) {
  if (key==='baptism') {
    const months=Array.from({length:12},(_,i)=>i+1);
    return [2025,2026].map(year=>summarize(annual.weeks.filter(w=>w.date.startsWith(String(year)))
      .map(w=>({date:w.date,value:w.rows[group][0]})),key,undefined,months));
  }
  if (key==='sunday' && group===0) return churchSundays;
  return pairWeeks(source,group,key).map((weeks,y)=>summarize(weeks,key,key==='sunday' ? churchSundays[y] : undefined));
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
function periodValues(group,key) {
  if (key!=='core') return results(group,key).map(r=>r.value);
  const rows=profiles.core[group];
  return [0,1].map(y=>rows.reduce((n,r)=>n+r[y],0));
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
    const month = i+(key==='baptism'?1:9);
    const box = el('article',undefined,'month m' + ((month-1)%4));
    box.append(el('h3',month+' 月'),bars([a.value,b.value],key,maximum,true));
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
  const data = key==='baptism' ? annual : source;
  const newer = new Map(data.weeks.filter(w => w.date.startsWith('2026')).map(w => [w.week,w]));
  const older = data.weeks.filter(w => w.date.startsWith('2025') && (key!=='core' || coreWeekly[w.date]));
  const trendWeeks = older.map(w => {
    const samples = [w,newer.get(w.week)].map((item,i) => ({
      date:item?.date, value:weeklyValue(data,item,group,key),
      omitted:item && pair[i].excluded.find(x => x.date === item.date)?.kind
    }));
    return {week:w.week, samples};
  });
  updateTrend(trendWeeks, unit(key), source.groups[group] + ' ' + name);
  const rows = older.map((w,index) => {
    const cells = [w.week+' 週'];
    [w,newer.get(w.week)].forEach((item,i) => {
      const box = el('div',undefined,'raw-cell');
      if (item) {
        const sample = trendWeeks[index].samples[i];
        box.append(el('small',md(item.date)),el('b',fmt(sample.value,0)));
        if (sample.omitted) box.append(el('small','全召會'+sample.omitted+' · 剔除','omitted'));
        if (key === 'home') box.append(el('small','出 ' + fmt(weeklyValue(source,item,group,'homeOut'),0) + ' ／ 受 ' + fmt(weeklyValue(source,item,group,'homeIn'),0)));
        if (!newer.has(w.week)) box.append(el('small','未納入同期'));
      } else box.append(el('small','待結週'));
      cells.push(box);
    });
    return cells;
  });
  panel.querySelector('.weekly-table').replaceChildren(makeTable(['週次','2025（'+unit(key)+'）','2026（'+unit(key)+'）'],rows));
}
function groupPanel(key,name,group,periods) {
  const row=(label,[a,b])=>[label,fmt(a,places(key)),fmt(b,places(key)),
    a===null || b===null ? '—' : deltaLabel(a,b,key)];
  const annualDistricts = key==='baptism' && group ? annual.districts[group] : null;
  const rows=annualDistricts ? [row(source.groups[group]+'合計',periodValues(group,key)),
    ...Array.from(new Set([...Object.keys(districts.groups[group]),...Object.keys(annualDistricts)]),
      label=>row(label,annualDistricts[label] ?? [0,0]))] :
    group ? [row(source.groups[group]+'合計',periodValues(group,key)),
    ...Object.entries(districts.groups[group]).map(([label,district])=>
      row(label,districtValues(district,districts.fields,key,periods)))] :
    source.groups.map((label,g)=>row(label,periodValues(g,key)));
  const panel=el('article',undefined,'panel');panel.dataset.metric=key;
  const table=makeTable([group?'小區':'範圍','2025','2026','增減'],rows);
  table.tBodies[0].rows[0].classList.add('selected');
  let note=measure(key)+'（'+unit(key)+'）';
  if (group && key!=='lifeStudy') note+='。換區者兩年均歸最後小區。';
  if (key==='sunday') note+='。各組及小區共用當年全召會剔除的四週。';
  if (group && source.aggregateOnly?.[key]) note+='。'+source.aggregateOnly[key].year+' 年週報只有大組合計，小區人數及增減以「—」表示。';
  panel.append(el('h3',name),el('p',note,'hint'),table);
  return panel;
}
function render() {
  const group=Number(groupInput.value),scope=source.groups[group];
  byId('overview').textContent=scope+' · 九項總覽';
  byId('groups-title').textContent=group ? scope+' · 各項小區比較' : '各項 · 八組比較';
  byId('comparison-link').textContent=group ? '小區比較' : '八組比較';
  byId('selection-status').textContent=chosen.length?'已勾選 '+chosen.length+' 項':'請在總覽勾選項目以顯示比較。';
  const tables=[], distributions={};
  for (const [key,name] of profileItems) {
    const {input,values}=cards.get(key);
    const [a,b]=periodValues(group,key);
    input.checked=chosen.includes(key);
    values.replaceChildren(bars([a,b],key,Math.max(a??0,b??0),true),deltaLabel(a,b,key));
    const {panel,trend}=panels.get(key);
    panel.hidden=!input.checked;
    if (!input.checked) continue;
    const pair=results(group,key);
    const aggregateYear=source.aggregateOnly?.[key]?.year;
    const years=key==='baptism' ? annual.ages.map((scope,y)=>({
      total:[a,b][y], bands:scope[group].map(n=>({value:n,display:n,frequency:n}))
    })) : key==='core'?[a,b].map((total,y)=>({
      total,bands:profiles.core[group].map(row=>({value:row[y],display:row[y],frequency:row[2+y]}))
    })):pair.map((period,y)=>agePeriod(source.fields,ages,group,key,period,aggregateYear===2025+y));
    distributions[key]={years,aggregateYear,measure:measure(key),unit:unit(key),places:places(key),weeks:pair[0].count};
    const note= key==='core'?'每點為該年同期達標中幹中，該週出席主日、禱告或小排至少一次的人數。同人同週只計一人。':
      key==='sunday'?'每點為當週主日人數。兩年各有 '+pair[0].compared+' 個同期週，菱形標示當年全召會人數最高兩週及最低兩週，計算週平均時剔除。':
      key==='baptism'?'每點為該週受浸人數。2025 採全年，2026 統計至 12/27。':
      '每點為當週'+(key==='home'?'出訪與受訪合計人次':'出席人數')+'，週平均採全部 '+pair[0].compared+' 個同期週。';
    panel.querySelector('.trend-note').textContent=scope+'｜'+note;
    panel.querySelector('.marker-key').hidden=key!=='sunday';
    panel.querySelector('.month-note').textContent=key==='sunday'?'先剔除當年全召會的四週，再按各月保留週次計算平均。':
      key==='baptism'?'依週末日期歸月，加總該月各週受浸人數。':key==='core'?'每月平均每週有出席的同期中幹人數。':'每月按配對週計算週平均。';
    showWeekly(group,key,name,pair,panel,trend);
    showMonths(panel,pair,key==='core'?'core-week-average':key);
    tables.push(groupPanel(key,name,group,pair));
  }
  byId('group-panels').replaceChildren(...tables);
  renderAgeProfiles(distributions,chosen,group,source.groups,ages.roles);
  renderPeople();
  for (const chapter of document.querySelectorAll('.chapter')) chapter.hidden=!chosen.length;
  byId('profiles').querySelector('nav').hidden=!chosen.length;
  updateLink();
}
const roleSelect=byId('people-role');
const areaGroup=byId('people-group');
const areaDistrict=byId('people-district');
const areaOf=person=>person.district || '小區未註明';
let lastScope;
function fillDistricts(preferred='') {
  const group=Number(areaGroup.value);
  const entries=[new Option('全部小區','')];
  for (let g=1;g<source.groups.length;g++) {
    if (group && group!==g) continue;
    const options=peopleDistricts[g].map(label=>new Option(label,label));
    if (group) entries.push(...options);
    else {
      const section=document.createElement('optgroup');
      section.label=source.groups[g];
      section.append(...options);
      entries.push(section);
    }
  }
  areaDistrict.replaceChildren(...entries);
  if (preferred && group && peopleDistricts[group].includes(preferred)) areaDistrict.value=preferred;
}
function syncAreaPicker() {
  const current=groupInput.value;
  if (current===lastScope) return;
  lastScope=current;
  areaGroup.value=current;
  fillDistricts();
}
function initAreaPicker() {
  areaGroup.replaceChildren(...source.groups.map((label,g)=>new Option(g?label:'全部大組',String(g))));
  syncAreaPicker();
  const params=new URLSearchParams(location.search);
  roleSelect.replaceChildren(new Option('全部身分',''),...ages.roles.map((role,i)=>new Option(role,String(i))));
  if (ages.roles.includes(params.get('rosterRole'))) roleSelect.value=String(ages.roles.indexOf(params.get('rosterRole')));
  roleSelect.addEventListener('change',()=>{
    renderPeople();
    updateLink();
  });
  const filter=params.get('rosterGroup');
  if (/^[0-8]$/.test(filter))areaGroup.value=filter;
  fillDistricts(params.get('rosterDistrict'));
  areaGroup.addEventListener('change',()=>{
    fillDistricts();
    renderPeople();
    updateLink();
  });
  areaDistrict.addEventListener('change',()=>{
    const option=areaDistrict.selectedOptions[0];
    if (option.parentElement.tagName==='OPTGROUP') {
      areaGroup.value=String(source.groups.indexOf(option.parentElement.label));
      fillDistricts(option.value);
    }
    renderPeople();
    updateLink();
  });
}
function filterPeopleByArea() {
  syncAreaPicker();
  const area=byId('change-panels').dataset.view!=='role';
  byId('people-area').hidden=!area;
  byId('people-identity').hidden=area;
  const role=area?'':roleSelect.value;
  const group=Number(area?areaGroup.value:groupInput.value);
  const district=area?areaDistrict.value:'';
  const matches=p=>(!group||p.group===group)&&(!district||areaOf(p)===district);
  const filterPerson=p=>matches(p)&&(role===''||p.age===Number(role));
  const label=[source.groups[group],district,role===''?'':ages.roles[Number(role)]].filter(Boolean).join(' · ');
  return {group,district,role,filterPerson,label,area};
}
function savePeopleFilters(url) {
  const filters={rosterGroup:areaGroup.value!==groupInput.value?areaGroup.value:'',
    rosterDistrict:areaDistrict.value,rosterRole:ages.roles[roleSelect.value]||''};
  for(const [name,val] of Object.entries(filters)) {
    if(val) url.searchParams.set(name,val);
    else url.searchParams.delete(name);
  }
}

function renderPeople() {
  const container=byId('change-panels');
  const filter=filterPeopleByArea();
  const group=filter.group;
  const state=JSON.stringify([group,filter.district,filter.role,filter.area]);
  if(container.dataset.state!==state) {
    changePanels.clear();
    container.replaceChildren();
    container.dataset.state=state;
  }

  let index=0;
  for (const [key,name] of profileItems) {
    let panel=changePanels.get(key);
    const selected=chosen.includes(key);
    if (!panel && selected) {
      panel=createChangePanel(key,name,rosters[key].filter(filter.filterPerson),source.groups,ages.roles,openPeopleGroups,group,periodValues(group,key),periodValues,filter);
      changePanels.set(key,panel);
      container.insertBefore(panel,container.children[index] || null);
    }
    if (panel) {panel.hidden=!selected;index++;}
  }
  byId('core').hidden=!chosen.includes('core');
  if (!byId('core').hidden && byId('core-lists').dataset.state!==state) {
    const selectedCore={...core,people:core.people.filter(filter.filterPerson),review:core.review.filter(filter.filterPerson)};
    showCore(selectedCore,source.groups,ages.roles,peopleDistricts,openPeopleGroups,filter);
    byId('core-lists').dataset.state=state;
  }
}
function initPeople() {
  peopleDistricts=districtCatalog(source.groups,[...Object.values(rosters),core.review]);
  initAreaPicker();
  const viewPicker=byId('people-view');
  const view=new URLSearchParams(location.search).get('peopleView')==='role' ? 'role' : 'area';
  viewPicker.querySelector('input[value="'+view+'"]').checked=true;
  byId('change-panels').dataset.view=view;
  viewPicker.addEventListener('change',event=>{
    byId('change-panels').dataset.view=event.target.value;
    renderPeople();
    updateLink();
  });
  byId('people-change').addEventListener('toggle',event=>{
    const detail=event.target;
    if (!detail.matches('.roster-group')) return;
    const group=Number(detail.dataset.group);
    if (openPeopleGroups.has(group)===detail.open) return;
    if (detail.open) openPeopleGroups.add(group); else openPeopleGroups.delete(group);
    for (const peer of byId('people-change').querySelectorAll('.roster-group[data-group="'+group+'"]')) {
      peer.open=detail.open;
    }
    updateLink();
  },true);
}
function updateLink() {
  const group=Number(groupInput.value);
  const url=new URL(location.href);
  savePeopleFilters(url);
  if (byId('change-panels').dataset.view==='role') url.searchParams.set('peopleView','role');
  else url.searchParams.delete('peopleView');
  if (openPeopleGroups.size) url.searchParams.set('peopleGroup',[...openPeopleGroups].sort().join(','));
  else if (group) url.searchParams.set('peopleGroup','0');
  else url.searchParams.delete('peopleGroup');
  if (url.hash==='#core' && byId('core').hidden) url.hash='people-change';
  url.searchParams.set('group',String(group));url.searchParams.set('items',chosen.join(','));
  if (activeMetric) url.searchParams.set('metric',activeMetric); else url.searchParams.delete('metric');
  url.searchParams.delete('age');
  history.replaceState(null,'',url);
}
async function start() {
  const release = new URL(import.meta.url).search;
  let derongSunday;
  [source,annual,ages,core,profiles,coreWeekly,rosters,districts,derongSunday] = await Promise.all(['weekly.json','annual-baptism.json','ages.json','core.json','profiles.json','core-weekly.json','change-rosters.json','districts.json','derong-sunday.json'].map(async name => {
    const response=await fetch(name + release);
    if (!response.ok) throw new Error('report');
    return response.json();
  }));
  ages.derongSunday=derongSunday;
  rosters.core=[...core.people,...core.review.map(p=>({
    ...p,extra:'review',visits:p.counts.map(counts=>Number(counts.reduce((n,v)=>n+v,0)>=36))
  }))].map(person=>({
    extra:person.extra,visits:person.visits,
    name:person.name,group:person.group,age:person.age,district:person.district,
    counts:person.counts.map(year=>year.reduce((n,v)=>n+v,0))
  }));
  source.fields.push('core');
  for (const week of source.weeks) {
    week.rows.forEach((row,g)=>{
      const active=coreWeekly[week.date]?.[g];
      row.push(active ? active.reduce((n,v)=>n+v,0) : null);
    });
  }
  source.groups.forEach((label,i)=>groupInput.options[i]=new Option(label,String(i)));
  const params=new URLSearchParams(location.search);
  groupInput.value=/^[0-8]$/.test(params.get('group'))?params.get('group'):'0';
  const peopleLink=['#core','#people-change'].includes(location.hash);
  const expanded=params.get('peopleGroup') ?? (peopleLink?groupInput.value:'');
  for (const value of expanded.split(',')) if (/^[1-8]$/.test(value)) openPeopleGroups.add(Number(value));
  const fallback=profileItems.some(([key])=>key===params.get('metric'))?params.get('metric'):'sunday';
  chosen=selectedItems(params.get('items'),location.hash==='#core'?'core':fallback);
  if(location.hash==='#core' && !chosen.includes('core')) chosen.push('core');
  activeMetric=chosen.includes(fallback)?fallback:chosen[0];
  for(const [key,name] of profileItems) addItem(key,name);
  const [a,b] = pairWeeks(source,0,'sunday');
  churchSundays=[a,b].map(weeks=>summarize(weeks,'sunday'));
  byId('coverage').textContent = '同期各 ' + a.length + ' 週｜2025/' + md(a[0].date) + '–' + md(a.at(-1).date) +
    '、2026/' + md(b[0].date) + '–' + md(b.at(-1).date) + '。受浸採全年，2026 年統計至 12/27。資料核對於 ' + source.asOf.replaceAll('-','/') + '。' +
    (source.weeks.filter(w => w.date.startsWith('2025')).length > b.length ? '2026/12/27 該週待結，未列入比較。' : '');
  groupInput.disabled = false;
  groupInput.addEventListener('change',render);
  initPeople();
  render();
  byId('status').hidden=true;byId('report').hidden=false;
  const target=byId(location.hash.slice(1));
  if (target) requestAnimationFrame(()=>target.scrollIntoView());
}
start().catch(() => { byId('status').textContent = '週報載入失敗，請重新整理頁面。'; });
