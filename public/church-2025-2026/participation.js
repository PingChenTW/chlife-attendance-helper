const byId = id => document.getElementById(id);
const format = (value, digits = 1) => {
  if (value === null) return '無資料';
  const places = digits === 1 && Math.abs(value) > 0 && Math.abs(value) < 0.05 ? 2 : digits;
  return value.toLocaleString('zh-TW', {minimumFractionDigits: places, maximumFractionDigits: places});
};
const total = values => values.reduce((a, b) => a + b, 0);
const avg = values => format(total(values)/values.length);
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + format(Math.abs(value));
const change = (first, last, digits = 1, unit = '') => {
  const diff = last - first;
  const amount = (diff > 0 ? '+' : diff < 0 ? '−' : '') + format(Math.abs(diff), digits);
  const rate = first ? signed(100 * diff / first) + '%' : '基期無紀錄';
  return '<span class="' + (diff > 0 ? 'gain' : diff < 0 ? 'loss' : '') + '"><b>' + amount + unit + '</b><small>' + (unit ? '（' + rate + '）' : rate) + '</small></span>';
};

async function openReport() {
  const response = await fetch('./data.json' + new URL(document.currentScript.src).search);
  if (!response.ok) throw Error('Report unavailable');
  const data = await response.json();
  const periods = [];
  let firstWeek = 0;
  for (const count of data.weeks) {
    periods.push(data.weekly.slice(firstWeek, firstWeek + count));
    firstWeek += count;
  }
  const params = new URLSearchParams(location.search);
  const group = byId('scope');
  const measure = byId('measure');
  const filter = byId('group-role');
  data.groups.forEach((label, i) => group.add(new Option(label, String(i))));
  const fixedGroup = location.pathname.match(/group-([1-8])\.html$/);
  group.value = fixedGroup ? fixedGroup[1] : /^[0-8]$/.test(params.get('group')) ? params.get('group') : '0';
  ['全部身分', ...data.roles].forEach((label, i) => filter.add(new Option(label, String(i - 1))));
  const scopeLink = g => !g ? './' : data.childWeekly ? 'group-' + g + '.html' : '?group=' + g;

  function draw() {
    const g = Number(group.value), weekly = measure.value === 'weekly';
    const key = weekly ? 'visits' : measure.value;
    const digits = weekly ? 1 : 0;
    const unit = measure.selectedOptions[0].text;
    const suffix = measure.value === 'visits' ? ' 人次' : ' 人';
    byId('difference').textContent = '下比上（' + suffix.trim() + '／%）';
    byId('home').href = '../' + (g ? '?group=' + g : '') + '#meeting-reports';
    byId('download').href = 'mobile-report' + (data.childWeekly && g ? '-' + g : '') + '.xlsx?v=annual3';
    const get = (p, scope, role = -1) => {
      const row = data.summary[p][scope][key];
      return (role < 0 ? total(row) : row[role]) / (weekly ? data.weeks[p] : 1);
    };
    const totals = data.periods.map((_, p) => get(p, g));
    byId('summary-title').textContent = data.groups[g] + ' · ' + unit;
    const recordedWeeks = periods.map(rows => rows.filter(row => total(row[g]) > 0).length);
    const periodNote = p => {
      return '有出席 ' + recordedWeeks[p] + '／' + data.weeks[p] + ' 週';
    };
    byId('cards').innerHTML = totals.map((n, p) =>
      '<article class="period p' + p + '"><span>' + data.periods[p] + '</span><strong>' + format(n, digits) +
      '<em>' + suffix + '</em></strong><small>' + periodNote(p) + '</small></article>').join('');
    byId('trend').innerHTML = '2026 下半年較上半年 ' + change(totals[1], totals[2], digits, suffix);
    byId('interpretation').textContent = weekly
      ? '具名出席人次除以各期週數。比較全年與半年，建議使用週平均。'
      : key === 'active' ? `每期每人只計一次。2026 上下半年皆出席 ${format(data.overlap[g],0)} 人，全年去重 ${format(totals[1]+totals[2]-data.overlap[g],0)} 人。`
      : `同人同週同項計一次，跨週累計。2026 全年 ${format(totals[1]+totals[2],0)} 人次。`;
    const chartMax = Math.max(1, ...data.roles.flatMap((_, r) => data.periods.map((_, p) => get(p, g, r))));
    byId('role-charts').innerHTML = data.roles.map((role, r) => {
      const counts = data.periods.map((_, p) => get(p, g, r));
      return '<article class="role"><h3>' + role + '</h3>' + counts.map((n, p) =>
        '<div class="bar-row"><span>' + ['2025 全年','26 上半年','26 下半年'][p] +
        '</span><i class="track"><i class="bar color' + p + '" style="width:' + (n / chartMax * 100) +
        '%"></i></i><span class="value"><b>' + format(n, digits) + '</b>' + suffix + '<small>' +
        (n !== null && totals[p] ? '占 ' + format(100 * n / totals[p]) + '%' : '占比 —') +
        '</small></span></div>').join('') + '<div class="role-change">下半年比上半年 ' +
        change(counts[1], counts[2], digits, suffix) + '</div></article>';
    }).join('');
    const r = Number(filter.value);
    const scopeRow = id => {
      const values = data.periods.map((_, p) => get(p, id, r));
      const label = id === g ? '<strong>' + data.groups[id] + '</strong>' : '<a href="' + scopeLink(id) + '">' + data.groups[id] + '</a>';
      return '<tr><th scope="row">' + label + '</th>' + values.map(x => '<td>' + format(x, digits) + '</td>').join('') +
        '<td>' + change(values[1], values[2], digits) + '</td></tr>';
    };
    byId('group-caption').textContent = (r < 0 ? '全部身分' : data.roles[r]) + ' · ' + unit;
    byId('group-body').innerHTML = data.groups.slice(1).map((_, i) => scopeRow(i + 1)).join('');
    byId('group-foot').innerHTML = scopeRow(0);
    if(data.childWeekly) {
      const child = id => [0,52,78].map((start,p)=>avg(data.childWeekly.slice(start,start+data.weeks[p]).map(w=>w[id])));
      byId('child').textContent = data.groups[g]+'兒童平均每週人數（三期依序）：'+child(g).join('、')+' 人。';
      byId('child-body').innerHTML = data.groups.map((label,id)=>`<tr><th>${label}</th>${child(id).map(v=>`<td>${v}</td>`).join('')}</tr>`).join('');
    }
    const series = [0,1].map(y=>data.weekly.slice(y*52,y*52+52).map(w=>total(w[g])));
    byId('monthly').innerHTML = Array.from({length:14},(_,i)=>{
      const values = series.map((year,y)=>avg(year.filter((_,w)=>i<12 ?
        +data.dates[52*y+w].slice(5,7)===i+1 : Math.floor(w/26)===i-12)));
      return `<tr><th>${i<12?i+1+' 月':i===12?'上半年':'下半年'}</th><td>${values[0]}</td><td>${values[1]}</td></tr>`;
    }).join('');
  }
  group.addEventListener('change', () => {
    history.replaceState(null, '', scopeLink(Number(group.value)) + location.hash);
    draw();
  });
  measure.addEventListener('change', draw);
  filter.addEventListener('change', draw);
  draw();
  byId('loading').hidden = true;
  byId('report').hidden = false;
  const anchor = document.getElementById(location.hash.slice(1));
  if(anchor){
    const details=anchor.closest('details');
    if(details)details.open=true;
    anchor.scrollIntoView();
  }
}
openReport().catch(error => {
  console.error('Participation report failed',error);
  byId('loading').textContent = '報表載入失敗，請重新整理，或下載上方的手機版 Excel。';
});
