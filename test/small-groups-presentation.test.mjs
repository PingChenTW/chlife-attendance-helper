import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderReport } from '../public/church-2025-2026/small-groups/report.js';

const root = new URL('../public/church-2025-2026/small-groups/', import.meta.url);
const snapshot = JSON.parse(await readFile(new URL('snapshot.json', root), 'utf8'));

test('all small-group pages load the snapshot and do not offer stale Excel downloads', async () => {
  for (const page of ['index.html', ...Array.from({ length: 8 }, (_, i) => `group-${i + 1}.html`)]) {
    const html = await readFile(new URL(page, root), 'utf8');
    assert.match(html, /id="report"/, page);
    assert.match(html, /一般小排三期比較/, page);
    assert.doesNotMatch(html, /小排與家聚會/, page);
    assert.match(html, /type="module" src="report\.js\?v=20261230-3"/, page);
    assert.match(html, /Excel 尚未更新/, page);
    assert.doesNotMatch(html, /出訪|受訪|with-visits|home-visits/, page);
    assert.doesNotMatch(html, /href="mobile-report[^"]*\.xlsx"/, page);
  }
  for (const page of ['with-visits.html', ...Array.from({ length: 8 }, (_, i) => `group-${i + 1}-with-visits.html`)]) {
    const html = await readFile(new URL(page, root), 'utf8');
    assert.match(html, /http-equiv="refresh"/, page);
    assert.doesNotMatch(html, /出訪|受訪|合併三項/, page);
  }
});

test('the public snapshot contains only small-group and deduplicated child metrics', () => {
  assert.deepEqual(snapshot.periods.map(p => p.last - p.first + 1), [52, 26, 26]);
  for (const period of snapshot.periods) {
    for (const group of period.groups) {
      assert.deepEqual(Object.keys(group.weekly).sort(), ['小排', '兒童兩項聯集'].sort());
      assert.deepEqual(Object.keys(group.roles), ['小排']);
      assert.equal(group.weekly['小排'].length, period.last - period.first + 1);
      assert.equal(group.weekly['兒童兩項聯集'].length, period.last - period.first + 1);
    }
    for (let week = 0; week <= period.last - period.first; week++) {
      for (const key of Object.keys(period.groups[0].weekly)) {
        assert.equal(period.groups[0].weekly[key][week],
          period.groups.slice(1).reduce((sum, group) => sum + group.weekly[key][week], 0));
      }
      for (const group of period.groups) {
        assert.equal(group.weekly['小排'][week],
          Object.values(group.roles['小排']).reduce((sum, values) => sum + values[week], 0));
      }
    }
  }
});

test('every scope renders only general small groups with collapsed child details and correct group links', () => {
  for (let group = 0; group <= 8; group++) {
    const html = renderReport(snapshot, group);
    assert.match(html, /<details class="report-details"><summary>查看身分與兒童細項<\/summary>/);
    assert.match(html, /身分未確認者不列入/);
    assert.match(html, /id="students"/);
    assert.match(html, /第 53 週/);
    assert.doesNotMatch(html, /出訪|受訪|合併|人次/);
    if (!group) {
      assert.match(html, /id="all-groups"/);
      assert.match(html, /下比上<br>人數／%/);
      for (let i = 1; i <= 8; i++) assert.ok(html.includes(`href="group-${i}.html"`));
    } else {
      assert.doesNotMatch(html, /id="all-groups"/);
    }
  }
});
