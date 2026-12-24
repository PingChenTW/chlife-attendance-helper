export const metrics = [
  ['sunday', '主日'], ['prayer', '禱告'], ['morning', '晨興'], ['home', '家聚會'],
  ['smallGroup', '小排'], ['gospel', '福音出訪'], ['lifeStudy', '生命讀經'], ['baptism', '受浸人數']
];

export function weeklyValue(source, week, group, metric) {
  const read = field => week?.rows[group]?.[source.fields.indexOf(field)] ?? null;
  if (metric !== 'home') return read(metric);
  const out = read('homeOut'), incoming = read('homeIn');
  return out === null || incoming === null ? null : out + incoming;
}

export function pairWeeks(source, group, metric) {
  const result = [[], []];
  const newer = new Map(source.weeks.filter(w => w.date.startsWith('2026')).map(w => [w.week, w]));
  for (const a of source.weeks.filter(w => w.date.startsWith('2025'))) {
    const b = newer.get(a.week);
    const x = weeklyValue(source, a, group, metric), y = weeklyValue(source, b, group, metric);
    if (x === null || y === null) continue;
    result[0].push({date:a.date, value:x});
    result[1].push({date:b.date, value:y});
  }
  return result;
}

export function summarize(series, metric) {
  let kept = series;
  let excluded = [];
  if (metric === 'sunday') {
    const ranked = [...series].sort((a,b) => a.value - b.value || a.date.localeCompare(b.date));
    if (ranked.length > 4) {
      excluded = [...ranked.slice(0,2).map(x => ({...x, kind:'最低'})),
        ...ranked.slice(-2).map(x => ({...x, kind:'最高'}))];
      kept = ranked.slice(2,-2);
    } else {
      kept = [];
    }
  }
  const aggregate = weeks => {
    if (!weeks.length) return null;
    const sum = weeks.reduce((n,w) => n + w.value, 0);
    return metric === 'baptism' ? sum : sum / weeks.length;
  };
  const months = ['09','10','11','12'].map(month => {
    const weeks = kept.filter(w => w.date.slice(5,7) === month);
    return {value:aggregate(weeks), count:weeks.length};
  });
  return {value:aggregate(kept), count:kept.length, compared:series.length, months, excluded};
}

export function change(a, b) {
  if (a === null || b === null) return {delta:null, rate:null};
  const delta = b-a;
  return {delta, rate:a ? 100*delta/a : null};
}
