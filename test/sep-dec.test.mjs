import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pairWeeks, summarize, agePeriod, change, districtValues } from '../public/sep-dec-2025-2026/model.js';
import { coreCategory, coreThreshold } from '../public/sep-dec-2025-2026/core.js';
import { selectedItems, changeBandFor } from '../public/sep-dec-2025-2026/profiles.js';
import { districtCatalog, summarizeRoster } from '../public/sep-dec-2025-2026/roster-tree.js';

const series = values => values.map((value, i) => ({ date: '2026-11-' + String(i + 1).padStart(2, '0'), value }));

test('district rows use the parent’s retained weeks, distinguish unknown from zero, and total visits and baptisms', () => {
  const fields=['sunday','homeOut','homeIn','baptism','lifeStudy'];
  const district={weeks:{a:[17,1,4,2,null],b:[39,0,1,1,null],c:[0,1,1,0,0]},core:[2,3]};
  const periods=[{kept:[{date:'a'},{date:'b'}]},{kept:[{date:'c'}]}];
  assert.deepEqual(districtValues(district,fields,'sunday',periods),[28,0]);
  assert.deepEqual(districtValues(district,fields,'home',periods),[3,2]);
  assert.deepEqual(districtValues(district,fields,'baptism',periods),[3,0]);
  assert.deepEqual(districtValues(district,fields,'lifeStudy',periods),[null,0]);
  assert.deepEqual(districtValues(district,fields,'core',periods),[2,3]);
  const partial={...district,weeks:{b:district.weeks.b}};
  assert.deepEqual(districtValues(partial,fields,'sunday',periods),[19.5,null]);
});

test('published district figures reconcile to each paired group-week and withhold aggregate-only years', async () => {
  const load=async file=>JSON.parse(await readFile(new URL('../public/sep-dec-2025-2026/'+file,import.meta.url),'utf8'));
  const [weekly,districts]=await Promise.all([load('weekly.json'),load('districts.json')]);
  const pairedDates=new Set(pairWeeks(weekly,0,'sunday').flat().map(w=>w.date));
  assert.deepEqual(districts.fields,weekly.fields);
  for (const week of weekly.weeks.filter(w=>pairedDates.has(w.date))) {
    for (let g=1;g<weekly.groups.length;g++) {
      const rows=Object.values(districts.groups[g]).map(d=>d.weeks[week.date]).filter(Boolean);
      assert(rows.length>0,week.date+' '+weekly.groups[g]);
      weekly.fields.forEach((field,i)=>{
        if (weekly.aggregateOnly?.[field]?.year===Number(week.date.slice(0,4)))
          assert(rows.every(row=>row[i]===null));
        else {
          assert(rows.every(row=>Number.isInteger(row[i]) && row[i]>=0));
          assert.equal(rows.reduce((sum,row)=>sum+row[i],0),week.rows[g][i],week.date+' '+weekly.groups[g]+' '+field);
        }
      });
    }
  }
});

test('district, group and church counts use the same classified roster', () => {
  const people=[
    {name:'例○甲',group:1,district:'甲區',counts:[1,4]},
    {name:'例○甲',group:1,district:null,counts:[11,14]},
    {name:'例○乙',group:2,district:'乙區',counts:[0,2]}
  ];
  const catalog=districtCatalog(['全召會','一','二','三'],[people,[{group:2,district:'丙區'}]]);
  const bands=['new','more','steady','less'].map(id=>({id}));
  const tree=summarizeRoster(people,catalog,bands,p=>changeBandFor(...p.counts));
  assert.deepEqual(tree.counts,{new:1,more:1,steady:0,less:0});
  assert.deepEqual(tree.groups[1].counts,tree.counts);
  assert.deepEqual(tree.groups[1].districts.get('小區未註明').members.get('more'),[people[1]]);
  assert.equal(tree.groups[2].districts.get('丙區').members.size,0);
  assert.equal(tree.groups[3].counts.new,0);
});

