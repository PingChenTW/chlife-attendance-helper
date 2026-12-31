"""Compile the annual dashboard from official extracts and private attendance archives."""
import json
import pickle
import re
import sys
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

from openpyxl import load_workbook

repo = Path(__file__).resolve().parents[1]
work = repo.parent / 'work'
sys.path[:0] = [str(work / 'church'), str(work / 'smallgroup')]
from extended_people import person, reviewed, source_key
from annual_directory import mask, records, stem, weak
from roster_name_labels import excluded_roster_name
from meeting_periods import find_exports

public = repo / 'public'
annual = public / 'church-2025-2026'
period = public / 'sep-dec-2025-2026'
downloads = Path.home() / 'Downloads'
years = (2025, 2026)
weeks = range(1, 53)
roles = ['兒童', '青少年', '大專', '青職', '中壯', '年長', '未註明']
role_map = {'學齡前': 0, '國小': 0, '國中': 1, '高中': 1, '中學': 1, '中學(舊資料)': 1,
            '大學': 2, '青職': 3, '青壯': 4, '中壯': 4, '年長': 5}
columns = {'sunday': '主日', 'childrenSundaySeparate': '兒童主日', 'prayer': '禱告',
           'homeOut': '家聚會出訪', 'homeIn': '家聚會受訪', 'smallGroup': '小排',
           'morning': '晨興', 'gospel': '福音出訪', 'lifeStudy': '生命讀經'}
metric_columns = {0: 'sunday', 1: 'sunday', 2: 'prayer', 3: 'homeOut', 4: 'homeIn',
                  5: 'smallGroup', 6: 'morning', 7: 'gospel', 8: 'lifeStudy'}
metrics = ['sunday', 'prayer', 'morning', 'home', 'smallGroup', 'gospel', 'lifeStudy']

def read(path):
    return json.loads(path.read_text('utf-8'))

source = read(annual / 'summary.json')
groups = source['groups']
short = {(int(w['date'][:4]), w['week']): w['rows'] for w in read(period / 'weekly.json')['weeks']}
home = read(work / 'smallgroup/official-home-weeks.json')
baptism = read(period / 'annual-baptism.json')
raw, _ = pickle.loads((work / 'church/profile-private/extended-people-inputs.pkl').read_bytes())

def day(year, week):
    return date.fromisocalendar(year, week, 7).isoformat()

def official_book(path):
    with path.open('rb') as stream:
        book = load_workbook(stream, read_only=True, data_only=True)
        try:
            rows = iter(book.active.values)
            match = re.match(r'(202[56])年 第(\d+)週 / 範圍=(?:本|全)召會', next(rows)[0])
            if not match: return None, None
            next(rows)
            header = next(rows)
            areas = {r[0]: r for r in rows if r[0]}
            if not all(n in areas for n in ['合計', *groups[1:]]): return None, None
            data = [[areas[n][header.index(c)] if c in header else None for c in columns.values()]
                    for n in ['合計', *groups[1:]]]
            return tuple(map(int, match.groups())), data
        finally:
            book.close()

files = [p for p in downloads.glob('週報_202[56]_W*.xlsx')
         if re.fullmatch(r'週報_202[56]_W\d+(?: \(\d+\))?\.xlsx', p.name)]
with ThreadPoolExecutor(max_workers=4) as pool:
    books = dict(pool.map(official_book, sorted(files, key=lambda path: path.stat().st_mtime)))

official = []
for yi, year in enumerate(years):
    for week in weeks:
        dt = day(year, week)
        baseline = source['weekly'][yi][week-1]
        assert source['dates'][yi][week-1] == dt
        values = []
        for g, (sunday, small, prayer, reading) in enumerate(baseline):
            row = (short.get((year, week)) or books.get((year, week)) or [[None]*9]*9)[g][:9]
            row[0], row[2], row[5], row[8] = sunday, prayer, small, reading
            if f'{year}-{week}' in home:
                row[3:5] = home[f'{year}-{week}'][g]
            assert all(n is None or type(n) is int and n >= 0 for n in row)
            values.append(row)
        official.append(dict(date=dt, week=week, rows=values))

