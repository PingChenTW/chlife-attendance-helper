export const metrics = [
  ['sunday', '主日'], ['prayer', '禱告'], ['morning', '晨興'], ['home', '家聚會'],
  ['smallGroup', '小排'], ['gospel', '福音出訪'], ['lifeStudy', '生命讀經'], ['baptism', '受浸人數']
];

function rowValue(fields, row, metric) {
  const read = field => row?.[fields.indexOf(field)] ?? null;
  if (metric !== 'home') return read(metric);
  const out = read('homeOut'), incoming = read('homeIn');
  return out === null || incoming === null ? null : out + incoming;
}

export function weeklyValue(source, week, group, metric) {
  const totals=source.aggregateOnly?.[metric];
  if (totals && week?.date.startsWith(totals.year+'-')) return totals.weeks[week.date]?.[group] ?? null;
  return rowValue(source.fields,week?.rows[group],metric);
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

export function summarize(series, metric, churchSundayPeriod, monthsToShow = [9,10,11,12]) {
  let kept = series;
  let excluded = [];
  if (metric === 'sunday' && churchSundayPeriod) {
    const keptDates=new Set(churchSundayPeriod.kept.map(w=>w.date));
    kept=series.filter(w=>keptDates.has(w.date));
    excluded=churchSundayPeriod.excluded;
  } else if (metric === 'sunday') {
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
  const months = monthsToShow.map(month => {
    const weeks = kept.filter(w => Number(w.date.slice(5,7)) === month);
    return {value:aggregate(weeks), count:weeks.length};
  });
  return {value:aggregate(kept), count:kept.length, compared:series.length, months, excluded, kept};
}

export function districtValues(district,fields,metric,periods) {
  if (metric==='core') return district.core;
  return periods.map(({kept})=>{
    const rows=kept.map(({date})=>district.weeks[date]).filter(Boolean);
    if (!rows.length) return null;
    const values=rows.map(row=>rowValue(fields,row,metric));
    if (values.includes(null)) return null;
    const total=values.reduce((sum,n)=>sum+n,0);
    return metric==='baptism' ? total : total/kept.length;
  });
}

export function agePeriod(fields,ages,group,metric,period,aggregateOnly=false) {
  const divisor=metric==='baptism'?1:period.count;
  function summarizeBand(age,field) {
    const visits=aggregateOnly?[]:period.kept.map(w=>rowValue(fields,ages.weeks[w.date]?.[group]?.[age],field));
    if (!visits.length || visits.includes(null)) return {value:null,display:null,frequency:null};
    const frequency=visits.reduce((n,v)=>n+v,0);
    const value=frequency/divisor;
    return {value,display:value,frequency};
  }
  const bands=ages.roles.map((role,age)=>{
    const band=summarizeBand(age,metric);
    if (metric==='sunday' && role==='兒童') {
      band.excludedChildren=summarizeBand(age,'childrenSundaySeparate').value;
    }
    if (metric==='sunday' && role==='青少年') {
      const snapshot=ages.derongSunday?.find(({dates})=>
        dates.length===period.count && period.kept.every(w=>dates.includes(w.date)));
      const visits=snapshot?.visits[group];
      band.derongVisits=band.frequency!==null && Number.isInteger(visits) && visits>=0 && visits<=band.frequency
        ? visits : null;
    }
    return band;
  });
  // Allocate whole tenths using integer remainders so the visible bars add to the card.
  if (divisor>1 && bands.every(b=>b.value!==null)) {
    const tenths=bands.map(b=>Math.floor(b.frequency*10/divisor));
    const remainder=Math.round(period.value*10)-tenths.reduce((n,v)=>n+v,0);
    const ranked=bands.map((b,i)=>({i,fraction:b.frequency*10%divisor}))
      .sort((a,b)=>b.fraction-a.fraction || a.i-b.i);
    for (const {i} of ranked.slice(0,remainder)) tenths[i]++;
    bands.forEach((band,i)=>{band.display=tenths[i]/10;});
  }
  return {total:period.value,bands};
}

export function change(a, b) {
  if (a === null || b === null) return {delta:null, rate:null};
  const delta = b-a;
  return {delta, rate:a ? 100*delta/a : null};
}
