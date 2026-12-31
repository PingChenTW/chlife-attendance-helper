"""Refresh the annual workbook and three-period downloads from public snapshots."""
import json
from collections import Counter, defaultdict
from io import BytesIO
from pathlib import Path
from statistics import mean
from zipfile import ZipFile
from xml.etree import ElementTree as ET

from openpyxl import Workbook, load_workbook
from openpyxl.chart import BarChart, Reference
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

from annual_attendance import SLUGS, MEETINGS


SITE = Path(__file__).resolve().parents[1]/"public"/"church-2025-2026"


def read(path):
    return json.loads(path.read_text("utf8"))


def sheet(book, title, widths):
    if title in book.sheetnames:
        index = book.index(book[title])
        del book[title]
        ws = book.create_sheet(title, index)
    else:
        ws = book.create_sheet(title)
    ws.sheet_view.showGridLines = False
    ws.freeze_panes = "B2"
    for i, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = width
    return ws


def line(ws, values, header=False):
    ws.append(values)
    row = ws.max_row
    ws.row_dimensions[row].height = 28
    color = "19454A" if header else ("EAF3EE" if row % 2 else "FFFFFF")
    for i, value in enumerate(values, 1):
        cell = ws.cell(row, i)
        cell.fill = PatternFill("solid", fgColor=color)
        cell.font = Font(name="Microsoft JhengHei", size=11, color="FFFFFF" if header else "183F48", bold=header)
        cell.alignment = Alignment(vertical="center")
        if isinstance(value, float):
            cell.number_format = "#,##0.0"
        elif isinstance(value, int):
            cell.number_format = "#,##0"


def summary(ws, rows, meta):
    line(ws, ["具名出席", "2025", "2026", "增減"], True)
    counts = [sum(p[6][y]>0 for p in rows) for y in range(2)]
    visits = [sum(sum(p[4+y]) for p in rows) for y in range(2)]
    def compare(label, nums):
        line(ws, [label, *nums, nums[1]-nums[0] if None not in nums else None])
    compare("不重複人數", counts)
    compare("累計人次", visits)
    compare("平均每人次數", [v/n if n else None for v, n in zip(visits, counts)])
    for j, name in enumerate(MEETINGS):
        compare(name+"人數", [sum(p[4+y][j]>0 for p in rows) for y in range(2)])
        compare(name+"人次", [sum(p[4+y][j] for p in rows) for y in range(2)])
    top = 52
    for label, low in meta["frequency"]:
        compare(f"全年出席 {label}", [sum(low<=p[6][y]<=top for p in rows) for y in range(2)])
        top = low-1
    line(ws, ["年度變化", "人數", "占比 %"], True)
    kinds = Counter(p[3] for p in rows)
    for i, label in enumerate(meta["categories"]):
        line(ws, [label, kinds[i], 100*kinds[i]/len(rows)])
    line(ws, ["兩年不重複", len(rows), 100])
    line(ws, ["兩年皆出席", sum(counts)-len(rows)])
    line(ws, ["有遷出標記（含仍出席）", sum(bool(p[8]) for p in rows)])


def preserve_caches(book, path):
    # openpyxl drops cached results. Restore only unchanged weekly/age formulas for mobile readers.
    data = BytesIO()
    book.save(data)
    ns = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    result = BytesIO()
    with ZipFile(path) as old, ZipFile(data) as new, ZipFile(result, "w") as out:
        for entry in new.infolist():
            name = entry.filename
            blob = new.read(entry)
            if name.startswith("xl/worksheets/sheet") and name in old.namelist() and b"<f>" in blob:
                before = ET.fromstring(old.read(name))
                original = {c.get("r"): c for c in before.iter(ns+"c")}
                after = ET.fromstring(blob)
                for cell in after.iter(ns+"c"):
                    f = cell.findtext(ns+"f")
                    if f is None:
                        continue
                    prev = original[cell.get("r")]
                    if prev.findtext(ns+"f") != f or prev.find(ns+"v") is None:
                        raise ValueError("Unverified formula in reference sheets")
                    cell.set("t", prev.get("t", "n"))
                    cell.find(ns+"v").text = prev.findtext(ns+"v")
                blob = ET.tostring(after, encoding="utf-8")
            out.writestr(entry, blob)
    path.write_bytes(result.getvalue())


