import test from 'node:test';
import assert from 'node:assert/strict';
import { pairWeeks, summarize, change } from '../public/sep-dec-2025-2026/model.js';
import { coreCategory, coreThreshold } from '../public/sep-dec-2025-2026/core.js';
import { selectedItems } from '../public/sep-dec-2025-2026/profiles.js';

const series = values => values.map((value, i) => ({ date: '2026-11-' + String(i + 1).padStart(2, '0'), value }));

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

test('Sunday removes four distinct weeks even with ties and uses retained weeks for month averages', () => {
  const result = summarize(series([8, 8, 8, 8, 20, 20]), 'sunday');
  assert.deepEqual(result.excluded.map(x => x.date.slice(-2)), ['01', '02', '05', '06']);
  assert.equal(result.value, 8);
  assert.deepEqual(result.months[2], { value: 8, count: 2 });
  assert.equal(summarize(series([4, 4, 4, 4]), 'sunday').value, null);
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