test('all seven roles partition the same classified people across districts, including unreported roles', () => {
  const roles=['兒童','青少年','大專','青職','中壯','年長','未註明'];
  const people=[
    {name:'例○甲',group:1,district:'甲區',age:1,counts:[0,3]},
    {name:'例○甲',group:2,district:'乙區',age:1,counts:[1,4]},
    {group:2,district:'乙區',age:4,counts:[11,14]},
    {group:1,district:null,age:6,counts:[11,11]},
    {group:2,district:null,age:null,counts:[5,0]},
    {group:2,district:null,age:0,counts:[0,2]}
  ];
  const bands=['new','more','steady','less'].map(id=>({id}));
  const catalog=districtCatalog(['全召會','一','二'],[people]);
  const tree=summarizeRoster(people,catalog,bands,p=>changeBandFor(...p.counts),roles);
  assert.deepEqual(tree.roles.map(r=>r.name),roles);
  assert.deepEqual(tree.roles[1].members.get('new'),people.slice(0,2));
  assert.equal(tree.roles[4].counts.more,1);
  assert.equal(tree.roles[6].counts.steady,1);
  assert.equal(tree.roles[6].counts.less,1);
  assert.equal(tree.roles[0].members.size,0);
  for (const {id} of bands)
    assert.equal(tree.roles.reduce((sum,r)=>sum+r.counts[id],0),tree.counts[id]);
});

test('70% across 16 paired weeks requires 34 of 48 attendance opportunities', () => {
  const threshold=coreThreshold(16), edge=[16,2,16], below=[15,2,16], none=[0,0,0];
  assert.equal(threshold,34);
  assert.equal(coreCategory(below,edge,threshold),0);
  assert.equal(coreCategory(edge,[12,12,12],threshold),1);
  assert.equal(coreCategory(edge,below,threshold),2);
  assert.equal(coreCategory(edge,none,threshold),2);
  assert.equal(coreCategory(none,below,threshold),-1);
});
test('multiple report items survive link sharing, including an explicitly empty selection', () => {
  assert.deepEqual(selectedItems(null,'gospel'),['gospel']);
  assert.deepEqual(selectedItems('','sunday'),[]);
  assert.deepEqual(selectedItems('core,prayer,invalid,prayer','sunday'),['prayer','core']);
});

test('assign each merged attendance record to at most one cohort', () => {
  const cases=[
    [0,0,null], [1,1,null], [0,2,null], [1,3,null], [0,3,'new'], [1,4,'new'],
    [2,4,null], [2,5,'more'], [10,10,null], [10,11,null], [11,11,'steady'],
    [11,13,'steady'], [11,14,'more'], [15,11,'steady'], [16,11,'less'],
    [10,6,null], [10,5,'less'], [1,0,null], [4,0,null], [5,0,'less'], [5,1,null]
  ];
  for (const [before,after,expected] of cases) {
    assert.equal(changeBandFor(before,after),expected,`${before} → ${after}`);
  }
});

test('Sunday removes four distinct weeks even with ties and uses retained weeks for month averages', () => {
  const result = summarize(series([8, 8, 8, 8, 20, 20]), 'sunday');
  assert.deepEqual(result.excluded.map(x => x.date.slice(-2)), ['01', '02', '05', '06']);
  assert.equal(result.value, 8);
  assert.deepEqual(result.months[2], { value: 8, count: 2 });
  assert.equal(summarize(series([4, 4, 4, 4]), 'sunday').value, null);
});

test('group Sunday averages and months use the church dates even when group extremes fall in other weeks', () => {
  const dates=['09-07','09-14','10-05','10-12','11-02','11-09','12-07','12-14'];
  const weeks=values=>dates.map((day,i)=>({date:'2025-'+day,value:values[i]}));
  const church=summarize(weeks([100,110,120,130,140,150,160,170]),'sunday');
  const local=weeks([20,30,1,2,80,90,40,50]);
  const group=summarize(local,'sunday',church);
  assert.deepEqual(group.excluded,church.excluded);
  assert.deepEqual(group.kept,local.slice(2,6));
  assert.equal(group.value,43.25);
  assert.deepEqual(group.months,[{value:null,count:0},{value:1.5,count:2},{value:85,count:2},{value:null,count:0}]);
});

