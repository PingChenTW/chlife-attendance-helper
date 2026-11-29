import test from 'node:test';
import assert from 'node:assert/strict';
import { CircleStore, districtBatches, childKey, applyDistrict, childQuery } from '../public/child-circles.js';

function memory() {
  const items = new Map();
  return {getItem: key => items.get(key) ?? null, setItem: (key,value) => items.set(key,value)};
}
const a = {group:'6',scope:'l3:11',id:12};
const b = {group:'6',scope:'l3:22',id:12};
test('手機排初始為空，各入口隔離、成員來源可區分，刪除一排不影響另一排', () => {
  const storage = memory();
  const open = () => new CircleStore(storage, {mode:'live',church:'測試',siteKey:'group-6'});
  const book = open();
  const first = book.create('週六排'), second = book.create('週日排');
  assert.deepEqual(book.all().map(c => c.members), [[],[]]);
  book.member(first,a,true); book.member(first,b,true); book.member(first,a,true);
  assert.throws(() => book.member(first,{...a,group:'7'},true));
  assert.deepEqual(new CircleStore(storage,{mode:'live',church:'測試',siteKey:'group-7'}).all(),[]);
  book.member(second,a,true); book.member(first,a,false);
  assert.deepEqual(open().all()[0].members,[b]);
  book.remove(first);
  assert.deepEqual(open().all(),[{id:second,name:'週日排',members:[a]}]);
  assert.deepEqual(new CircleStore(storage,{mode:'demo',church:'測試',siteKey:'group-6'}).all(),[]);
});
test('既有無效或已被其他分頁變更的名單不能被覆寫', () => {
  const storage = memory(), meta = {mode:'live',church:'測試',siteKey:'group-6'};
  const first = new CircleStore(storage,meta), second = new CircleStore(storage,meta);
  first.create('一排');
  assert.throws(() => second.create('二排'));
  assert.equal(new CircleStore(storage,meta).all().length,1);
  storage.getItem = () => 'broken';
  assert.throws(() => new CircleStore(storage,meta));
});
test('依大組與小區分批，只收集目前排中有實際修改的人', () => {
  const third = {...a,id:18}, other = {...a,scope:'l3:33'};
  const change = new Map([[childKey(a),true],[childKey(b),false],[childKey(other),true]]);
  assert.deepEqual(districtBatches([a,b,third],change).map(v => [v.group,v.scope,v.changes]),[
    ['6','l3:11',[{memberId:12,attended:true}]],['6','l3:22',[{memberId:12,attended:false}]]
  ]);
});
const query = childQuery('2026-W45',a.scope);
const roster = (attended=false) => ({...query,snapshot:'sample',members:[{id:12,name:'測試',attended,writable:true}]});
const changes = [{memberId:12,attended:true}];
test('原站已寫入但回應中斷時只回讀一次，不重送', async () => {
  let writes=0,reads=0;
  const result = await applyDistrict({query,roster:roster(),changes,post:async body=>{
    writes++; assert.deepEqual(body.changes,changes); assert.equal(body.snapshot,'sample'); throw Error('連線中斷');
  },read:async()=>{reads++; return roster(true);}});
  assert.equal(writes,1); assert.equal(reads,1); assert.equal(result.confirmed,1);
});
test('回讀失敗或範圍不符時不宣告成功；無正確來源名單則不發送', async () => {
  let writes=0;
  const args = {query,roster:roster(),changes,post:async()=>{writes++;return {status:'confirmed',roster:null};},
    read:async()=>({...roster(true),scope:'wrong'})};
  const result = await applyDistrict(args);
  assert.equal(result.confirmed,0); assert.equal(result.roster,null); assert.equal(writes,1);
  await assert.rejects(applyDistrict({...args,roster:{...roster(),audience:'all'}})); assert.equal(writes,1);
});
test('部分成功依回讀逐筆計算，包括取消出席', async () => {
  const original=roster(); original.members.push({id:18,name:'測試二',attended:true,writable:true});
  const after={...original,members:original.members.map(m=>({...m,attended:true}))};
  const result=await applyDistrict({query,roster:original,changes:[...changes,{memberId:18,attended:false}],post:async()=>({status:'partial',roster:after}),read:async()=>assert.fail()});
  assert.equal(result.confirmed,1); assert.equal(result.roster.members.length,2);
});