def annual(meta, groups):
    path = SITE/"mobile-report.xlsx"
    book = load_workbook(path)
    rows = meta["people"]
    ws = sheet(book, "閱讀總覽", [30, 15, 15, 15])
    summary(ws, rows, meta)
    line(ws, ["正式週報另見「八組比較」與各組趨勢；以下為排除的原始出席筆數。"])
    line(ws, ["排除紀錄（非人數）", "2025", "26 上", "26 下"], True)
    for k, label in enumerate(["訪客／福友等代稱", "泛稱、編號或待核"]):
        line(ws, [label, *(period[0][k] for period in meta["excluded"])])
    ws = sheet(book, "人員組成", [30, 15, 15, 15])
    areas = defaultdict(list)
    for p in rows:
        areas[p[0], p[1]].append(p)
    for g, label in enumerate(groups):
        line(ws, [label, "具名統計"], True)
        summary(ws, [p for p in rows if not g or p[0] == g], meta)
        line(ws, ["排除紀錄（筆）", "2025", "26 上", "26 下"], True)
        for k, text in enumerate(["訪客／福友等代稱", "泛稱、編號或待核"]):
            line(ws, [text, *(period[g][k] for period in meta["excluded"])])
    ws = sheet(book, "小區增減", [16, 16, 13, 13]+[21]*7)
    line(ws, ["大組", "小區", "2025 人", "2026 人", *meta["categories"]], True)
    for (g,a), pp in sorted(areas.items()):
        kinds = Counter(p[3] for p in pp)
        line(ws, [groups[g], a, *(sum(p[6][y]>0 for p in pp) for y in range(2)), *(kinds[i] for i in range(7))])
    ws.auto_filter.ref = ws.dimensions
    ws = sheet(book, "分區名單", [15, 15, 15, 21, 13]+[14]*12)
    line(ws, ["大組", "小區", "遮名", "年度變化", "遷出標記",
              *(str(y)+" "+k for y in (2025,2026) for k in (*MEETINGS,"人次","週數","月份數"))], True)
    for g,a,n,k,x,y,w,m,note in rows:
        line(ws, [groups[g],a,n,meta["categories"][k],note,*x,sum(x),w[0],m[0],*y,sum(y),w[1],m[1]])
    ws.auto_filter.ref = ws.dimensions
    ws = sheet(book, "口徑說明", [84])
    for text in [
        "年度具名統計｜2025、2026 各 52 週，至 2026/12/27",
        "主日（含兒童）、一般小排、禱告。同人同週三項計 1 人、3 人次、1 週。",
        "每人每年只計入一個出席週數區間，五區間人數合計為當年不重複出席人數。",
        "同名跨組合併，依兩年最後出席地；具名福音朋友納入，代稱另列。",
        "只在今年出席為新增或恢復；只在去年出席為今年未出席或已遷出。",
        "遷出採最後歸屬地截至 2026/12/3 的標記。今年仍有出席者保留出席分類。",
        "兩年皆出席：先看三項合計增減是否達 10 人次，達標列增加或減少。",
        "其餘兩年各達 36 週且各涵蓋 10 個月列穩定聚會，否則為持續聚會。",
        "正式週報｜各組趨勢非具名統計，按主日歸月，保留高低週。",
        "生命讀經採年度週報，2025 缺 1/26；8/31 小計 518、八組 521。",
        "2026 生命讀經採 52 週，12/27 取最新數據 440 人。",
        "原站年齡統計為至少出席兩週者，2025 全年、2026 至 12/3。"
    ]:
        line(ws, [text])
    preserve_caches(book, path)