# Reverse the period exports to private weekly identities, replacing early archive rows
# with reviewed snapshots wherever the newer official attendance list is available.
events = defaultdict(lambda: defaultdict(lambda: defaultdict(set)))
locations = defaultdict(lambda: defaultdict(Counter))
ages = defaultdict(lambda: defaultdict(Counter))
identities = defaultdict(set)

def register(name, group, area, role, field, year, week, official_sunday=True):
    area = area if area != '大組直屬' else ''
    key = person(name, group, area)
    if excluded_roster_name(name) or weak(key[0], stem(key[0])):
        return
    dt = day(year, week)
    identities[stem(key[0])].add(key)
    locations[key][dt][group, area] += 1
    if role != 6:
        ages[key][dt][role] += 1
    metric = 'home' if field.startswith('home') else field
    events[key][metric][dt].add(field)
    if field == 'sunday' and not official_sunday:
        events[key]['childrenSeparate'][dt].add('child')

def register_mask(name, group, area, role, field, year, bits):
    while bits:
        flag = bits & -bits
        bits -= flag
        register(name, group, area, role, field, year, flag.bit_length())

extra_exports = {}
for label in ['家聚會出訪', '家聚會受訪', '生命讀經']:
    extra_exports[label] = find_exports(label, '2024-12-30-2026-12-21')

def archived(item):
    label, group, path = item
    field = next(field for field, heading in columns.items() if heading == label)
    book = load_workbook(path, read_only=True, data_only=True)
    payload = []
    try:
        rows = iter(book.active.values)
        header = next(rows)
        while header[1:6] != ('姓名', '大區', '小區', '排', '群組'):
            header = next(rows)
        slots = [(i, *date.fromisoformat(d).isocalendar()[:2]) for i, d in enumerate(header[10:], 10)]
        for row in rows:
            assert row[2] == groups[group]
            for i, year, week in slots:
                if year in years and week < 36 and row[i] == 1:
                    role = role_map.get(str(row[5] or '').split('(現:', 1)[0].strip(), 6)
                    payload.append((row[1], group, row[3] or '', role, field, year, week))
    finally:
        book.close()
    return payload

# Some source exports repeat a person across districts, or combine multiple lists.
with ThreadPoolExecutor(max_workers=4) as pool:
    for payload in pool.map(archived, [(m, g, p) for m, by_group in extra_exports.items() for g, p in by_group.items()]):
        for args in payload:
            register(*args)

early = (1 << 35) - 1
for row in records:
    for i, field in enumerate(['sunday', 'smallGroup', 'prayer']):
        for yi, year in enumerate(years):
            register_mask(row['n'], row['g'], row['a'], 6, field, year, row['b'][i][yi] & early)

for (dt, col), rows in raw.items():
    if col not in metric_columns:
        continue
    year, week, _ = date.fromisoformat(dt).isocalendar()
    assert year in years and week >= 36
    for name, group, area, role in rows:
        register(name, group, area, role, metric_columns[col], year, week, col != 1)

# Only identity, location, and role are used for matching. Exported names are masked.
def winner(votes):
    return min(votes, key=lambda value: (-votes[value], value))

def destination(key):
    by_date = locations[key]
    latest = by_date[max(by_date)]
    weights = Counter()
    for (g, _), n in latest.items():
        weights[g] += n
    group = winner(weights)
    for dt in sorted(by_date, reverse=True):
        areas = {a: n for (g, a), n in by_date[dt].items() if g == group and a}
        if areas:
            return group, winner(areas)
    return group, '小區未註明'

def identity_usable(key):
    return len(key) > 1 or len(identities[stem(key[0])]) == 1 or any(
        entry[0] in ('previous', 'confirmed') and person(*site) == key
        for site, entry in reviewed.items())

def identity_age(key, year=None):
    available = [dt for dt in ages[key] if year is None or dt.startswith(str(year))]
    return winner(ages[key][max(available)]) if available else 6

