"""公式資料から体験版向けの全国集計を作成する。"""
import json, math, sys
from collections import defaultdict
from pathlib import Path
import openpyxl

if len(sys.argv) != 3:
    raise SystemExit('使い方: python export-national.py 全国の医療費.xlsx 診療行為別構成割合.json')
book = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
tables = [list(book.worksheets[i].iter_rows(values_only=True)) for i in (5, 4, 3, 9)]
titles = ('入院外医療費', '入院外日数', '入院外件数', '施設数')
for table, title in zip(tables, titles):
    if table[0][0] != title:
        raise ValueError('公式資料の表が一致しません: ' + title)
months = {i: str(v) for i, v in enumerate(tables[0][2]) if str(v).isdigit() and len(str(v)) == 6 and 1 <= int(str(v)[4:]) <= 12}
if any(any(str(table[2][i]) != month for i, month in months.items()) for table in tables[1:]):
    raise ValueError('年月が一致しません')
years = defaultdict(list)
for i, month in months.items():
    year, m = int(month[:4]), int(month[4:])
    years[year if m >= 4 else year - 1].append((i, month))
maps = []
for table in tables:
    rows, active = {}, False
    for row in table:
        if row[0] not in (0, '0'): continue
        if row[10]:
            active = row[10] == '医科診療所'
            if active: rows['総数'] = row
        elif active and row[11]: rows[str(row[11]).strip()] = row
    maps.append(rows)
rows = []
for year, entries in sorted(years.items()):
    expected = {f'{year if m >= 4 else year+1}{m:02}' for m in list(range(4,13))+list(range(1,4))}
    if len(entries) != 12 or {m for _,m in entries} != expected: continue
    for specialty in maps[0]:
        sums = []
        for table in maps:
            values = [table.get(specialty, ())[i] if specialty in table else None for i,_ in entries]
            sums.append(sum(values) if all(isinstance(v,(int,float)) and math.isfinite(v) and v >= 0 for v in values) else None)
        cost, visits, claims, facility_sum = sums
        facilities = facility_sum / 12 if facility_sum is not None else None
        def div(a,b): return a/b if a is not None and b is not None and b > 0 else None
        rows.append({'year':year,'specialty':specialty,'facilities':facilities,'cost':cost,'visits':visits,'claims':claims,'annualCostPerFacility':div(cost,facilities),'monthlyVisitsPerFacility':div(div(visits,facilities),12),'costPerVisit':div(cost,visits),'costPerClaim':div(cost,claims),'dailyPatients':div(div(visits,facilities),264)})
procedures = json.loads(Path(sys.argv[2]).read_text(encoding='utf-8-sig'))
if not rows or not procedures: raise ValueError('集計値がありません')
output = {'rows':rows,'procedures':procedures,'sourceUrl':'https://www.mhlw.go.jp/bunya/iryouhoken/iryouhoken03/xls/2018a.xlsx'}
Path('public/national.json').write_text(json.dumps(output,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
print(f"年度別 {len(rows)}行、診療行為 {len(procedures)}行、{Path('public/national.json').stat().st_size:,} bytes")
