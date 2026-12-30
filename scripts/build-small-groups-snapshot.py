"""Build anonymous small-group statistics from local attendance exports."""

import argparse
import json
from collections import defaultdict
from datetime import date
from pathlib import Path

from openpyxl import load_workbook


MEETINGS = ("小排", "家聚會出訪", "家聚會受訪", "兒童排(兒童)")
GROUPS = tuple("第" + n + "大組" for n in "一二三四五六七八")
ROLES = {
    "學齡前": "兒童", "國小": "兒童",
    "國中": "青少年", "高中": "青少年", "中學": "青少年",
    "大學": "大學", "青職": "青職", "青壯": "社區", "中壯": "社區",
    "年長": "年長", "": "未註明",
}
PERIODS = ((2025, 1, 52), (2026, 1, 26), (2026, 27, 52))
ROLE_LABELS = ("兒童", "青少年", "大學", "青職", "社區", "年長", "未註明")
METRICS = ("小排", "出訪", "受訪", "合併", "只有家聚會", "三項人次", "兒童兩項聯集")


def rows(path):
    book = load_workbook(path, read_only=True, data_only=True)
    try:
        it = iter(book.active.values)
        next(it)
        next(it)
        header = next(it)
        if header[:6] != ("#", "姓名", "大區", "小區", "排", "群組"):
            raise ValueError(f"Unexpected header: {path.name}")
        columns = defaultdict(list)
        for i, value in enumerate(header[10:], 10):
            year, week, weekday = date.fromisoformat(value).isocalendar()
            if weekday != 1:
                raise ValueError(f"Unexpected week: {path.name}")
            columns[year, week].append(i)
        yield columns, it
    finally:
        book.close()


def group_files(downloads, meeting, span):
    found = {}
    for path in downloads.glob(f"點名報表_{meeting}_{span}*.xlsx"):
        for _, it in rows(path):
            first = next(it)
            group = first[2]
            if group not in GROUPS:
                raise ValueError(f"Unexpected group: {path.name}")
            # Duplicate downloads of the same group must agree byte-for-byte.
            if group in found and path.read_bytes() != found[group].read_bytes():
                raise ValueError(f"Multiple different exports for {meeting}: {group}")
            found[group] = path
    if set(found) != set(GROUPS):
        raise ValueError(f"Missing group exports for {meeting}: {span}")
    return found


def record(events, name, period, meeting, week, group):
    events[name][period][meeting][week].add(group)


def attended(row, indices, path):
    values = [row[i] for i in indices]
    if any(v not in (0, 1) for v in values):
        raise ValueError(f"Invalid attendance value: {path.name}")
    return any(values)


def aggregate(events, roles):
    result = []
    for p, (_, first, last) in enumerate(PERIODS):
        length = last - first + 1
        groups = [
            {"weekly": {k: [0] * length for k in METRICS},
             "roles": {mode: {role: [0] * length for role in ROLE_LABELS}
                       for mode in ("小排", "合併")},
             "active": {mode: 0 for mode in ("小排", "合併")}}
            for _ in range(10)
        ]
        for name, periods in events.items():
            meetings = periods.get(p)
            if not meetings:
                continue
            locations = [(week, group) for per_meeting in meetings.values()
                         for week, places in per_meeting.items()
                         for group in places if group is not None]
            if locations:
                latest = max(w for w, _ in locations)
                group = min(g for w, g in locations if w == latest)
            else:
                group = 9
            role_values = roles[p].get((name, group), set())
            role = next(iter(role_values)) if len(role_values) == 1 else "未註明"
            small, out, incoming, child = (set(meetings[m]) for m in MEETINGS)
            combined = small | out | incoming
            values = {
                "小排": small, "出訪": out, "受訪": incoming,
                "合併": combined, "只有家聚會": (out | incoming) - small,
                "兒童兩項聯集": (small | child) if role == "兒童" else set(),
            }
            for target in (groups[0], groups[group]):
                for key, weeks in values.items():
                    for week in weeks:
                        target["weekly"][key][week - first] += 1
                for weeks in (small, out, incoming):
                    for week in weeks:
                        target["weekly"]["三項人次"][week - first] += 1
                for mode, weeks in (("小排", small), ("合併", combined)):
                    target["active"][mode] += bool(weeks)
                    for week in weeks:
                        target["roles"][mode][role][week - first] += 1
        for week in range(length):
            for key in METRICS:
                assert groups[0]["weekly"][key][week] == sum(
                    groups[g]["weekly"][key][week] for g in range(1, 10)
                )
            for group in groups:
                w = group["weekly"]
                assert w["合併"][week] == w["小排"][week] + w["只有家聚會"][week]
                assert w["三項人次"][week] == w["小排"][week] + w["出訪"][week] + w["受訪"][week]
                for mode in ("小排", "合併"):
                    assert group["weekly"][mode][week] == sum(
                        group["roles"][mode][r][week] for r in ROLE_LABELS
                    )
        result.append({"year": PERIODS[p][0], "first": first, "last": last, "groups": groups})
    return {"periods": result}


def build(downloads):
    events = defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: defaultdict(set))))
    role_data = [defaultdict(set) for _ in PERIODS]
    for meeting in MEETINGS:
        for group, path in group_files(downloads, meeting, "2024-12-30-2026-12-21").items():
            for columns, it in rows(path):
                if not all((2025, w) in columns for w in range(1, 53)):
                    raise ValueError(f"Missing 2025 weeks: {path.name}")
                for row in it:
                    name = str(row[1] or "").strip()
                    if not name or row[2] != group:
                        raise ValueError(f"Invalid source row: {path.name}")
                    for week in range(1, 53):
                        if attended(row, columns[2025, week], path):
                            record(events, name, 0, meeting, week, GROUPS.index(group) + 1)
        path = downloads / f"點名報表_{meeting}_2025-12-29-2026-12-21.xlsx"
        for columns, it in rows(path):
            if not all((2026, w) in columns for w in range(1, 53)):
                raise ValueError(f"Missing 2026 weeks: {path.name}")
            for row in it:
                name = str(row[1] or "").strip()
                if not name or (row[2] is not None and row[2] not in GROUPS):
                    raise ValueError(f"Invalid source row: {path.name}")
                group = GROUPS.index(row[2]) + 1 if row[2] else None
                for week in range(1, 53):
                    if attended(row, columns[2026, week], path):
                        record(events, name, 1 if week <= 26 else 2, meeting, week, group)
    for p, span in enumerate(("202501-202512", "202601-202606", "202607-202612")):
        for group, path in group_files(downloads, "小排", span).items():
            for columns, it in rows(path):
                year, first, last = PERIODS[p]
                if set(columns) != {(year, week) for week in range(first, last + 1)}:
                    raise ValueError(f"Unexpected role period: {path.name}")
                for row in it:
                    name = str(row[1] or "").strip()
                    role = str(row[5] or "").strip()
                    if not name or row[2] != group or role not in ROLES:
                        raise ValueError(f"Invalid role source: {path.name}")
                    role_data[p][name, GROUPS.index(group) + 1].add(ROLES[role])
    return aggregate(events, role_data)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--downloads", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    args = parser.parse_args()
    data = build(args.downloads)
    args.output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    for period in data["periods"]:
        weekly = period["groups"][0]["weekly"]
        print(period["year"], period["first"], period["last"],
              round(sum(weekly["合併"]) / len(weekly["合併"]), 2))


if __name__ == "__main__":
    main()
