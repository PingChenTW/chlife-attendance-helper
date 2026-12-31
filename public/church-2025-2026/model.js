export const colors=['#e4edf4','#f2e8ec','#e5efdd','#f8ebd8','#dceee9','#eee8f4','#f8edd0','#dfeaf2','#f4e1df','#e1eddb','#e9e5f1','#d7ecef'];
export function avg(values) {
 const known=values.filter(Number.isFinite);
 return known.length ? sum(known)/known.length : null;
}
export const sum=a=>a.reduce((s,v)=>s+v,0);
export const pct=(a,b)=>a?(b-a)*100/a:null;
export const sign=(n,d=0)=>n===0?(0).toFixed(d):(n>0?'+':'−')+Math.abs(n).toFixed(d);
export const percent=(a,b)=>a?sign(pct(a,b),1)+'%':(b?'2025 為零':'—');
export const total=(d,g,j,y)=>sum(d.weekly[y].map(r=>r[g][j]));
export const yearlyAverage=(d,g,j,y)=>avg(d.weekly[y].map(row=>row[g][j]));
export function periods(d,g,j,monthly) {
 if (!monthly) return d.dates[0].map((_,i)=>d.weekly.map(year=>year[i][g][j]));
 const months=[...new Set(d.dates.flat().map(date=>date.slice(5,7)))].sort();
 return months.map(month=>d.dates.map((dates,y)=>avg(
  dates.flatMap((date,i)=>date.slice(5,7)===month ? [d.weekly[y][i][g][j]] : [])
 )));
}
export function annualStats(rows, year, frequency) {
 const active=rows.filter(p=>p[6][year]>0);
 const visits=sum(active.map(p=>sum(p[4+year])));
 const bands=frequency.map(()=>0);
 for(const p of active) bands[frequency.findIndex(([,min])=>p[6][year]>=min)]++;
 return {people:active.length, visits, mean:active.length?visits/active.length:null, bands};
}