test('visits are weekly person-times, baptisms are period totals and zero bases have no percent', () => {
  assert.equal(summarize(series([0, 3, 6]), 'home').value, 3);
  assert.equal(summarize(series([0, 3, 6]), 'baptism').value, 9);
  assert.deepEqual(change(0, 4), { delta: 4, rate: null });
  assert.deepEqual(change(5, 0), { delta: -5, rate: -100 });
});

test('only pair reported dates and known counts by matching week, including both parts of home visits', () => {
  const rows = [[4, 2]];
  const weeks = [{ date:'2025-09-07',week:36,rows },{ date:'2025-09-14',week:37,rows },
    { date:'2026-09-06',week:36,rows },{ date:'2026-09-13',week:37,rows:[[2,null]] }];
  const source = { weeks, fields:['homeOut','homeIn'] };
  assert.deepEqual(pairWeeks(source, 0, 'home'), [[{date:'2025-09-07',value:6}], [{date:'2026-09-06',value:6}]]);
  assert.equal(pairWeeks({...source,weeks:weeks.slice(0,3)}, 0, 'home')[0].length, 1);
});

test('Sunday age composition uses the scope’s retained weeks and regular Sunday column', () => {
  const weeks=series([0,10,10,10,10,20]), children=[0,4,0,10,9,20];
  const separate=[30,15,6,9,18,24];
  const ages={roles:['兒童','中壯'],weeks:Object.fromEntries(weeks.map(({date,value},i)=>
    [date,[[[children[i],separate[i]],[value-children[i],0]]]]))};
  const fields=['sunday','childrenSundaySeparate'];
  const period=summarize(weeks,'sunday');
  const result=agePeriod(fields,ages,0,'sunday',period);
  assert.equal(result.total,10);
  assert.deepEqual(result.bands.map(b=>[b.value,b.frequency]),[[5,10],[5,10]]);
  assert.equal(result.bands[0].excludedChildren,7.5);
  assert.equal(result.bands[1].excludedChildren,undefined);
  ages.weeks[weeks[2].date][0][0][1]=null;
  assert.equal(agePeriod(fields,ages,0,'sunday',period).bands[0].excludedChildren,null);
});

test('Sunday youth subset follows retained dates and group without changing the age totals', () => {
  const weeks=series([10,20,30,40,50,60]);
  const period=summarize(weeks,'sunday');
  const dates=period.kept.map(w=>w.date).reverse();
  const ages={roles:['青少年'],weeks:Object.fromEntries(weeks.map(({date,value})=>
    [date,[[[value*2]],[[value]]]])),derongSunday:[{dates,visits:[16,9,0]}]};
  const report=()=>agePeriod(['sunday'],ages,1,'sunday',period);
  assert.deepEqual(report().bands[0],{value:35,display:35,frequency:70,derongVisits:9});
  assert.equal(report().total,35);
  ages.derongSunday[0].visits[1]=0;
  assert.equal(report().bands[0].derongVisits,0);
  dates[0]=weeks[0].date;
  assert.equal(report().bands[0].derongVisits,null);
  assert.equal(agePeriod(['prayer'],ages,1,'prayer',period).bands[0].derongVisits,undefined);
});

