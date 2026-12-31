"""Aggregate private annual roster records before masking. No raw names in the output."""
import csv
import json
import re
from collections import defaultdict
from datetime import date
from pathlib import Path

if __package__:
    from .roster_name_labels import excluded_roster_name, roster_full_name, reviewed_aliases
else:
    from roster_name_labels import excluded_roster_name, roster_full_name, reviewed_aliases


MEETINGS = ("主日", "小排", "禱告")
SLUGS = ("sunday", "small-groups", "prayer")
ROLES = ("兒童", "青少年", "大學", "青職", "中壯", "年長", "未註明")
ROLE = {"學齡前": 0, "國小": 0, "國中": 1, "高中": 1, "中學": 1, "大學": 2,
        "青職": 3, "青壯": 4, "中壯": 4, "年長": 5, "": 6}
PERIODS = ((0, 0, 52), (1, 0, 26), (1, 26, 52))
CATEGORIES = ("新增或恢復聚會", "聚會增加", "穩定聚會", "持續聚會", "聚會減少", "今年未出席", "已遷出")
FREQUENCY = tuple((f"{low}–{high} 週", low) for low, high in
                  ((40, 52), (26, 39), (12, 25), (4, 11), (1, 3)))
LABEL = r"(?:福音朋友|福音友|福友|福朋|訪客|來訪|來賓|客人|朋友|聖徒)"
RELATIVE = re.compile(r"爸爸|媽媽|太太|女兒|兒子|父親|母親|先生的|家屬|阿公|阿嬤|奶奶|爺爺|師母|叔叔|阿姨|孫子|孫女|姊姊|姐姐|哥哥|妹妹|弟弟|家長$|[爸媽]$")


def named(raw):
    """Return a name or a reason for excluding the source row, never a guest sequence number."""
    s = roster_full_name(raw)
    marked = excluded_roster_name(s)
    if re.search(r"\d", s) or RELATIVE.search(s) or re.fullmatch(rf"{LABEL}[一二三四五六七八九十甲乙丙丁]+",s):
        return None, 0 if marked else 1
    s = re.sub(r"\([^()]*\)", "", s)
    s = re.sub(rf"^{LABEL}[-_:、]*|[-_:、]*{LABEL}$", "", s)
    s = re.sub(r"^(弟兄|姊妹|姐妹)|(弟兄|姊妹|姐妹|[-_／/](青職|中華|社區|菲|國小|青少|大學))$", "", s)
    s = re.sub(r"(?<=[\u3400-\u9fff]{3})福音$", "", s)
    if (not re.fullmatch(r"[^\W\d_]{2,}(?:[-·.'’][^\W\d_]+)*", s)
            or excluded_roster_name(s) or re.fullmatch(r"[訪客兒童男女福音聖徒朋友一二三四五六七八九十甲乙丙丁]+", s)
            or re.search(r"弟兄|姊妹|姐妹|^福音|^新朋友|福音.{2,}|^親友", s)
            or s in {"青職", "青少年", "社區", "大學", "學齡前", "國小", "少年", "家長", "未註明", "不詳", "匿名", "同學", "同事", "親友"}):
        return None, 0 if marked else 1
    return s, None


def mask(name):
    if re.fullmatch(r"[\u3400-\u9fff]{2,4}", name):
        return name[0] + ("O" if len(name) == 2 else "O" * (len(name)-2) + name[-1])
    return name[0] + "OO"


def category(counts, weeks, months, moved):
    if not weeks[0]:
        return 0
    if not weeks[1]:
        return 6 if moved else 5
    diff = sum(counts[1]) - sum(counts[0])
    if abs(diff) >= 10:
        return 1 if diff > 0 else 4
    return 2 if min(weeks) >= 36 and min(months) >= 10 else 3


def resolve(review):
    aliases = reviewed_aliases(review)

    def key(raw, g, area):
        full = roster_full_name(raw)
        name, reason = named(full)
        if not name:
            return None, reason
        target = aliases.get((full, g, area or ""), name)
        return named(target)
    return key


