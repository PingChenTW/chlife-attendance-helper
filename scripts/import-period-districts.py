"""Import paired level-3 weekly report workbooks for the September–December dashboard."""
import json
import re
import sys
from pathlib import Path
from openpyxl import load_workbook

SITE = Path(__file__).resolve().parents[1] / "public/sep-dec-2025-2026"
COLUMNS = {"sunday":"主日", "childrenSundaySeparate":"兒童主日", "prayer":"禱告",
           "homeOut":"家聚會出訪", "homeIn":"家聚會受訪", "smallGroup":"小排",
           "morning":"晨興", "gospel":"福音出訪", "lifeStudy":"生命讀經", "baptism":"當週受浸"}
DIRECT = "大組直屬／未註明小區"
ENDED = "已結束區排"
DELETED = "已刪除區排"


def district_label(text, group):
    if text == group + "(大區直屬)":
        return DIRECT
    if re.fullmatch(r"\(已結束的區排\s*\d+\s*個\)", text):
        return ENDED
    if re.fullmatch(r"\(已刪除的區排 #\d+\)", text):
        return DELETED
    if re.fullmatch(r"(?:[1-8]\d{2}|青[一二三四五六七八]\d?)區", text):
        return text
    raise ValueError(f"Unrecognized district label in {group}")


def read_week(book_path, week, report):
    year, number = int(week["date"][:4]), week["week"]
    book = load_workbook(book_path, read_only=True, data_only=True)
    try:
        rows = iter(book.active.values)
        assert f"{year}年 第{number}週 / 範圍=全召會" in next(rows)[0]
        next(rows)
        headers = next(rows)
        assert headers[:2] == ("大區", "區")
        indexes = [headers.index(COLUMNS[field]) for field in report["fields"]]
        groups = [{} for _ in report["groups"]]
        unassigned_deleted = [0] * len(indexes)
        grand = None
        group = None
        for row in rows:
            if not any(v is not None for v in row):
                continue
            values = [row[i] for i in indexes]
            assert all(type(n) is int and n >= 0 for n in values)
            if "合計" in row[:2]:
                assert grand is None
                grand = values
                continue
            if row[0]:
                group = report["groups"].index(row[0])
            assert group
            label = district_label(row[1], report["groups"][group])
            # Deleted rows at the foot of the sheet sit outside the merged group headings.
            if label == DELETED and not row[0]:
                unassigned_deleted = [a+b for a,b in zip(unassigned_deleted, values)]
                continue
            assert label not in groups[group]
            groups[group][label] = values
        assert grand == week["rows"][0], (week["date"], "church totals differ")
        differences = []
        for g, districts in enumerate(groups[1:], 1):
            totals = list(map(sum, zip(*districts.values())))
            assert len(totals) == len(indexes)
            gap = [official - counted for official, counted in zip(week["rows"][g], totals)]
            if any(gap):
                differences.append((g, gap))
        if any(unassigned_deleted):
            assert len(differences) == 1 and differences[0][1] == unassigned_deleted, (week["date"], "unassigned deleted rows")
            g, values = differences[0]
            assert DELETED not in groups[g]
            groups[g][DELETED] = values
        else:
            assert not differences, (week["date"], "district totals differ")
        return groups
    finally:
        book.close()


def main(folder):
    report = json.loads((SITE / "weekly.json").read_text("utf8"))
    core = json.loads((SITE / "core.json").read_text("utf8"))
    profiles = json.loads((SITE / "profiles.json").read_text("utf8"))
    fields = report["fields"]
    groups = [{} for _ in report["groups"]]
    paired = set.intersection(*({w["week"] for w in report["weeks"] if w["date"].startswith(y)}
                                for y in ("2025", "2026")))
    def district(g, label):
        return groups[g].setdefault(label, {"weeks": {}, "core": [0, 0]})
    for week in report["weeks"]:
        if week["week"] not in paired:
            continue
        date = week["date"]
        path = folder / f"週報_{date[:4]}_W{week['week']}.xlsx"
        by_group = read_week(path, week, report)
        for g, districts in enumerate(by_group):
            for label, values in districts.items():
                for field, info in report.get("aggregateOnly", {}).items():
                    if int(date[:4]) == info["year"]:
                        values[fields.index(field)] = None
                district(g, label)["weeks"][date] = values
    threshold = (len(paired) * 3 * 70 + 99) // 100
    for p in [*core["people"], *core["review"]]:
        counts = district(p["group"], p["district"] or DIRECT)["core"]
        for y, attendance in enumerate(p["counts"]):
            counts[y] += int(sum(attendance) >= threshold)
    for g in range(1, len(groups)):
        for y in (0, 1):
            assert sum(d["core"][y] for d in groups[g].values()) == sum(r[y] for r in profiles["core"][g])
        def order(label):
            return (label in (DIRECT, ENDED, DELETED), label != DIRECT, label)
        groups[g] = dict(sorted(groups[g].items(), key=lambda item: order(item[0])))
    output = json.dumps({"fields":fields, "groups":groups}, ensure_ascii=False, separators=(",", ":"))
    (SITE / "districts.json").write_text(output + "\n", encoding="utf8")
    print(f"Verified {len(paired)*2} weekly reports, {len(groups)-1} groups and both core totals.")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
