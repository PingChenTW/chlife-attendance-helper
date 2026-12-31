import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const root = new URL('../public/church-2025-2026/small-groups/', import.meta.url);
const snapshot = JSON.parse(await readFile(new URL('data.json', root), 'utf8'));

test('small-group entries offer current scope downloads and keep child details separate', async () => {
  for (let g=0;g<=8;g++) {
    const html = await readFile(new URL(g?`group-${g}.html`:'index.html',root),'utf8');
    assert.match(html,/一般小排三期比較/);
    assert.match(html,/<details><summary>查看身分與兒童細項/);
    assert.match(html,/id="students"/);
    assert.match(html,/id="all-groups"/);
    assert.doesNotMatch(html,/出訪|受訪|with-visits|Excel 尚未更新/);
    const link=html.match(/id="download" href="([^"?]+)/)[1];
    assert.equal(link,`mobile-report${g?'-'+g:''}.xlsx`);
    const redirect=await readFile(new URL((g?`group-${g}-`:'')+'with-visits.html',root),'utf8');
    assert.match(redirect,/http-equiv="refresh"/);
    assert.doesNotMatch(redirect,/出訪|受訪|合併三項/);
  }
});

test('weekly child union reconciles across groups and covers children attending general groups',()=>{
  const index=snapshot.roles.indexOf('兒童');
  assert.equal(snapshot.childWeekly.length,104);
  for(const [i,counts] of snapshot.childWeekly.entries()){
    assert.equal(counts[0],counts.slice(1).reduce((s,n)=>s+n,0));
    for(const [g,n] of counts.entries())assert(n>=snapshot.weekly[i][g][index]);
  }
});
