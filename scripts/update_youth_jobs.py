"""KOSIS 경제활동인구조사(연령별)를 받아 youth-jobs/data.json을 갱신한다.

인증키와 요청 주소는 출력하지 않는다. 자료가 이상하면 기존 파일을 그대로 두고 실패한다.
"""
import json, os, pathlib, re, sys, time, urllib.parse, urllib.request
from datetime import datetime, timedelta, timezone

OUT = pathlib.Path(__file__).resolve().parent.parent / "youth-jobs" / "data.json"
AGES = {"15 - 29세": "15-29", "20 - 24세": "20-24", "25 - 29세": "25-29",
        "30 - 34세": "30-34", "15세 이상 전체": "all"}
ITEMS = {"인구": "pop", "취업자": "emp", "실업자": "unemp", "비경제활동인구": "inact",
         "경제활동참가율": "lfpr", "실업률": "ur", "고용률": "er"}
MONTHS = 120


def fail(msg):
    print("RESULT: FAIL", msg)
    sys.exit(1)


def fetch(key):
    q = dict(method="getList", apiKey=key, itmId="ALL", objL1="ALL", format="json", jsonVD="Y",
             prdSe="M", newEstPrdCnt=str(MONTHS), orgId="101", tblId="DT_1DA7002S")
    url = "https://kosis.kr/openapi/Param/statisticsParameterData.do?" + urllib.parse.urlencode(q)
    err = ""
    for n in range(3):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
            with urllib.request.urlopen(req, timeout=90) as r:
                return json.loads(r.read().decode("utf-8"))
        except Exception as e:  # 주소에 키가 있으므로 예외 내용은 출력하지 않는다
            err = f"{type(e).__name__} {getattr(e, 'code', '')}"
            time.sleep(10 * (n + 1))
    fail("network " + err)


def main():
    key = os.environ.get("KOSIS_KEY", "").strip()
    if not key:
        fail("KOSIS_KEY 없음")
    rows = fetch(key)
    if isinstance(rows, dict):
        fail(f"KOSIS 오류 {rows.get('err')}")
    cell = {}
    for r in rows:
        a, i = AGES.get(re.sub(r"\s+", " ", r["C1_NM"]).strip()), ITEMS.get(r["ITM_NM"].strip())
        if a and i:
            try:
                cell[a, i, r["PRD_DE"]] = float(r["DT"])
            except (TypeError, ValueError):
                pass
    months = sorted({k[2] for k in cell})
    if len(months) < 25:
        fail(f"기간 부족 {len(months)}")
    data = {a: {i: [cell.get((a, i, m)) for m in months] for i in ITEMS.values()} for a in AGES.values()}
    for a in data:
        for i, v in data[a].items():
            if any(x is None for x in v[-13:]):
                fail(f"최근 13개월 결측 {a} {i}")
            if i in ("lfpr", "ur", "er") and any(x is not None and not 0 <= x <= 100 for x in v):
                fail(f"범위 이상 {a} {i}")
    old = json.loads(OUT.read_text("utf-8")) if OUT.exists() else None
    if old and old["months"][-1] > months[-1]:
        fail("기존 자료보다 오래된 자료")
    if old and old["months"] == months and old["data"] == data:
        print("RESULT: 변경 없음", months[-1])
        return
    today = datetime.now(timezone(timedelta(hours=9))).strftime("%Y-%m-%d")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"updated": today, "table": "DT_1DA7002S", "months": months, "data": data},
                              ensure_ascii=False, separators=(",", ":")) + "\n", "utf-8")
    print("RESULT: 갱신", months[0], "~", months[-1])


main()
