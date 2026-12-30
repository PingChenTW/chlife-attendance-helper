const periods = ['2025 全年', '2026 上半年', '2026 下半年'];
const names = ['全召會', ...Array.from('一二三四五六七八', n => `第${n}大組`)];
const roleNames = ['青職', '青少年', '大學', '社區', '年長', '未註明'];
const metricNames = {
  小排: '一般小排', 出訪: '家聚會出訪', 受訪: '家聚會受訪',
  合併: '三項同週去重', 只有家聚會: '當週只有家聚會',
  三項人次: '三項相加（人次）', 兒童兩項聯集: '至少參加一項'
};

const total = values => values.reduce((a, b) => a + b, 0);
const mean = values => total(values) / values.length;
const number = value => value.toLocaleString('zh-TW', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const change = (a, b) => a === 0 ? '基期為零' : `${b >= a ? '+' : '−'}${number(Math.abs(b - a))} 人（${b >= a ? '+' : '−'}${number(Math.abs((b - a) / a * 100))}%）`;

function route(group, combined) {
  if (!group) return combined ? 'with-visits.html' : 'index.html';
  return `group-${group}${combined ? '-with-visits' : ''}.html`;
}

function values(snapshot, group, metric) {
  return snapshot.periods.map(period => mean(period.groups[group].weekly[metric]));
}

function row(label, numbers, compare = false) {
  const difference = numbers[2] - numbers[1];
  const sign = difference >= 0 ? '+' : '−';
  const ratio = numbers[1] === 0 ? '基期為零' : `${sign}${number(Math.abs(difference / numbers[1] * 100))}%`;
  const extra = compare ? `<td>${sign}${number(Math.abs(difference))}<small>${ratio}</small></td>` : '';
  return `<tr><th scope="row">${label}</th>${numbers.map(n => `<td>${number(n)}</td>`).join('')}${extra}</tr>`;
}

function table(caption, rows, compare = false) {
  return `<div class="table-wrap"><table><caption>${caption}</caption><thead><tr><th scope="col">項目</th>${periods.map(p => `<th scope="col">${p}</th>`).join('')}${compare ? '<th scope="col">下比上<br>人數／%</th>' : ''}</tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

function groupTable(snapshot, metric, label, combined) {
  const rows = names.slice(1).map((name, i) =>
    row(`<a href="${route(i + 1, combined)}">${name}</a>`, values(snapshot, i + 1, metric), true)
  );
  const unassigned = values(snapshot, 9, metric);
  if (unassigned.some(Boolean)) rows.push(row('未分大組', unassigned, true));
  rows.push(row('全召會', values(snapshot, 0, metric), true));
  return `<div class="metric-panel">${table(label, rows, true)}</div>`;
}

function groupRoleTable(snapshot, mode, role, combined) {
  const rows = names.slice(1).map((name, i) => row(
    `<a href="${route(i + 1, combined)}">${name}</a>`,
    snapshot.periods.map(p => mean(p.groups[i + 1].roles[mode][role])), true
  ));
  const unassigned = snapshot.periods.map(p => mean(p.groups[9].roles[mode][role]));
  if (unassigned.some(Boolean)) rows.push(row('未分大組', unassigned, true));
  rows.push(row('全召會', snapshot.periods.map(p => mean(p.groups[0].roles[mode][role])), true));
  return `<div class="metric-panel">${table(`${role} · 平均每週人數`, rows, true)}</div>`;
}

function roleTable(snapshot, group, mode) {
  return table('各身分 · 平均每週人數', roleNames.map(role => row(
    role,
    snapshot.periods.map(p => mean(p.groups[group].roles[mode][role]))
  )));
}

function card(title, data, max = Math.max(...data, 1)) {
  return `<article><h3>${title}</h3>${data.map((v, i) =>
    `<div class="line"><span>${periods[i]}</span><div class="track"><i style="width:${(100 * v / max).toFixed(2)}%"></i></div><b>${number(v)}</b></div>`
  ).join('')}<div class="change">下半年比上半年 ${change(data[1], data[2])}</div></article>`;
}

function monthly(snapshot, group, metric) {
  const byMonth = Array.from({ length: 12 }, () => [[], []]);
  for (const period of snapshot.periods) {
    const jan4 = new Date(Date.UTC(period.year, 0, 4));
    const firstMonday = new Date(jan4.getTime() - ((jan4.getUTCDay() + 6) % 7) * 86400000);
    period.groups[group].weekly[metric].forEach((value, i) => {
      const sunday = new Date(firstMonday.getTime() + ((period.first + i - 1) * 7 + 6) * 86400000);
      if (sunday.getUTCFullYear() === period.year) byMonth[sunday.getUTCMonth()][period.year - 2025].push(value);
    });
  }
  const rows = byMonth.map(([old, current], i) => {
    if (!old.length || !current.length) throw new Error('Monthly data is incomplete');
    return `<tr><th scope="row">${i + 1} 月</th><td>${number(mean(old))}</td><td>${number(mean(current))}</td></tr>`;
  });
  return `<div class="table-wrap"><table><thead><tr><th scope="col">月份</th><th scope="col">2025</th><th scope="col">2026</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`;
}

export function renderReport(snapshot, group, combined) {
  if (!Number.isInteger(group) || group < 0 || group > 8 ||
      snapshot.periods.length !== 3 ||
      snapshot.periods.some((p, i) => p.groups.length !== 10 || p.last - p.first + 1 !== [52, 26, 26][i])) {
    throw new Error('Invalid small-group snapshot');
  }
  const mode = combined ? '合併' : '小排';
  const label = combined ? '小排＋出訪＋受訪' : '只算一般小排';
  const averages = values(snapshot, group, mode);
  const coverage = ['小排', '只有家聚會', '合併', '三項人次'].map(k => row(metricNames[k], values(snapshot, group, k)));
  const visits = ['小排', '出訪', '受訪'].map(k => row(metricNames[k], values(snapshot, group, k)));
  const child = values(snapshot, group, '兒童兩項聯集');
  const old = snapshot.periods[0].groups[group].weekly[mode];
  const matched = [[mean(old.slice(0, 26)), averages[1]], [mean(old.slice(26)), averages[2]]];
  const active = snapshot.periods.map(p => p.groups[group].active[mode]);
  const roleData = ['青少年', '大學', '青職', '社區', '年長'].map(role =>
    [role, snapshot.periods.map(p => mean(p.groups[group].roles[mode][role]))]
  );
  const roleMax = Math.max(1, ...roleData.flatMap(([, data]) => data));
  const roleCards = roleData.map(([role, data]) => card(role, data, roleMax)).join('');
  const groupComparison = group ? '' : `<section id="all-groups"><h2>全召會統計表｜八個大組</h2><p>平均每週人數，按各期最後大組歸類。</p><div class="compare-box">${groupTable(snapshot, mode, label, combined)}<details class="metric-details"><summary>查看各組身分與兒童細項</summary>${roleNames.map(role => groupRoleTable(snapshot, mode, role, combined)).join('')}${groupTable(snapshot, '兒童兩項聯集', '兒童（至少參加一項，同週去重）', combined)}</details></div></section>`;
  return `<section id="home-visits" class="mode"><form action="${route(group, !combined)}#home-visits"><div><span>小排統計範圍</span><h2>${label}</h2></div><button id="scope-toggle" type="submit">${combined ? '切回只算小排' : '計入出訪＋受訪'}</button></form><p>同姓名視為同一人，同週參加多項只計一次；按各期最後大組歸類。</p></section>
${groupComparison}
<section id="coverage"><h2>計入家聚會，多涵蓋多少人？</h2><div class="box">${table('每週平均', coverage)}<p class="meta">「三項相加」是人次，其餘為同週不重複人數。</p></div><details><summary>查看小排、出訪、受訪各項人次</summary>${table('逐項每週平均', visits)}</details></section>
<section><h2>${names[group]}${label}，每週有多少人？</h2><article class="hero"><p>2026 下半年平均每週 <strong>${number(averages[2])} 人</strong>，比上半年 ${change(averages[1], averages[2])}。</p></article><div class="grid">${card(`${names[group]}合計`, averages)}</div>
<details class="report-details"><summary>查看身分與兒童細項</summary><p>依各期名冊身分分類；缺少或無法確認的身分列為未註明。兒童另見下方，各身分圖共用相同刻度。</p><div id="students" class="grid">${roleCards}</div><details><summary>查看全部身分人數</summary>${roleTable(snapshot, group, mode)}</details><div class="child-summary"><h3>兒童（不重複人數）</h3>${table('名冊兒童 · 平均每週人數', [row('至少參加一項', child)])}</div><p class="meta">兒童以各期名冊可確認為學齡前或國小者計算，一般小排或兒童排同週只計一次；身分未確認者不列入。</p></details></section>
<section><h2>跟 2025 相同週次相比</h2><div class="box"><div class="table-wrap"><table><thead><tr><th scope="col">期間</th><th scope="col">2025</th><th scope="col">2026</th><th scope="col">增減</th></tr></thead><tbody>${matched.map((v, i) => `<tr><th scope="row">${i ? '下半年' : '上半年'}</th><td>${number(v[0])}</td><td>${number(v[1])}</td><td>${change(v[0], v[1])}</td></tr>`).join('')}</tbody></table></div></div></section>
<details><summary>查看${label}的逐月變化</summary><p>依主日日期歸月，顯示平均每週人數。</p>${monthly(snapshot, group, mode)}</details>
<section><h2>這段期間有多少不同的人來過？</h2><details><summary>查看至少出席一次的人數</summary>${table('各期同姓名計一人', [row(label, active)])}</details></section>
<footer>資料截至 2026/12/27；2025 全年 52 週，2026 上、下半年各 26 週。2026 年第 53 週的主日為 2027/1/3，不列入。增減按未四捨五入的數值計算。此頁使用逐人點名彙總，與正式週報口徑不同。</footer>`;
}

async function initialize() {
  const target = document.getElementById('report');
  if (!target) return;
  try {
    const match = location.pathname.match(/group-([1-8])(-with-visits)?\.html$/);
    const group = match ? Number(match[1]) : 0;
    const combined = match ? Boolean(match[2]) : location.pathname.endsWith('with-visits.html');
    const response = await fetch('snapshot.json?v=20261230-2');
    if (!response.ok) throw new Error(`Snapshot HTTP ${response.status}`);
    target.innerHTML = renderReport(await response.json(), group, combined);
    if (location.hash) {
      const anchor = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (anchor) {
        for (let parent = anchor.parentElement; parent; parent = parent.parentElement) {
          if (parent.tagName === 'DETAILS') parent.open = true;
        }
        anchor.scrollIntoView();
      }
    }
  } catch (error) {
    console.error('Small-group report failed to load', error);
    target.innerHTML = '<div class="box" role="alert">報表資料讀取失敗，請重新整理後再試。</div>';
  }
}

if (typeof document !== 'undefined') initialize();
