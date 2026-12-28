const ns = 'http://www.w3.org/2000/svg';
function svgNode(tag, attributes, text) {
  const node = document.createElementNS(ns,tag);
  for (const [name,value] of Object.entries(attributes)) node.setAttribute(name,value);
  if (text !== undefined) node.textContent = text;
  return node;
}

function verticalScale(values) {
  const min = values.length ? Math.min(...values) : 0;
  const max = values.length ? Math.max(...values) : 1;
  const target = Math.max(1,(max-min)/4);
  const power = 10 ** Math.floor(Math.log10(target));
  const step = power * [1,2,5,10].find(n => n*power >= target);
  const low = Math.max(0,Math.floor(min/step)*step - (min === max ? step : 0));
  const high = Math.max(low+step,Math.ceil(max/step)*step);
  return {low,high,step};
}

export function createTrend(container, picker, valuesBox) {
  let weeks = [], unit, title;
  function draw() {
    const width = container.clientWidth;
    if (!width || !weeks.length) return;
    const left = 46, right = width-12, top = 32, bottom = 187;
    const first = weeks[0].week, last = weeks.at(-1).week;
    const scale = verticalScale(weeks.flatMap(w => w.samples.map(s => s.value)).filter(Number.isFinite));
    const spacing = (right-left)/Math.max(1,last-first);
    const x = week => left + (week-first)*spacing;
    const y = value => bottom - (value-scale.low)/(scale.high-scale.low)*(bottom-top);
    const svg = svgNode('svg',{viewBox:'0 0 '+width+' 218',role:'img','aria-label':title+'逐週折線圖。下方可選週次查看兩年數字。'});
    const add = (tag,attrs,text) => svg.append(svgNode(tag,attrs,text));

    for (let i=0; i<weeks.length;) {
      const month = Number(weeks[i].samples[0].date.slice(5,7));
      let end=i+1;
      while (end<weeks.length && Number(weeks[end].samples[0].date.slice(5,7))===month) end++;
      const startX=Math.max(left,x(weeks[i].week)-spacing/2);
      const endX=Math.min(right,x(weeks[end-1].week)+spacing/2);
      add('rect',{x:startX,y:top-23,width:endX-startX,height:bottom-top+23,class:'trend-month m'+((month-1)%4)});
      if (endX-startX>=22 || month%2===1) add('text',{x:(startX+endX)/2,y:top-8,'text-anchor':'middle'},month+'月');
      i=end;
    }
    for (let tick=scale.low; tick<=scale.high; tick+=scale.step) {
      add('line',{x1:left,x2:right,y1:y(tick),y2:y(tick),class:'gridline'});
      add('text',{x:left-6,y:y(tick)+4,'text-anchor':'end'},tick.toLocaleString('zh-TW'));
    }
    add('text',{x:left-6,y:top-10,'text-anchor':'end'},unit);
    const stride = Math.max(1,Math.ceil(26/spacing));
    weeks.forEach(({week}) => {
      if ((week-first)%stride === 0 || week === last && (week-first)%stride*spacing >= 23)
        add('text',{x:x(week),y:bottom+19,'text-anchor':'middle'},week);
    });
    add('text',{x:left-6,y:bottom+19,'text-anchor':'end'},'週次');
    const chosen = Number(picker.value);
    add('line',{x1:x(chosen),x2:x(chosen),y1:top,y2:bottom,class:'week-cursor'});

    for (const year of [0,1]) {
      const series = svgNode('g',{class:'trend-series year-'+year});
      let path = '', previous;
      for (const {week,samples} of weeks) {
        const {value,omitted} = samples[year];
        if (value === null) continue;
        const px=x(week), py=y(value);
        path += (previous === week-1 ? 'L' : 'M') + px+' '+py+' ';
        previous=week;
        const marker = omitted
          ? svgNode('path',{d:'M'+px+' '+(py-5)+' l5 5 -5 5 -5 -5 Z',class:'point trimmed'})
          : svgNode('circle',{cx:px,cy:py,r:2.5,class:'point'});
        marker.append(svgNode('title',{},(2025+year)+' 年第 '+week+' 週　'+value+' '+unit+(omitted?'（全召會'+omitted+'，平均剔除）':'')));
        series.append(marker);
      }
      series.prepend(svgNode('path',{d:path,class:'trend-line'}));
      svg.append(series);
    }
    svg.addEventListener('click',event => {
      const px=(event.clientX-svg.getBoundingClientRect().left)*width/svg.getBoundingClientRect().width;
      const nearest=weeks.reduce((a,b)=>Math.abs(x(a.week)-px)<Math.abs(x(b.week)-px)?a:b);
      picker.value=String(nearest.week);
      inspect();
    });
    container.replaceChildren(svg);
  }

  function inspect() {
    const current = weeks.find(w => w.week === Number(picker.value));
    if (!current) return;
    const paired=current.samples.every(s => s.value !== null);
    valuesBox.replaceChildren(...current.samples.map((s,i) => {
      const item=document.createElement('span');
      const label=document.createElement('small');
      label.textContent=String(2025+i)+(s.date?' ／ '+s.date.slice(5).replace('-','/'):'');
      const value=document.createElement('strong');
      value.textContent=s.value === null ? (s.date?'缺資料':'待結週') : s.value.toLocaleString('zh-TW')+' '+unit;
      item.append(label,value);
      if (s.omitted || !paired && s.value !== null) {
        const note=document.createElement('small');
        note.textContent=s.omitted?'全召會'+s.omitted+'兩週之一 · 平均剔除':'未納入同期比較';
        item.append(note);
      }
      return item;
    }));
    draw();
  }
  picker.addEventListener('change',inspect);
  new ResizeObserver(draw).observe(container);
  return (rows, nextUnit, nextTitle) => {
    const old = Number(picker.value);
    weeks=rows; unit=nextUnit; title=nextTitle;
    picker.replaceChildren(...weeks.map(w=>new Option('第 '+w.week+' 週',String(w.week))));
    const active=weeks.find(w=>w.week===old) ?? weeks.findLast(w=>w.samples.every(s=>s.value!==null)) ?? weeks.at(-1);
    if (active) picker.value=String(active.week);
    inspect();
  };
}
