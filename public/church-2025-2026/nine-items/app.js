import {pairWeeks, summarize, weeklyValue} from '../../sep-dec-2025-2026/model.js';
import {createTrend} from '../../sep-dec-2025-2026/trend.js';
import {createCorePanel} from '../../sep-dec-2025-2026/core.js';
import {profileItems, selectedItems, renderAgeProfiles} from '../../sep-dec-2025-2026/profiles.js';
import {districtCatalog} from '../../sep-dec-2025-2026/roster-tree.js';
import {attendanceDetails} from './attendance.js';

const byId = id => document.getElementById(id);
const scope = byId('scope');
const compareMode = byId('compare-mode');
const inputs = new Map();
const panels = new Map();
const months = Array.from({length:12}, (_, i) => i + 1);
const parameters = new URLSearchParams(location.search);
const compare = (a,b) => a.localeCompare(b,'zh-Hant',{numeric:true});
const areaOf = person => person.district || '小區未註明';
let data, districts, chosen;
const summaryCache = new Map();

function el(tag, text, cls) {
  const element = document.createElement(tag);
  if (text !== undefined) element.textContent = text;
  if (cls) element.className = cls;
  return element;
}

const digits = key => ['core','baptism'].includes(key) ? 0 : 1;
const unit = key => key === 'home' ? '人次' : '人';
const measure = key => ({
  core:'全年達標人數', baptism:'全年受浸人數', home:'出訪＋受訪 · 週平均'
}[key] ?? '週平均人數');
const format = (n, places = 0) => n === null ? '—' :
  n.toLocaleString('zh-TW',{minimumFractionDigits:places,maximumFractionDigits:places});
const signed = (n, p) => (n>0?'+':n<0?'−':'') + format(Math.abs(n),p);
const shortDate = dt => dt.slice(5).replace('-','/');

function delta(a,b,key) {
  const span = el('span',undefined,'delta');
  if (a === null || b === null) {
    span.textContent = '—';
    return span;
  }
  const diff = Math.round((b-a)*10**digits(key))/10**digits(key);
  span.classList.add(diff>0?'up':diff<0?'down':'flat');
  span.append(el('b',signed(diff,digits(key))),el('span',a?signed(100*(b-a)/a,1)+'%':'基期為零'));
  return span;
}

function bars(values,key,maximum = Math.max(1,...values.map(v=>v ?? 0))) {
  const box = el('span',undefined,'bars');
  values.forEach((value,i) => {
    const row = el('span',undefined,'bar-row y'+i);
    const rail = el('span',undefined,'rail'), fill = el('i');
    fill.style.width = (100*(value ?? 0)/maximum)+'%';
    rail.append(fill);
    row.append(el('small',String(2025+i)),rail,el('b',format(value,digits(key))));
    box.append(row);
  });
  return box;
}

function getResults(group,key) {
  const cacheKey=group+':'+key;
  if (summaryCache.has(cacheKey)) return summaryCache.get(cacheKey);
  const isBaptism=key==='baptism';
  const source=isBaptism?data.baptism:data;
  const pair=pairWeeks(source,group,key)
    .map(weeks=>summarize(weeks,isBaptism?'baptism':'average',undefined,months));
  const values=key==='core'?[0,1].map(y=>data.distributions.core[y][group].reduce((a,b)=>a+b,0)):
    pair.map(result=>result.value);
  const result={pair,values,source};
  summaryCache.set(cacheKey,result);
  return result;
}

function makeTable(headings,rows) {
  const table=el('table'), head=table.createTHead().insertRow(), body=table.createTBody();
  for (const label of headings) {
    const cell=el('th',label); cell.scope='col';head.append(cell);
  }
  for (const cells of rows) {
    const row=body.insertRow();
    cells.forEach((value,i)=>{
      const cell=el(i?'td':'th');
      if (!i) cell.scope='row';
      if (value instanceof Node) cell.append(value); else cell.textContent=value;
      row.append(cell);
    });
  }
  return table;
}

