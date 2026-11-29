// The phone stores references only. Every name and attendance flag comes from a scoped roster.
const validGroup = group => typeof group === 'string' && /^[1-8]$/.test(group);
const validRef = ref => ref && validGroup(ref.group) && typeof ref.scope === 'string' && ref.scope.length > 0 &&
  Number.isSafeInteger(ref.id) && ref.id > 0;
const validName = name => typeof name === 'string' && name.trim().length > 0 && name.length <= 48;
export const districtKey = (group, scope) => JSON.stringify([group,scope]);
export const childKey = ref => JSON.stringify([ref.group,ref.scope,ref.id]);
export const childQuery = (week,scope) => ({week,scope,meeting:'children-group',audience:'children'});

export class CircleStore {
  constructor(storage, {mode,church,siteKey}) {
    if (!/^group-[1-8]$/.test(siteKey)) throw Error('請從自己的大組入口進入。');
    this.group = siteKey.slice(6);
    this.storage = storage;
    this.key = 'attendance-child-circles:v1:' + JSON.stringify([mode,church,siteKey]);
    try {
      this.raw = storage.getItem(this.key);
      const data = this.raw === null ? {version:1,circles:[]} : JSON.parse(this.raw);
      if (data.version !== 1 || !Array.isArray(data.circles) || !data.circles.every(c =>
        typeof c.id === 'string' && validName(c.name) && Array.isArray(c.members) && c.members.every(r => validRef(r) && r.group === this.group))) throw Error();
      this.circles = data.circles;
    } catch { throw Error('無法讀取這支手機的兒童排名單。請回到原來的瀏覽器，再重新開啟。'); }
  }
  all() { return structuredClone(this.circles); }
  save(next) {
    if (this.storage.getItem(this.key) !== this.raw) throw Error('另一分頁已更新名單。請重新開啟兒童排，查看最新名單。');
    const raw = JSON.stringify({version:1,circles:next});
    try { this.storage.setItem(this.key,raw); }
    catch { throw Error('手機無法保存這次修改。請確認瀏覽器允許保存網站資料，再試一次。'); }
    this.raw = raw;
    this.circles = next;
  }
  create(input) {
    const name = input.trim();
    if (!validName(name)) throw Error('請輸入 1 到 48 字的兒童排名稱。');
    if (this.circles.some(c => c.name === name)) throw Error('手機已有同名兒童排，請使用另一個名稱。');
    const id = crypto.randomUUID();
    this.save([...this.circles,{id,name,members:[]}]);
    return id;
  }
  remove(id) { this.save(this.circles.filter(c => c.id !== id)); }
  member(circleId, ref, included) {
    if (!validRef(ref) || ref.group !== this.group || !this.circles.some(c => c.id === circleId)) throw Error('找不到兒童排或成員。');
    const key = childKey(ref);
    this.save(this.circles.map(c => {
      if (c.id !== circleId) return c;
      const members = c.members.filter(r => childKey(r) !== key);
      if (included) members.push({group:ref.group,scope:ref.scope,id:ref.id});
      return {...c,members};
    }));
  }
}

export function districtBatches(members,drafts) {
  const buckets = new Map();
  for (const ref of members) {
    const key = childKey(ref);
    if (!drafts.has(key)) continue;
    const district = districtKey(ref.group,ref.scope);
    if (!buckets.has(district)) buckets.set(district,{group:ref.group,scope:ref.scope,changes:[]});
    buckets.get(district).changes.push({memberId:ref.id,attended:drafts.get(key)});
  }
  return [...buckets.values()];
}
export function checkedRoster(roster,query) {
  if (!roster || roster.week !== query.week || roster.scope !== query.scope ||
      roster.audience !== 'children' || roster.meeting !== 'children-group' ||
      !roster.snapshot || !Array.isArray(roster.members) || !roster.members.every(m =>
        Number.isSafeInteger(m.id) && typeof m.name === 'string' &&
        typeof m.writable === 'boolean' && typeof m.attended === 'boolean')) {
    throw Error('收到的兒童名單與週次或小區不符，請重新讀取。');
  }
  return roster;
}
export async function applyDistrict({query,roster,changes,post,read}) {
  checkedRoster(roster,query);
  if (!changes.length || changes.some(c => !roster.members.some(m => m.id === c.memberId && m.writable))) {
    throw Error('名單或權限已變動，請重新核對。');
  }
  const body = {...query,snapshot:roster.snapshot,changes,requestId:crypto.randomUUID()};
  let after, reason = '';
  try {
    const reply = await post(body);
    after = checkedRoster(reply.roster,query);
  } catch (err) {
    reason = err.message;
    try { after = checkedRoster(await read(),query); }
    catch (readError) { reason = readError.message; }
  }
  const confirmed = changes.filter(c => after?.members.some(m => m.id === c.memberId && m.attended === c.attended)).length;
  return {roster:after ?? null, confirmed, reason};
}
