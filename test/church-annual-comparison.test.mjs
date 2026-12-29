import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { periods, yearlyAverage } from '../public/church-2025-2026/model.js';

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
        row.forEach((n,m)=> m===3 && year===0 && w===3 ? assert.equal(n,null) : assert(Number.isInteger(n)&&n>=0));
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