function groupPanel(group,key,name,{pair,values}) {
  const panel=el('article',undefined,'panel');
  const row=(label,[a,b],metric=key)=>[label,format(a,digits(metric)),format(b,digits(metric)),delta(a,b,metric)];
  const subgroups=group?districts[group]:data.groups.slice(1);
  const usesWeekly=key!=='baptism'&&key!=='core';
  const rows=subgroups.map((label,i)=>{
    if (!group) return row(label,getResults(i+1,key).values);
    if (key==='baptism') return row(label,data.baptism.districts[group][label] ?? [0,0]);
    const counts=data.districts[group][label]?.[key] ?? [0,0];
    if (!usesWeekly) return row(label,counts);
    if (key==='lifeStudy') return row(label,[null,counts[1]/52]);
    const divisor=key==='morning'||key==='gospel'?17:52;
    return row(label,counts.map(n=>n/divisor));
  });
  const labels=group?'小區':'大組';
  const note=group&&usesWeekly?
    (key==='morning'||key==='gospel'?'小區採 9–12 月的 17 週具名紀錄。':key==='lifeStudy'?'小區列 2026 年具名週平均。2025 年資料只有彙總。':'小區按全年具名紀錄計算，兩年歸最後小區。')+
    '大組列正式週報，報表口徑與具名紀錄可能有差額。':
    measure(key)+(usesWeekly?'，配對 '+pair[0].count+'／52 週。':'。');
  const table=makeTable([labels,'2025','2026','增減'],[row(group?data.groups[group]+'週報／合計':'全召會',values),...rows]);
  table.tBodies[0].rows[0].classList.add('selected');
  panel.append(el('h3',name),el('p',note,'hint'),table);
  return panel;
}

function showTrend(group,key,name,{pair,source}) {
  const {panel,trend}=panels.get(key);
  const newer=new Map(source.weeks.slice(52).map(w=>[w.week,w]));
  const rows=source.weeks.slice(0,52).map(older=>({week:older.week,samples:[older,newer.get(older.week)]
    .map(week=>({date:week.date,value:weeklyValue(source,week,group,key),week}))}));
  trend(rows,unit(key),data.groups[group]+' '+name);
  const weeks=pair[0].count;
  const note=key==='core'?'每週有出席主日、禱告或小排至少一次的該年達標中幹。同人同週計一次。':
    key==='baptism'?'各週受浸人數。2025 採全年，2026 至 12/27。':
    '週平均配對 '+weeks+'／52 週。'+(key==='sunday'?'保留全部週次。':'')+
    (weeks<52?'折線斷點為缺少資料。':'');
  panel.querySelector('.trend-note').textContent=data.groups[group]+'｜'+note;
  panel.querySelector('.month-note').textContent=key==='baptism'?'按週末日期歸月加總。':
    '按週末日期歸月，使用兩年同一週次皆有資料的紀錄計算週平均。';
  const monthNumbers = pair[0].months.map((a,i)=>[a.value,pair[1].months[i].value]);
  const maximum=Math.max(1,...monthNumbers.flat().map(v=>v ?? 0));
  const chartMetric=key==='core'?'weeklyCore':key;
  panel.querySelector('.months').replaceChildren(...monthNumbers.map(([a,b],i)=>{
    const card=el('article',undefined,'month m'+(i%4));
    const [oldPeriod,newPeriod]=pair.map(r=>r.months[i]);
    const count=oldPeriod.count===newPeriod.count?'各 '+oldPeriod.count+' 週':
      '2025 '+oldPeriod.count+' 週 ／ 2026 '+newPeriod.count+' 週';
    card.append(el('h3',(i+1)+' 月'),bars([a,b],chartMetric,maximum),el('small',count,'month-count'),delta(a,b,chartMetric));
    return card;
  }));
  panel.querySelector('.weekly-table').replaceChildren(makeTable(['週次','2025（'+unit(key)+'）','2026（'+unit(key)+'）'],rows.map(row=>[
    row.week+' 週',...row.samples.map(s=>{
      const box=el('div',undefined,'raw-cell');
      box.append(el('small',shortDate(s.date)),el('b',format(s.value)));
      if (key==='home') box.append(el('small','出 '+format(weeklyValue(data,s.week,group,'homeOut'))+
        ' ／ 受 '+format(weeklyValue(data,s.week,group,'homeIn'))));
      return box;
    })
  ])));
}

function ageDistribution(group,key,result) {
  const census=key==='core'||key==='baptism';
  const wanted=result.pair[0].count;
  const periodLength=key==='morning'||key==='gospel'?17:wanted;
  const years=[0,1].map(y=>{
    const raw=key==='baptism'?data.baptism.ages[y][group]:data.distributions[key][y][group];
    const divisor=census?1:periodLength;
    const frequencies=key==='lifeStudy'&&y===0?raw.map(()=>null):raw;
    const total=frequencies.every(n=>n!==null)?frequencies.reduce((sum,n)=>sum+n,0)/divisor:null;
    return {total,bands:frequencies.map(frequency=>{
      const value=frequency===null?null:frequency/divisor;
      return {value,display:value,frequency:census?null:frequency};
    })};
  });
  const coverage=key==='lifeStudy'?'2025 僅有週報合計；2026 以 '+periodLength+' 個配對週的具名出席計算。':
    key==='morning'||key==='gospel'?'分齡採 9–12 月兩年各 17 週具名紀錄。':'';
  return {years,measure:census?measure(key):'具名出席週平均',unit:unit(key),places:digits(key),
    weeks:periodLength,periodLabel:key==='baptism'?'全年受浸':key==='morning'||key==='gospel'?'9–12 月具名資料':'全年',coverageNote:coverage ||
      (census?'兩年按名冊身分分類，占比以該年總人數為分母。':'占比以該年具名出席小計為分母。週報總覽與名單差額列於下方。')};
}

