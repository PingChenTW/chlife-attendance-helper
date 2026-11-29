// Public synthetic data only. This mode never connects to the original website.
export function createPracticeApi(groupNumber = "6") {
  const values = new Map();
  function weeks() {
    const date = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date());
    const day = new Date(date + 'T00:00:00Z');
    const monday = day.getTime() - ((day.getUTCDay() + 6) % 7) * 86400000;
    return [0, 1].map(offset => {
      const start = new Date(monday - offset * 7 * 86400000), thursday = new Date(start.getTime() + 3 * 86400000);
      const year = thursday.getUTCFullYear(), week = Math.ceil(((thursday - new Date(Date.UTC(year, 0, 1))) / 86400000 + 1) / 7);
      return { key: `${year}-W${String(week).padStart(2, '0')}`, year, week, label: offset ? '上週' : '本週', start: start.toISOString().slice(0, 10), end: new Date(start.getTime() + 6 * 86400000).toISOString().slice(0, 10) };
    });
  }
  const scopes = ['11','12'].map(suffix => {
    const key = groupNumber + suffix, label = key + '區';
    return {key,label,path:'示範大組 / '+label,level:3};
  });
  const meetings = [['sunday', '主日'], ['home-out', '家聚會出訪'], ['home-in', '家聚會受訪'], ['group', '排聚會'], ['prayer', '禱告聚會'], ['reading', '生命讀經'], ['gospel', '福音出訪'], ['morning', '晨興']].map(([key, label]) => ({ key, label }));
  const childMeetings = [['children-sunday', '兒童主日'], ['children-group', '兒童排'], ['children-home', '兒童家聚會']].map(([key, label]) => ({ key, label }));
  const recordMeeting = meeting => meeting === 'children-sunday' ? 'sunday' : meeting;
  const names = ['示範陳弟兄', '示範林姊妹', '示範張弟兄', '示範黃姊妹', '示範吳弟兄', '示範劉姊妹', '示範蔡弟兄', '示範王姊妹'];
  const childNames = ['示範小禾', '示範小安', '示範小晴'];
  function roster(query) {
    return { ...query, snapshot: 'practice', loadedAt: new Date().toISOString(), members: names.map((name, i) => {
      const id = Number(query.scope) * 100 + i, key = `${query.week}:${recordMeeting(query.meeting)}:${id}`;
      const displayName = query.audience === 'children' && i % 3 === 0 ? childNames[i / 3] : name;
      return { id, name: displayName, group: scopes.find(s => s.key === query.scope)?.label ?? '示範小區', writable: true, attended: values.has(key) ? values.get(key) : i % 4 === 1 };
    }).filter((member, i) => query.audience !== 'children' || i % 3 === 0) };
  }
  return async (path, options = {}) => {
    if (path === '/api/reports/meta') return { weeks:weeks(), sources:[{key:'primary',label:'示範資料'}] };
    if (path.startsWith('/api/reports/weekly?')) {
      const query=Object.fromEntries(new URLSearchParams(path.split('?')[1])),week=weeks().find(w=>w.key===query.week);
      if(!week)throw new Error('請重新選擇本週或上週。');
      const rows=scopes.map(scope=>{
        const row={scope:scope.key,label:scope.label,baseline:null,sundayRatio:null,gospelRatio:null,homeRatio:null};
        for(const meeting of [...meetings,...childMeetings]) row[meeting.key]=roster({week:week.key,scope:scope.key,meeting:meeting.key,audience:meeting.key.startsWith('children-')?'children':'all'}).members.filter(m=>m.attended).length;
        row.homeTotal=row['home-in']+row['home-out'];return row;
      });
      const totals={label:'小計',baseline:null,sundayRatio:null,gospelRatio:null,homeRatio:null};
      for(const key of [...meetings,...childMeetings].map(m=>m.key).concat('homeTotal'))totals[key]=rows.reduce((sum,row)=>sum+row[key],0);
      const group={key:'demo',label:'示範大組'};
      return {week,source:{key:'primary',label:'示範資料'},church:'示範召會',group,groups:[group],mode:'demo',rows,totals,baselineYear:week.year,loadedAt:new Date().toISOString(),inProgress:week.key===weeks()[0].key};
    }
    if (path === '/api/meta') return { church: '示範召會', group: '示範大組', mode: 'demo', writesEnabled: true, supportsChildren: true, scopes, meetings, childMeetings, weeks: weeks() };
    if (path.startsWith('/api/roster?')) return roster(Object.fromEntries(new URLSearchParams(path.split('?')[1])));
    if (path === '/api/attendance') {
      const input = JSON.parse(options.body);
      for (const change of input.changes) values.set(`${input.week}:${recordMeeting(input.meeting)}:${change.memberId}`, change.attended);
      return { status: 'confirmed', confirmed: input.changes.length, total: input.changes.length,
        message: '練習完成！這些是示範資料，不會寫入原網站。', roster: roster({ week: input.week, scope: input.scope, meeting: input.meeting, audience: input.audience }) };
    }
    throw new Error('找不到此練習功能。');
  };
}
