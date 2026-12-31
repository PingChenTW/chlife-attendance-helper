import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pairWeeks, summarize} from '../public/sep-dec-2025-2026/model.js';
import {coreThreshold, coreCategory} from '../public/sep-dec-2025-2026/core.js';

const base=new URL('../public/church-2025-2026/',import.meta.url);
const report=JSON.parse(await readFile(new URL('nine-items/data.json',base),'utf8'));
const reference=JSON.parse(await readFile(new URL('summary.json',base),'utf8'));

test('annual Sunday retains all 52 official weeks for the church and eight groups',()=>{
  for (let g=0;g<9;g++) {
    const pair=pairWeeks(report,g,'sunday');
    for (const [y,weeks] of pair.entries()) {
      assert.deepEqual(weeks.map(w=>w.date),reference.dates[y]);
      assert.deepEqual(weeks.map(w=>w.value),reference.weekly[y].map(w=>w[g][0]));
      const result=summarize(weeks,'average',undefined,Array.from({length:12},(_,i)=>i+1));
      assert.equal(result.count,52);
      assert.equal(result.months.length,12);
      assert.equal(result.excluded.length,0);
    }
  }
});

test('annual datasets distinguish partial attendance from zero and preserve masked records',()=>{
  for (const metric of ['morning','gospel']) {
    const pair=pairWeeks(report,0,metric);
    assert(pair[0].length>=17 && pair[0].length<52);
    assert.equal(pair[0].length,pair[1].length);
  }
  const reading=pairWeeks(report,0,'lifeStudy');
  assert.equal(reading[0].length,51);
  assert(!reading[0].some(w=>w.date==='2025-01-26'));
  for (const p of [...Object.values(report.rosters).flat(),...report.core.people]) {
    assert.match(p.name,/^(?:[^\d○]○+(?:[^\d○])?|○)$/u);
    assert(p.group>=1&&p.group<=8);
  }
});

test('annual core displays each qualifying person once in totals by group and age',()=>{
  assert.equal(coreThreshold(report.core.weeks.length),110);
  const counts=Array.from({length:9},()=>[0,0]);
  for (const p of report.core.people) {
    const kind=coreCategory(...p.counts,110);
    assert(kind>=0);
    for (const g of [0,p.group]) {
      counts[g][0]+=Number(kind!==0);
      counts[g][1]+=Number(kind!==2);
    }
  }
  for (let g=0;g<9;g++) {
    assert.deepEqual(counts[g],report.distributions.core.map(year=>year[g].reduce((a,b)=>a+b,0)));
  }
});
