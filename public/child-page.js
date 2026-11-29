import { CircleStore, childKey, childQuery, checkedRoster, districtBatches, applyDistrict } from './child-circles.js';
import { parseGroupContext, groupApiPath, applyGroupContext, redirectDefaultGroup } from './group-context.js';
import { districtScopes } from './model.js';
import { createConnectionClient } from './connection.js';
import { createPracticeApi } from './practice.js';

const $ = id => document.getElementById(id);
const config = window.ATTENDANCE_CONFIG ?? {};
const context = parseGroupContext(location.search);
const group = context.id ?? '6';
const practice = config.practice ? createPracticeApi(group) : null;
const connect = createConnectionClient({apiBase:config.apiBase});
const drafts = new Map(), rosters = new Map(), issues = new Map();
let meta, scopes, book, circleId, week, busy = false, directoryRun = 0;
applyGroupContext(context,document);

function api(path,options,stage) {
  return practice ? practice(path,options) : connect(groupApiPath(path,context),options,stage);
}
const circle = () => book?.all().find(c => c.id === circleId);
const label = scope => scopes.get(scope)?.label ?? '已失效的小區';
const lookup = ref => rosters.get(ref.scope)?.members.find(m => m.id === ref.id);
const desired = (member,ref) => drafts.get(childKey(ref)) ?? member.attended;
function message(value,error=false) {
  $('notice').textContent = value;
  $('notice').hidden = !value;
  $('notice').classList.toggle('error',error);
}
function option(text,value) { return new Option(text,value); }
function el(tag,text,cls) {
  const node=document.createElement(tag);
  node.textContent=text;
  if (cls) node.className=cls;
  return node;
}
function read(scope) {
  if (!scopes.has(scope)) throw Error('這個小區不在本大組目前的名單內。');
  const query=childQuery(week,scope);
  return api('/api/roster?'+new URLSearchParams(query),{},'roster').then(data=>checkedRoster(data,query));
}
function install(scope,roster) {
  rosters.set(scope,roster);
  issues.delete(scope);
  for (const member of roster.members) {
    const key=childKey({group,scope,id:member.id});
    if (drafts.get(key) === member.attended) drafts.delete(key);
  }
}
function showResults(lines) {
  $('results').replaceChildren(...lines.map(line=>el('li',line)));
  $('results').hidden=!lines.length;
}
function describe(ref) {
  return (lookup(ref)?.name ?? '名單待核對')+' · '+label(ref.scope);
}
function render() {
  if (!book) return;
  const current=circle(), circles=book.all();
  $('book').hidden=false;
  $('circle').replaceChildren(...circles.map(c=>option(c.name,c.id)));
  $('circle').value=circleId ?? '';
  $('week').value=week;
  $('first').hidden=!!current;
  for (const id of ['picker','roll','delete-circle','dock']) $(id).hidden=!current;
  for (const id of ['circle','week','new-circle','delete-circle','edit','refresh']) $(id).disabled=busy;
  if (!current) return;
  $('title').textContent=current.name;
  $('edit').textContent=current.members.length?'編輯名單':'加入名單';
  const rows=current.members.map(ref=>{
    const m=lookup(ref), key=childKey(ref), selected=m?desired(m,ref):false;
    const button=el('button','','member');
    button.setAttribute('aria-pressed',String(selected));
    if (drafts.has(key)) button.classList.add('changed');
    button.disabled=busy || !meta.writesEnabled || !m?.writable;
    const check=el('span','✓','check'); check.setAttribute('aria-hidden','true');
    const name=el('span','','member-text');
    name.append(el('span',m?.name ?? '名單待核對','member-name'),el('span',label(ref.scope),'member-group'));
    const status=!m?'需重新核對':!m.writable?'僅供查看':drafts.has(key)?(selected?'出席待送':'取消待送'):selected?'已出席':'未出席';
    button.append(check,name,el('span',status,'member-state'));
    button.onclick=()=>{
      if (drafts.has(key)) drafts.delete(key); else drafts.set(key,!m.attended);
      showResults([]); render(); $('rows').children[current.members.indexOf(ref)]?.focus({preventScroll:true});
    };
    return button;
  });
  $('rows').replaceChildren(...rows);
  $('summary').textContent=rows.length?'已加入 '+rows.length+' 人。點姓名可勾選或取消出席。':'這個排還沒有成員，請按「加入名單」。';
  $('pending').textContent=drafts.size?drafts.size+' 筆待送出':'尚未修改';
  const blocked=current.members.some(r=>drafts.has(childKey(r)) && !lookup(r)?.writable);
  $('send').disabled=busy || blocked || !meta.writesEnabled || !drafts.size || !navigator.onLine;
  $('send').textContent=busy && drafts.size?'處理中…':'送出點名';
}
async function refresh(keepDrafts=false) {
  const current=circle();
  busy=true;
  if (!keepDrafts) drafts.clear();
  rosters.clear(); issues.clear(); showResults([]); message('');
  render();
  try {
    for (const scope of new Set(current?.members.map(ref=>ref.scope))) {
      message('正在讀取 '+label(scope)+'…');
      try { install(scope,await read(scope)); }
      catch (err) { issues.set(scope,err.message); }
    }
    const missing=current?.members.some(ref=>!lookup(ref));
    if (issues.size) showResults([...issues].map(([scope,why])=>label(scope)+'：'+why));
    message(missing?'部分成員目前無法核對。可重新讀取，或在「編輯名單」移除已轉區的人員。':!meta.writesEnabled?'本大組目前為唯讀，僅供查看名單。':'',missing);
  } finally { busy=false; render(); }
}
function leaving() { return !drafts.size || window.confirm('還有點名尚未送出，確定放棄這些勾選嗎？'); }
function confirmAction(title,details,action) {
  $('confirm-title').textContent=title; $('confirm-text').textContent=details; $('accept').textContent=action;
  const dialog=$('confirm'); dialog.returnValue=''; dialog.showModal();
  return new Promise(resolve=>dialog.addEventListener('close',()=>resolve(dialog.returnValue==='confirm'),{once:true}));
}
function removeMember(ref) {
  if (drafts.has(childKey(ref)) && !window.confirm('這位兒童有尚未送出的點名，要移除並放棄這筆修改嗎？')) return;
  try {
    book.member(circleId,ref,false);
    drafts.delete(childKey(ref));
    $('editor-feedback').textContent='已從這個排移除。';
    renderEditor(); render(); showResults([]);
  } catch (err) { $('editor-feedback').textContent=err.message; }
}
function renderEditor() {
  const current=circle(), selected=new Set(current.members.map(childKey));
  const filter=$('scope').value, query=$('search').value.trim();
  const previous=$('person').value, options=[];
  for (const [scope] of scopes) {
    if (filter && filter!==scope) continue;
    for (const member of rosters.get(scope)?.members ?? []) {
      const key=childKey({group,scope,id:member.id});
      if (!selected.has(key) && member.name.includes(query)) options.push(option(member.name+' · '+label(scope),key));
    }
  }
  $('person').replaceChildren(option(options.length?'請選擇兒童':'尚無符合的兒童',''),...options);
  if (options.some(o=>o.value===previous)) $('person').value=previous;
  $('include').disabled=!$('person').value;
  $('included').replaceChildren(...current.members.map(ref=>{
    const row=el('div','','included-person'), title=describe(ref);
    const remove=el('button','移除','secondary-button'); remove.setAttribute('aria-label','移除 '+title);
    remove.onclick=()=>removeMember(ref); row.append(el('span',title),remove); return row;
  }));
  if (!current.members.length) $('included').textContent='目前是空名單。';
}
async function loadDirectory(force=false) {
  const run=++directoryRun;
  const chosen=$('scope').value, targets=chosen?[chosen]:[...scopes.keys()];
  let failed=0;
  $('retry-directory').hidden=true;
  renderEditor();
  for (const scope of targets) {
    if (!force && rosters.has(scope)) continue;
    $('directory-state').textContent='正在讀取 '+label(scope)+'…';
    try {
      const result=await read(scope);
      if (run!==directoryRun) return;
      install(scope,result);
    } catch (err) {
      if (run!==directoryRun) return;
      failed++; rosters.delete(scope); issues.set(scope,err.message);
    }
    renderEditor();
  }
  $('directory-state').textContent=failed?'有 '+failed+' 個小區讀取失敗。其餘已讀取的小區仍可選人。':'已讀取 '+targets.length+' 個小區。';
  $('retry-directory').hidden=!failed;
}
$('edit').onclick=()=>{
  const current=circle();
  $('editor-title').textContent=current.members.length?'編輯名單':'加入名單';
  $('editing').textContent=meta.group+' · '+current.name;
  $('editor-feedback').textContent=''; $('search').value='';
  $('scope').replaceChildren(option('本大組全部小區',''),...[...scopes.values()].map(s=>option(s.label,s.key)));
  $('editor').showModal(); void loadDirectory();
};
$('scope').onchange=()=>void loadDirectory();
$('retry-directory').onclick=()=>void loadDirectory(true);
$('search').oninput=renderEditor;
$('person').onchange=()=>{ $('include').disabled=!$('person').value; };
$('include').onclick=()=>{
  if (!$('person').value) return;
  const [owner,scope,id]=JSON.parse($('person').value);
  const ref={group:owner,scope,id};
  if (owner!==group || !lookup(ref) || !scopes.has(scope)) return;
  try {
    book.member(circleId,ref,true); $('editor-feedback').textContent='已加入 '+describe(ref)+'，名單已保存在這支手機。';
    renderEditor(); render(); showResults([]);
  } catch (err) { $('editor-feedback').textContent=err.message; }
};
$('done').onclick=()=>$('editor').close();
$('editor').addEventListener('close',()=>{ directoryRun++; render(); });
$('new-circle').onclick=()=>{
  if (!leaving()) return;
  $('circle-name').value=''; $('new-error').textContent=''; $('new-dialog').showModal(); $('circle-name').focus();
};
$('cancel-new').onclick=()=>$('new-dialog').close();
$('new-form').onsubmit=e=>{
  e.preventDefault();
  try {
    circleId=book.create($('circle-name').value); $('new-dialog').close(); void refresh();
  } catch (err) { $('new-error').textContent=err.message; }
};
$('delete-circle').onclick=async()=>{
  if (!await confirmAction('刪除這個兒童排？',circle().name+' 的手機名單和未送出的勾選將移除。已登錄的出席會保留。','刪除這個排')) return;
  try { book.remove(circleId); circleId=book.all()[0]?.id; await refresh(); }
  catch (err) { message(err.message,true); }
};
$('circle').onchange=()=>{ if (leaving()) { circleId=$('circle').value; void refresh(); } else render(); };
$('week').onchange=()=>{ if (leaving()) { week=$('week').value; void refresh(); } else render(); };
$('refresh').onclick=()=>void refresh(true);
$('send').onclick=async()=>{
  const current=circle(), batches=districtBatches(current.members,drafts);
  if ($('send').disabled || !batches.length) return;
  const details=batches.map(b=>label(b.scope)+'：新增出席 '+b.changes.filter(c=>c.attended).length+' 人，取消 '+b.changes.filter(c=>!c.attended).length+' 人');
  if (!await confirmAction('確認兒童排點名',meta.group+' · '+current.name+'\n'+$('week').selectedOptions[0].textContent+'\n\n'+details.join('\n'),'確認送出')) return;
  busy=true; render();
  const lines=[];
  try {
    for (const {scope,changes} of batches) {
      message('正在儲存 '+label(scope)+'…');
      try {
        const result=await applyDistrict({query:childQuery(week,scope),roster:rosters.get(scope),changes,
          post:body=>api('/api/attendance',{method:'POST',headers:{'Content-Type':'application/json','X-Attendance-Client':'1'},body:JSON.stringify(body)},'attendance'),
          read:()=>read(scope)});
        if (result.roster) install(scope,result.roster); else rosters.delete(scope);
        let line=label(scope)+'：已確認 '+result.confirmed+'／'+changes.length+' 筆';
        if (result.confirmed!==changes.length) line+='。請核對'+(result.reason?'。'+result.reason:'。');
        lines.push(line);
      } catch (err) { rosters.delete(scope); lines.push(label(scope)+'：尚未確認。'+err.message); }
      showResults(lines);
    }
    message(drafts.size?'部分點名尚未確認，請按「重新讀取」核對。':'已儲存完成，各小區都已回查確認。',!!drafts.size);
  } finally { busy=false; render(); $('results').scrollIntoView({block:'center'}); }
};
async function start() {
  $('restart').hidden=true;
  try {
    if (context.invalid) throw Error('大組連結無效，請從自己的大組入口進入。');
    meta=await api('/api/meta',{},'metadata');
    const siteKey='group-'+group;
    if ((meta.mode==='live' || meta.siteKey) && (meta.siteKey!==siteKey || !context.id)) throw Error('入口與大組資料不一致，請從自己的大組入口重新進入。');
    if (!meta.childMeetings?.some(m=>m.key==='children-group') || !meta.weeks?.length) throw Error('本大組目前無可用的兒童排聚會或週次。');
    scopes=new Map(districtScopes(meta.scopes).map(s=>[s.key,s]));
    if (!scopes.size) throw Error('本大組目前沒有可用的小區。');
    book=new CircleStore(localStorage,{...meta,siteKey});
    $('group-label').textContent=context.label ?? (practice ? parseGroupContext('?group='+group).label : meta.group);
    $('demo').hidden=meta.mode!=='demo';
    $('week').replaceChildren(...meta.weeks.map(w=>option(w.label+'　'+w.start.slice(5)+' ～ '+w.end.slice(5),w.key)));
    circleId=book.all()[0]?.id; week=meta.weeks[0].key;
    await refresh();
  } catch (err) { message(err.message,true); $('restart').hidden=false; }
}
$('restart').onclick=()=>location.reload();
window.addEventListener('beforeunload',e=>{ if (busy || drafts.size) { e.preventDefault(); e.returnValue=''; } });
window.addEventListener('online',render); window.addEventListener('offline',render);
if (!redirectDefaultGroup(location,config)) void start();
if ('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>{});