test('aggregate-only weeks supply group counts without inventing ages or filling missing dates', () => {
  const weeks=[{date:'2025-09-07',week:36,rows:[[0],[0]]},{date:'2025-09-14',week:37,rows:[[0],[0]]},
    {date:'2026-09-06',week:36,rows:[[40],[12]]},{date:'2026-09-13',week:37,rows:[[36],[11]]}];
  const source={fields:['lifeStudy'],weeks,aggregateOnly:{lifeStudy:{year:2025,weeks:{'2025-09-07':[30,9]}}}};
  const paired=pairWeeks(source,1,'lifeStudy');
  assert.deepEqual(paired.map(seq=>seq.map(p=>p.value)),[[9],[12]]);
  const ages={roles:['adult'],weeks:{'2025-09-07':[[[0]],[[0]]]}};
  const report=agePeriod(source.fields,ages,1,'lifeStudy',summarize(paired[0],'lifeStudy'),true);
  assert.equal(report.total,9);
  assert.deepEqual(report.bands,[{value:null,display:null,frequency:null}]);
});

test('displayed age averages sum to the rounded headline and a missing role stays unknown', () => {
  const weeks=series([1,1,1]);
  const ages={roles:['a','b','c'],weeks:Object.fromEntries(weeks.map(({date},i)=>
    [date,[[0,1,2].map(j=>[Number(i===j)])]]))};
  const summary=summarize(weeks,'prayer');
  const result=agePeriod(['prayer'],ages,0,'prayer',summary);
  assert.deepEqual(result.bands.map(b=>b.display),[0.4,0.3,0.3]);
  assert(result.bands.every(b=>b.value===1/3));
  ages.weeks[weeks[0].date][0][0][0]=null;
  assert.equal(agePeriod(['prayer'],ages,0,'prayer',summary).bands[0].value,null);
});

test('annual baptism counts reconcile by week, age, district and church for both calendar years', async () => {
  const annual=JSON.parse(await readFile(new URL('../public/sep-dec-2025-2026/annual-baptism.json',import.meta.url),'utf8'));
  for (const [i,through] of annual.through.entries()) {
    const year=2025+i;
    const weeks=annual.weeks.filter(w=>w.date.startsWith(String(year)));
    assert.equal(weeks[0].week,1);
    assert(weeks.at(-1).date<=through);
    assert.deepEqual(weeks.map(w=>w.week),Array.from({length:weeks.length},(_,j)=>j+1));
    for (const w of weeks) assert.equal(w.rows[0][0],w.rows.slice(1).reduce((n,r)=>n+r[0],0));
    for (const [g,bands] of annual.ages[i].entries()) {
      const series=weeks.map(w=>({date:w.date,value:w.rows[g][0]}));
      const total=summarize(series,'baptism',undefined,Array.from({length:12},(_,j)=>j+1));
      assert.equal(total.months.length,12);
      assert.equal(total.months.reduce((n,m)=>n+m.value,0),total.value);
      assert.equal(total.value,bands.reduce((n,x)=>n+x,0));
      if (g) assert.equal(total.value,Object.values(annual.districts[g]).reduce((n,x)=>n+x[i],0));
    }
  }
});

test('the final December week is paired and all core counts use the corresponding 70% threshold', async () => {
  const load=async name=>JSON.parse(await readFile(new URL('../public/sep-dec-2025-2026/'+name+'.json',import.meta.url),'utf8'));
  const [weekly,core,profiles,districts]=await Promise.all(['weekly','core','profiles','districts'].map(load));
  const periods=pairWeeks(weekly,0,'sunday');
  assert.deepEqual(periods.map(p=>p.at(-1).date),['2025-12-28','2026-12-27']);
  assert.deepEqual(periods.map(p=>summarize(p,'sunday').count),[13,13]);
  const threshold=coreThreshold(core.weeks.length);
  assert.equal(threshold,36);
  for (let g=1;g<=8;g++) for (const y of [0,1]) {
    const count=core.people.concat(core.review).filter(p=>p.group===g && p.counts[y].reduce((a,b)=>a+b,0)>=threshold).length;
    assert.equal(count,profiles.core[g].reduce((sum,a)=>sum+a[y],0));
    assert.equal(count,Object.values(districts.groups[g]).reduce((sum,d)=>sum+d.core[y],0));
  }
});