def combine(records, key):
    excluded = [[[0, 0] for _ in range(9)] for _ in PERIODS]
    grouped = defaultdict(list)
    for row in records:
        g = row["g"]
        if g not in range(1, 9) or len(row["b"]) != 3:
            raise ValueError("Invalid annual scope or meeting count")
        if any(len(pair) != 2 or any(not 0 <= bits < 2**52 for bits in pair) for pair in row["b"]):
            raise ValueError("Annual attendance outside 52 weeks")
        name, reason = key(row["n"], g, row["a"] if row["a"] != "大組直屬" else "")
        if name:
            grouped[name].append(row)
        else:
            for p, (y, start, end) in enumerate(PERIODS):
                hits = sum(((pair[y] >> start) & ((1 << (end-start))-1)).bit_count() for pair in row["b"])
                for scope in (0, g):
                    excluded[p][scope][reason] += hits
    result = {}
    for name, rows in grouped.items():
        bits = [[0]*3 for _ in range(2)]
        for r in rows:
            for j, pair in enumerate(r["b"]):
                for y, value in enumerate(pair):
                    bits[y][j] |= value
        flags = [a | b | c for a, b, c in bits]
        if not any(flags):
            continue
        y = int(bool(flags[1]))
        latest = 1 << (flags[y].bit_length()-1)
        # Count distinct meetings, not duplicated roster entries, for last-week ties.
        votes = defaultdict(set)
        for r in rows:
            for j, pair in enumerate(r["b"]):
                if pair[y] & latest:
                    votes[r["g"], r["a"]].add(j)
        groups = defaultdict(set)
        for (g, _), meetings in votes.items():
            groups[g].update(meetings)
        g = min(groups, key=lambda i: (-len(groups[i]), i))
        area = min((a for i, a in votes if i == g), key=lambda a: (-len(votes[g, a]), a))
        moved = any(r["move"] for r in rows if (r["g"], r["a"]) == (g, area))
        counts = [[v.bit_count() for v in year] for year in bits]
        weeks = [v.bit_count() for v in flags]
        months = [len({date.fromisocalendar(2025+y, w+1, 7).month for w in range(52) if v & (1 << w)})
                  for y, v in enumerate(flags)]
        kind = category(counts, weeks, months, moved)
        public = [g, area, mask(name), kind, *counts, weeks, months, "遷出" if moved else ""]
        result[name] = (public, bits)
    return result, excluded


def period_report(people, roles, j, groups, dates):
    report = dict(meeting=MEETINGS[j], groups=groups, roles=ROLES,
                  periods=["2025 全年", "2026 上半年", "2026 下半年至 12/27"],
                  weeks=[52, 26, 26], dates=dates[0]+dates[1], summary=[], weekly=[], overlap=[0]*9)
    for p, (y, start, end) in enumerate(PERIODS):
        rows = [dict(visits=[0]*7, active=[0]*7) for _ in groups]
        weekly = [[[0]*7 for _ in groups] for _ in range(end-start)]
        for name, (person, years) in people.items():
            g = person[0]
            attendance = (years[y][j] >> start) & ((1 << (end-start))-1)
            if not attendance:
                continue
            role = role_at(roles[p], name)
            for scope in (0, g):
                rows[scope]["active"][role] += 1
                rows[scope]["visits"][role] += attendance.bit_count()
                if p == 2 and years[1][j] & ((1 << 26)-1):
                    report["overlap"][scope] += 1
                for w in range(end-start):
                    if attendance & (1 << w):
                        weekly[w][scope][role] += 1
        report["weekly"].extend(weekly)
        report["summary"].append(rows)
    return report


def role_at(roles, name):
    known = roles.get(name, set()) - {6}
    return next(iter(known)) if len(known) == 1 else 6


def child_weekly(people, roles, child):
    # The supplemental child series never contributes attendance to the three meetings.
    result = [[0]*9 for _ in range(104)]
    for name in people.keys() | child.keys():
        if name in people:
            person, years = people[name]
            g = person[0]
        else:
            g = child[name]["group"]
            years = [[0]*3 for _ in range(2)]
        for p, (y, start, end) in enumerate(PERIODS):
            if role_at(roles[p], name) != 0:
                continue
            flags = years[y][1] | (child[name]["bits"][y] if name in child else 0)
            if not g and flags & ((1 << end) - (1 << start)):
                raise ValueError("Child attendance without a group")
            for w in range(start, end):
                if flags & (1 << w):
                    result[y*52+w][0] += 1
                    if g:
                        result[y*52+w][g] += 1
    return result


def generate(records, review, role_rows, child, site):
    source = json.loads((site/"summary.json").read_text("utf8"))
    key = resolve(review)
    people, excluded = combine(records, key)
    groups = source["groups"]
    with (Path(__file__).resolve().parents[1]/"baselines.csv").open(encoding="utf-8-sig") as f:
        bases = {r["名稱"]: int(r["基數"]) for r in csv.DictReader(f)
                 if r["年度"] == "2026" and r["層級"] == "大組"}
    values = [bases[n] for n in groups[1:]]
    rows = sorted((r for r, _ in people.values()), key=lambda r: (r[0], r[1], r[3], r[2]))
    annual = dict(categories=CATEGORIES, frequency=FREQUENCY, people=rows, excluded=excluded,
                  through=[ds[-1] for ds in source["dates"]], weeks=[52, 52], baseline2026=[sum(values), *values])
    def save(path, data):
        path.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":"))+"\n", encoding="utf8")
    reports = []
    for j, slug in enumerate(SLUGS):
        roles = [defaultdict(set) for _ in PERIODS]
        for p, n, g, a, role in role_rows(j):
            name, _ = key(n, g, a)
            if name:
                roles[p][name].add(ROLE.get(role, 6))
        report = period_report(people, roles, j, groups, source["dates"])
        if j == 1:
            report["childWeekly"] = child_weekly(people, roles, child)
        reports.append(report)
    for slug, report in zip(SLUGS, reports):
        save(site/slug/"data.json", report)
    save(site/"people.json", annual)
