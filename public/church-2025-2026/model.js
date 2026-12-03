export const colors=['#e4edf4','#f2e8ec','#e5efdd','#f8ebd8','#dceee9','#eee8f4','#f8edd0','#dfeaf2','#f4e1df','#e1eddb','#e9e5f1'];
export const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
export const sum=a=>a.reduce((s,v)=>s+v,0);
export const pct=(a,b)=>a?(b-a)*100/a:null;
export const sign=(n,d=0)=>n===0?(0).toFixed(d):(n>0?'+':'−')+Math.abs(n).toFixed(d);
export const percent=(a,b)=>a?sign(pct(a,b),1)+'%':(b?'2025 為零':'—');
export const total=(d,g,j,y)=>sum(d.weekly[y].map(r=>r[g][j]));
export const yearlyAverage=(d,g,j,y)=>total(d,g,j,y)/d.weekly[y].length;
export function periods(d,g,j,monthly){
 const length=monthly?11:48;
 return Array.from({length},(_,i)=>{const selected=d.dates.map(dates=>dates.map((s,k)=>[+s.slice(5,7),k]).filter(([m,k])=>monthly?m===i+1:k===i).map(v=>v[1]));return selected.map((ix,y)=>avg(ix.map(k=>d.weekly[y][k][g][j])));});
}
export function personalLine(label,a,b){return label+' '+b+' 次（'+sign(b-a)+' 次，'+percent(a,b)+'）'}
export function reason(p,names){
 const [,,,cat,a,b,weeks,months,note]=p;
 if(cat===4)return '兩年各出席 '+weeks.join('、')+' 週，涵蓋 '+months.join('、')+' 個月';
 if(cat===0)return '2025 同期三項皆為零，2026 出席 '+weeks[1]+' 週';
 if(cat===1)return '2025 同期出席 '+weeks[0]+' 週，2026 同期三項皆為零';
 const parts=a.map((v,i)=>[names[i],b[i]-v]).filter(v=>v[1]!==0).sort((a,b)=>Math.abs(b[1])-Math.abs(a[1])).map(([n,v])=>n+' '+sign(v)+' 次');
 if(cat===5)parts.push('出席週數 '+sign(weeks[1]-weeks[0])+' 週');
 return parts.join('、')||'兩年各類聚會次數相同';
}