def period_book(folder, report, scope):
    book = Workbook()
    book.remove(book.active)
    groups = report["groups"]
    roles = report["roles"]
    periods = ["2025 全年", "26 上半年", "26 下半年"]
    for g in ([scope] if scope else range(9)):
        ws = sheet(book, groups[g], [21, 15, 15, 15, 15])
        line(ws, [groups[g]+"｜"+report["meeting"]+"具名出席（三期 52、26、26 週）"])
        for title, key in [("平均每週人數","weekly"), ("不重複人數","active"), ("累計人次","visits")]:
            line(ws, [title, *periods, "下減上"], True)
            for r, label in enumerate(roles+["合計"]):
                nums=[]
                for p, period in enumerate(report["summary"]):
                    values = period[g]["visits" if key=="weekly" else key]
                    n = sum(values) if label=="合計" else values[r]
                    nums.append(n/report["weeks"][p] if key=="weekly" else n)
                line(ws, [label,*nums,nums[2]-nums[1]])
                if label=="合計" and key=="active":
                    overlap=report["overlap"][g]
                    line(ws, ["兩半年皆出席", overlap, "全年去重", nums[1]+nums[2]-overlap])
        line(ws, ["週平均", "2025", "2026"], True)
        for i in range(14):
            values=[]
            for year in (2025,2026):
                values.append(mean(sum(w[g]) for k,(dt,w) in enumerate(zip(report["dates"],report["weekly"]))
                                   if dt.startswith(str(year)) and (int(dt[5:7])==i+1 if i<12 else k%52//26==i-12)))
            line(ws, [f"{i+1} 月" if i<12 else ("上半年" if i==12 else "下半年"), *values])
        line(ws, ["同名跨組合併，歸到兩年最後出席地。分期名冊只補身分。"])
        line(ws, ["主日含兒童；兒童兩項聯集不回加一般小排。"])
        chart=BarChart()
        chart.title="各身分平均每週人數"
        chart.add_data(Reference(ws,min_col=2,max_col=4,min_row=2,max_row=9),titles_from_data=True)
        chart.set_categories(Reference(ws,min_col=1,min_row=3,max_row=9))
        ws.add_chart(chart,"A49")
    ws = sheet(book, "八組比較", [18, 15, 15, 15, 15])
    for key in ("平均每週人數","不重複人數","累計人次"):
        for r,label in enumerate(["全部身分",*roles]):
            line(ws,[key, *periods, "下減上"],True)
            line(ws,[label])
            for g,name in enumerate(groups):
                values=[p[g]["active" if key=="不重複人數" else "visits"] for p in report["summary"]]
                nums=[(v[r-1] if r else sum(v))/(report["weeks"][p] if key=="平均每週人數" else 1) for p,v in enumerate(values)]
                line(ws,[name,*nums,nums[2]-nums[1]])
    ws = sheet(book, "逐週彙總", [17, 15]+[12]*8+[22])
    line(ws,["主日日期","大組",*roles,"合計"]+(["兒童兩項聯集（另列）"] if "childWeekly" in report else []),True)
    for g in ([scope] if scope else range(9)):
        for i,dt in enumerate(report["dates"]):
            v=report["weekly"][i][g]
            line(ws,[dt,groups[g],*v,sum(v)]+([report["childWeekly"][i][g]] if "childWeekly" in report else []))
    ws.auto_filter.ref=ws.dimensions
    book.save(folder/("mobile-report"+(f"-{scope}" if scope else "")+".xlsx"))


if __name__ == "__main__":
    annual(read(SITE/"people.json"),read(SITE/"summary.json")["groups"])
    for slug in SLUGS:
        folder = SITE/slug
        report = read(folder/"data.json")
        for scope in range(9 if slug == "small-groups" else 1):
            period_book(folder, report, scope)