function option(label,value) {
  return new Option(label,value);
}

function updateDistricts() {
  const group=Number(byId('people-group').value);
  const choices=[option('全部小區','')];
  if (group) choices.push(...districts[group].map(a=>option(a,a)));
  byId('people-district').replaceChildren(...choices);
  byId('people-district').disabled=!group;
}

function peopleFilter() {
  const area=byId('people-view').querySelector(':checked').value==='area';
  byId('people-area').hidden=!area;
  byId('people-identity').hidden=area;
  const group=Number(area?byId('people-group').value:scope.value);
  const district=area?byId('people-district').value:'';
  const role=area?'':byId('people-role').value;
  const filterPerson=p=>(!group||p.group===group)&&(!district||areaOf(p)===district)&&
    (role===''||p.age===Number(role));
  const label=[data.groups[group],district,role!==''?data.roles[role]:''].filter(Boolean).join(' · ');
  return {group,district,role,filterPerson,label,area};
}

function renderPeople() {
  const filter=peopleFilter();
  const reports=profileItems.filter(([key])=>chosen.includes(key)).map(([key,name])=>{
    if (key==='core') return createCorePanel(data.core,data.groups,data.roles,filter);
    const {values,pair}=getResults(filter.group,key);
    return attendanceDetails(data,key,name,filter,values,pair[0].count);
  });
  byId('change-panels').replaceChildren(...reports);
  const query=new URLSearchParams(location.search);
  query.set('group',scope.value);query.set('items',chosen.join(','));
  if (compareMode.checked) query.set('compare','multi'); else query.delete('compare');
  if (filter.area) query.delete('peopleView'); else query.set('peopleView','role');
  if (filter.area&&String(filter.group)!==scope.value) query.set('rosterGroup',String(filter.group)); else query.delete('rosterGroup');
  if (filter.district) query.set('rosterDistrict',filter.district); else query.delete('rosterDistrict');
  if (filter.role!=='') query.set('rosterRole',filter.role); else query.delete('rosterRole');
  history.replaceState(null,'','?'+query.toString()+location.hash);
}

function render() {
  const group=Number(scope.value), label=data.groups[group];
  byId('overview').textContent=label+' · 九項總覽';
  byId('groups-title').textContent=group?label+' · 各項小區比較':'各項 · 八組比較';
  byId('comparison-link').textContent=group?'小區比較':'八組比較';
  const selectedNames=profileItems.filter(([key])=>chosen.includes(key)).map(([,name])=>name);
  byId('selection-status').textContent=selectedNames.length?'查看中：'+selectedNames.join('、'):'請勾選要比較的項目。';
  byId('overview-help').textContent=compareMode.checked?
    '勾選項目後，可往下查看比較。主日採完整 52 週。':'點項目查看明細。主日採完整 52 週。';
  for (const link of document.querySelectorAll('[data-scope-link]')) {
    const url=new URL(link.href);
    if (group) url.searchParams.set('group',group); else url.searchParams.delete('group');
    link.href=url.href;
  }
  const groups=[], ages={};
  for (const [key,name] of profileItems) {
    const {row,input,button,values,changeCell,label}=inputs.get(key);
    const result=getResults(group,key);
    const selected=chosen.includes(key);
    input.parentElement.hidden=!compareMode.checked;
    button.hidden=compareMode.checked;
    input.checked=selected;
    button.setAttribute('aria-pressed',String(selected));
    row.classList.toggle('active-metric',selected);
    values.forEach((cell,i)=>{cell.textContent=format(result.values[i],digits(key));});
    changeCell.replaceChildren(delta(...result.values,key));
    const count=result.pair[0].count;
    label.textContent=digits(key)?'週平均'+unit(key)+' · '+(count===52?'52':count+'／52')+' 週':
      key==='core'?'全年達標 · 人':'年度合計 · 人';
    panels.get(key).panel.hidden=!selected;
    if (!selected) continue;
    showTrend(group,key,name,result);
    groups.push(groupPanel(group,key,name,result));
    ages[key]=ageDistribution(group,key,result);
  }
  byId('group-panels').replaceChildren(...groups);
  renderAgeProfiles(ages,chosen,group,data.groups,data.roles);
  renderPeople();
  document.querySelectorAll('.chapter, #profiles nav').forEach(section=>section.hidden=!chosen.length);
}