rosters = {key: [] for key in metrics}
core = dict(weeks=list(weeks), people=[], review=[], periodLabel='全年')
districts = [{} for _ in groups]

def store_district(metric, group, area, counts):
    bucket = districts[group].setdefault(area, {})
    pair = bucket.setdefault(metric, [0, 0])
    for i, n in enumerate(counts):
        pair[i] += n

def frequency_table():
    return [[[0 for _ in roles] for _ in groups] for _ in years]

core_weekly = {w['date']: [0 for _ in groups] for w in official}
distributions = {metric: frequency_table() for metric in [*metrics, 'core']}
official_dates = {metric: [] for metric in metrics}
for metric in metrics:
    names = ('homeOut', 'homeIn') if metric == 'home' else (metric,)
    fields = [list(columns).index(v) for v in names]
    for a, b in zip(official[:52], official[52:]):
        if all(w['rows'][0][i] is not None for w in (a,b) for i in fields):
            official_dates[metric].extend([a['date'], b['date']])

usable_dates = {m: set(dates) for m, dates in official_dates.items()}
usable_dates['lifeStudy'] = {dt for dt in usable_dates['lifeStudy'] if dt.startswith('2026')}
for metric in ('morning', 'gospel'):
    usable_dates[metric] = {dt for dt in usable_dates[metric] if date.fromisoformat(dt).isocalendar().week >= 36}

for key, data in events.items():
    if not identity_usable(key):
        continue
    g, area = destination(key)
    years_by_metric = {}
    recent_role = identity_age(key)
    card = dict(name=mask(key[0]).replace('O','○'), group=g, district=area, age=recent_role)
    for metric in metrics:
        usable = usable_dates[metric]
        counts = []
        for i, year in enumerate(years):
            attendance = {dt: v for dt, v in data[metric].items() if dt.startswith(str(year))}
            counts.append(sum(map(len, attendance.values())))
            matched = sum(len(v) for dt, v in attendance.items() if dt in usable)
            age = identity_age(key, year)
            for group in (0, g):
                distributions[metric][i][group][age] += matched
        years_by_metric[metric] = counts
        if any(counts):
            store_district(metric, g, area, counts)
            rosters[metric].append(dict(card, counts=counts))
    counts = [list(row) for row in zip(*(years_by_metric[m] for m in ('sunday', 'prayer', 'smallGroup')))]
    qualifies = [sum(row) >= 110 for row in counts]
    if not any(qualifies):
        continue
    core['people'].append(dict(card, counts=counts))
    store_district('core', g, area, qualifies)
    for i, year in enumerate(years):
        if qualifies[i]:
            age = identity_age(key, year)
            for scope in (0, g):
                distributions['core'][i][scope][age] += 1
            for dt in data['sunday'].keys() | data['prayer'].keys() | data['smallGroup'].keys():
                if dt.startswith(str(year)):
                    core_weekly[dt][0] += 1
                    core_weekly[dt][g] += 1

# Annual baptism uses the independently verified annual roster and weekly attribution.
rosters['baptism'] = [p for p in read(period / 'change-rosters.json')['baptism'] if 'name' in p]
for metric, people in [*rosters.items(), ('core', core['people'])]:
    people.sort(key=lambda p: (p['group'], p['district'] or '', p['age'], p['name']))
    assert all(re.fullmatch(r'[^\d○]○+(?:[^\d○])?|○', p['name']) for p in people), metric
for w in official:
    w['rows'] = [row + [count] for row, count in zip(w['rows'], core_weekly[w['date']])]
output = dict(groups=groups, fields=[*columns, 'core'], weeks=official, roles=roles, baptism=baptism,
              districts=districts, distributions=distributions, core=core, rosters=rosters)
target = annual / 'nine-items'
target.mkdir(exist_ok=True)
(target / 'data.json').write_text(json.dumps(output, ensure_ascii=False, separators=(',', ':')) + '\n', 'utf-8')
for metric, dates in official_dates.items():
    print(metric, 'matched aggregate weeks', len(dates)//2, 'named records', len(rosters[metric]))
print('core', len(core['people']))
