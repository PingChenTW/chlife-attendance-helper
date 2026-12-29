const byId = id => document.getElementById(id);
const format = (value, digits = 1) => {
  if (value === null) return '無資料';
  const places = digits === 1 && Math.abs(value) > 0 && Math.abs(value) < 0.05 ? 2 : digits;
  return value.toLocaleString('zh-TW', {minimumFractionDigits: places, maximumFractionDigits: places});
};
const total = values => values.reduce((a, b) => a + b, 0);
const signed = value => (value > 0 ? '+' : value < 0 ? '−' : '') + format(Math.abs(value));
const change = (first, last, digits = 1, showUnit = false) => {
  const diff = last - first;
  const amount = (diff > 0 ? '+' : diff < 0 ? '−' : '') + format(Math.abs(diff), digits);
  const rate = first ? signed(100 * diff / first) + '%' : '基期無紀錄';
  return '<span class="' + (diff > 0 ? 'gain' : diff < 0 ? 'loss' : '') + '"><b>' + amount + (showUnit ? ' 人' : '') + '</b><small>' + (showUnit ? '（' + rate + '）' : rate) + '</small></span>';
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
  group.value = /^[0-8]$/.test(params.get('group')) ? params.get('group') : '0';
  ['全部身分', ...data.roles].forEach((label, i) => filter.add(new Option(label, String(i - 1))));
  const scopeLink = g => g ? '?group=' + g : './';

  function draw() {
    const g = Number(group.value), key = measure.value, weekly = key === 'visits';
    const digits = weekly ? 1 : 0;
    const unit = weekly ? '平均每週人數' : '各期出席人數';
    const get = (p, scope, role = -1) => {
      if (p === 0 && data.reported2025) {
        if (!weekly || role >= 0) return null;
        const known = data.reported2025.map(row => row[scope]).filter(Number.isFinite);
        return known.length ? total(known) / known.length : null;
      }
      const row = data.summary[p][scope][key];
      return (role < 0 ? total(row) : row[role]) / (weekly ? data.weeks[p] : 1);
    };
    const totals = data.periods.map((_, p) => get(p, g));
    byId('summary-title').textContent = data.groups[g] + ' · ' + unit;
    const recordedWeeks = periods.map(rows => rows.filter(row => total(row[g]) > 0).length);
    const periodNote = p => {
      if (p === 0 && data.reported2025) return weekly ? '週報 ' + data.reported2025.filter(row => Number.isFinite(row[g])).length + '／52 週' : '缺逐人名單';
      return '有點名 ' + recordedWeeks[p] + '／' + data.weeks[p] + ' 週';
    };
    byId('cards').innerHTML = totals.map((n, p) =>
      '<article class="period p' + p + '"><span>' + data.periods[p] + '</span><strong>' + format(n, digits) +
      (n === null ? '' : '<em> 人</em>') + '</strong><small>' + periodNote(p) + '</small></article>').join('');
    byId('trend').innerHTML = '2026 下半年較上半年 ' + change(totals[1], totals[2], digits, true);
    byId('interpretation').textContent = weekly
      ? '每週同一人同一項計一次，再取各期平均。'
      : '每期內至少出席一週的人，每人每期計一次。三期分別涵蓋 ' + data.weeks.join('、') + ' 週。';
    const chartMax = Math.max(1, ...data.roles.flatMap((_, r) => data.periods.map((_, p) => get(p, g, r))));
    byId('role-charts').innerHTML = data.roles.map((role, r) => {
      const counts = data.periods.map((_, p) => get(p, g, r));
      return '<article class="role"><h3>' + role + '</h3>' + counts.map((n, p) =>
        '<div class="bar-row"><span>' + ['2025 全年','26 上半年','26 下半年'][p] +
        '</span><i class="track"><i class="bar color' + p + '" style="width:' + (n / chartMax * 100) +
        '%"></i></i><span class="value"><b>' + format(n, digits) + '</b>' + (n === null ? '' : ' 人') + '<small>' +
        (n !== null && totals[p] ? '占 ' + format(100 * n / totals[p]) + '%' : '占比 —') +
        '</small></span></div>').join('') + '<div class="role-change">下半年比上半年 ' +
        change(counts[1], counts[2], digits, true) + '</div></article>';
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
}
openReport().catch(() => { byId('loading').textContent = '報表載入失敗，請重新整理，或下載上方的手機版 Excel。'; });