function addItem(key,name) {
  const row=el('tr');
  row.dataset.metric=key;
  const item=el('th');
  item.scope='row';
  const action=el('div',undefined,'metric-action');
  const input=el('input');
  input.type='checkbox';
  input.id='comparison-'+key;
  const checkboxLabel=el('label',name);
  checkboxLabel.htmlFor=input.id;
  action.append(input,checkboxLabel);
  const button=el('button',name,'metric-button');
  button.type='button';
  button.setAttribute('aria-controls','weekly-trend group-comparison age-distribution people-change');
  const label=el('small',undefined,'summary-unit');
  item.append(button,action,label);
  const values=[el('td',undefined,'summary-value'),el('td',undefined,'summary-value current-year')];
  const changeCell=el('td',undefined,'summary-change');
  row.append(item,...values,changeCell);
  byId('summary-rows').append(row);
  inputs.set(key,{row,input,button,values,changeCell,label});
  input.addEventListener('change',()=>{
    chosen=profileItems.map(([id])=>id).filter(id=>inputs.get(id).input.checked);
    render();
  });
  button.addEventListener('click',()=>{
    chosen=[key];
    render();
    byId('trend-title').focus({preventScroll:true});
    byId('weekly-trend').scrollIntoView();
  });
  const panel=byId('trend-template').content.firstElementChild.cloneNode(true);
  panel.dataset.metric=key;panel.hidden=true;
  panel.querySelector('.metric-title').textContent=name;
  byId('trend-panels').append(panel);
  panels.set(key,{panel,trend:createTrend(panel.querySelector('.trend-plot'),panel.querySelector('.trend-week'),panel.querySelector('.trend-values'))});
}

async function start() {
  if (['#frequency','#people','#directory','#meetings','#groups','#ages'].includes(location.hash)) {
    location.replace('details.html'+location.search+location.hash);
    return;
  }
  const moduleUrl=new URL(import.meta.url);
  const response=await fetch(new URL('data.json'+moduleUrl.search,moduleUrl));
  if (!response.ok) throw new Error('annual dashboard data');
  data=await response.json();
  districts=districtCatalog(data.groups,[...Object.values(data.rosters),data.core.people]);
  data.districts.forEach((areas,g)=>{
    districts[g]=[...new Set([...districts[g],...Object.keys(areas),...Object.keys(data.baptism.districts[g])])].sort(compare);
  });
  scope.replaceChildren(...data.groups.map(option));
  const rosterGroup=byId('people-group');
  rosterGroup.replaceChildren(...data.groups.map((name,i)=>option(i?name:'全部大組',i)));
  scope.value=/^[0-8]$/.test(parameters.get('group'))?parameters.get('group'):'0';
  rosterGroup.value=/^[0-8]$/.test(parameters.get('rosterGroup'))?parameters.get('rosterGroup'):scope.value;
  byId('people-role').replaceChildren(option('全部身分',''),...data.roles.map(option));
  if (/^[0-6]$/.test(parameters.get('rosterRole'))) byId('people-role').value=parameters.get('rosterRole');
  if (parameters.get('peopleView')==='role') byId('people-view').querySelector('[value=role]').checked=true;
  updateDistricts();
  if ([...byId('people-district').options].some(entry=>entry.value===parameters.get('rosterDistrict')))
    byId('people-district').value=parameters.get('rosterDistrict');
  const target=location.hash;
  const legacyMeeting={'small-groups':'smallGroup','life-study':'lifeStudy',prayer:'prayer'};
  const fallback=target==='#core'?'core':legacyMeeting[parameters.get('meeting')] ?? 'sunday';
  chosen=selectedItems(parameters.get('items'),fallback);
  compareMode.checked=parameters.get('compare')==='multi'||chosen.length>1;
  if (!compareMode.checked && !chosen.length) chosen=[fallback];
  compareMode.addEventListener('change',()=>{
    if (!compareMode.checked) chosen=[chosen[0] ?? 'sunday'];
    render();
  });
  for (const [key,name] of profileItems) addItem(key,name);
  scope.disabled=false;
  scope.addEventListener('change',()=>{rosterGroup.value=scope.value;updateDistricts();render();});
  rosterGroup.addEventListener('change',()=>{updateDistricts();renderPeople();});
  for (const id of ['people-district','people-role','people-view']) byId(id).addEventListener('change',renderPeople);
  byId('report').hidden=false;
  render();
  byId('status').hidden=true;
  if (target) byId(target.slice(1))?.scrollIntoView();
}
start().catch(error=>{
  console.error(error);
  byId('status').textContent='統計載入失敗，請重新整理頁面。';
});
