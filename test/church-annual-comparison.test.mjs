import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { periods, yearlyAverage, annualStats, sum } from '../public/church-2025-2026/model.js';

test('the four-meeting comparison includes every reported week and uses the Sunday month of each year', () => {
  const d={
    dates:[['2025-11-30','2025-12-07','2025-12-14','2025-12-21','2025-12-28'],
           ['2026-11-29','2026-12-06','2026-12-13','2026-12-20','2026-12-27']],
    weekly:[[0,1,5,17,102],[20,0,null,10,90]].map(values=>values.map(v=>[[v]]))
  };
  assert.equal(yearlyAverage(d,0,0,0),25);
  assert.equal(yearlyAverage(d,0,0,1),30);
  assert.deepEqual(periods(d,0,0,true),[[0,20],[31.25,100/3]]);
  assert.deepEqual(periods(d,0,0,false)[2],[5,null]);
});

test('the published four-meeting overview covers 52 weeks for all nine scopes', async () => {
  const data=JSON.parse(await readFile(new URL('../public/church-2025-2026/summary.json',import.meta.url),'utf8'));
  assert.deepEqual(data.meetings,['主日','小排','禱告','生命讀經']);
  assert.deepEqual(data.dates.map(ds=>ds.at(-1)),['2025-12-28','2026-12-27']);
  for (const [year,weeks] of data.weekly.entries()) {
    assert.equal(weeks.length,52);
    for (const [w,scopes] of weeks.entries()) {
      assert.equal(scopes.length,9);
      for (const row of scopes) {
        assert.equal(row.length,4);
        row.forEach((n,m)=> {
          if(m===3&&year===0&&w===3) assert.equal(n,null);
          else assert(Number.isInteger(n)&&n>=0);
        });
      }
    }
  }
  for(let g=0;g<9;g++) for(let m=0;m<4;m++) {
    const months=periods(data,g,m,true);
    assert.equal(months.length,12);
    const weeks=periods(data,g,m,false);
    assert.equal(weeks.length,52);
    for (const year of [0,1]) assert.equal(months[11][year],weeks.slice(-4).reduce((n,r)=>n+r[year],0)/4);
  }
});

test('the homepage keeps small groups in the three-period section and removes life-study links', async () => {
  const html=await readFile(new URL('../public/church-2025-2026/index.html',import.meta.url),'utf8');
  const nav=html.match(/<nav[^>]*>[\s\S]*?<\/nav>/);
  const reports=html.match(/<section[^>]*\bid="meeting-reports"[^>]*>[\s\S]*?<\/section>/);
  assert(nav);
  assert(reports);
  assert.doesNotMatch(nav[0],/life-study|small-groups|生命讀經|小排三期比較/);
  assert.doesNotMatch(html,/life-study\/|生命讀經三期|reading-download/);
  assert.match(reports[0],/href="small-groups\/"[^>]*>小排三期比較/);
});

test('2026 life-study uses 52 weekly reports including the final December update', async () => {
  const root=new URL('../public/church-2025-2026/',import.meta.url);
  const overview=JSON.parse(await readFile(new URL('summary.json',root),'utf8'));
  const weeks=overview.weekly[1];
  assert.equal(weeks.length,52);
  for(const week of weeks) assert.equal(week[0][3],week.slice(1).reduce((n,row)=>n+row[3],0));
  const reported=weeks.map(week=>week[0][3]);
  assert.deepEqual(reported.slice(17,21),[510,275,177,510]);
  const h1=reported.slice(0,26),h2=reported.slice(26);
  const average=values=>values.reduce((sum,value)=>sum+value,0)/values.length;
  assert.equal(average(h1).toFixed(1),'444.8');
  assert.equal(average(h2).toFixed(1),'459.0');
  assert.equal(average(reported).toFixed(1),'451.9');
  assert.deepEqual(weeks[51].slice(1).map(scope=>scope[3]),[74,35,54,43,75,78,41,40]);
});

test('the annual people analysis and participation reports include the closed December weeks', async () => {
  const root = new URL('../public/church-2025-2026/', import.meta.url);
  const read = async name => JSON.parse(await readFile(new URL(name, root), 'utf8'));
  const people = await read('people.json');
  assert.deepEqual(people.through, ['2025-12-28', '2026-12-27']);
  for (const y of [0, 1]) {
    assert(people.people.some(row => row[6][y] === 52 && row[7][y] === 12));
  }
  for (const [j,slug] of ['sunday', 'small-groups', 'prayer'].entries()) {
    const report = await read(slug + '/data.json');
    assert.deepEqual(report.weeks, [52, 26, 26]);
    assert.equal(report.dates.at(-1), people.through[1]);
    assert.equal(report.weekly.length, 104);
    for (const g of report.groups.keys()) {
      const rows=people.people.filter(p=>!g||p[0]===g);
      for(const y of [0,1]){
        const stats=annualStats(rows,y,people.frequency);
        assert.equal(sum(stats.bands),stats.people);
        const parts=report.summary.slice(y,y?3:1).map(scopes=>scopes[g]);
        assert.equal(sum(parts.map(p=>sum(p.active)))-(y?report.overlap[g]:0),
          rows.filter(p=>p[4+y][j]).length);
        assert.equal(sum(parts.map(p=>sum(p.visits))),sum(rows.map(p=>p[4+y][j])));
      }
      for(const [p,period] of report.summary.entries()){
        const first=[0,52,78][p];
        for(const r of report.roles.keys()){
          const weeks=report.weekly.slice(first,first+report.weeks[p]).map(w=>w[g][r]);
          assert.equal(sum(weeks),period[g].visits[r]);
          assert(period[g].active[r]>=Math.max(...weeks)&&period[g].active[r]<=sum(weeks));
          if (!g) for(const key of ['visits','active']){
            assert.equal(period[0][key][r],sum(period.slice(1).map(row=>row[key][r])));
          }
        }
      }
    }
  }
});

test('each published week range counts exactly its inclusive endpoints and excludes inactive years', async () => {
  const {frequency}=JSON.parse(await readFile(new URL('../public/church-2025-2026/people.json',import.meta.url)));
  const rows=Array.from({length:53},(_,weeks)=>[1,'','',0,[weeks,0,0],[0,0,0],[weeks,0]]);
  const stats=annualStats(rows,0,frequency);
  assert.deepEqual(frequency.map(([label],i)=>[label,stats.bands[i]]),[
    ['40–52 週',13],['26–39 週',14],['12–25 週',14],['4–11 週',8],['1–3 週',3]
  ]);
  assert.equal(sum(stats.bands),52);
  assert.equal(sum(annualStats(rows,1,frequency).bands),0);
});

test('annual directory contains masked names, one scope and one change class per person', async ()=>{
  const d=JSON.parse(await readFile(new URL('../public/church-2025-2026/people.json',import.meta.url)));
  for(const [g,,name,k,before,after,weeks,months,note] of d.people){
    assert(g>=1&&g<=8&&/^.?O+.?$/u.test(name));
    const diff=sum(after)-sum(before);
    assert.equal(k,!sum(before)?0:!sum(after)?(note==='遷出'?6:5):diff>=10?1:diff<=-10?4:
      Math.min(...weeks)>=36&&Math.min(...months)>=10?2:3);
    for(const y of [0,1])assert(weeks[y]>=Math.max(...[before,after][y])&&weeks[y]<=52);
  }
  for(const period of d.excluded) for(const i of [0,1]){
    assert.equal(period[0][i],sum(period.slice(1).map(row=>row[i])));
  }
});
