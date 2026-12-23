"""KOSIS 연결 시험. 인증키와 요청 주소는 출력하지 않는다."""
import json, os, sys, urllib.parse, urllib.request

key = os.environ.get("KOSIS_KEY", "").strip()
if not key:
    print("RESULT: NO_KEY")
    sys.exit(1)
# 경제활동인구조사: 연령별 경제활동인구 총괄, 최근 13개월
q = dict(method="getList", apiKey=key, itmId="ALL", objL1="ALL", format="json", jsonVD="Y",
         prdSe="M", newEstPrdCnt="13", orgId="101", tblId="DT_1DA7002S")
url = "https://kosis.kr/openapi/Param/statisticsParameterData.do?" + urllib.parse.urlencode(q)
try:
    with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=40) as r:
        text = r.read().decode("utf-8")
except Exception as e:
    print("RESULT: NETWORK_ERROR", type(e).__name__, getattr(e, "code", ""))
    sys.exit(1)
try:
    d = json.loads(text)
except ValueError:
    print("RESULT: NOT_JSON, length", len(text))
    sys.exit(1)
if isinstance(d, dict):
    print("RESULT: API_ERROR", d.get("err"), str(d.get("errMsg", "")).replace(key, "***"))
    sys.exit(1)
print("RESULT: OK rows", len(d), d[0].get("TBL_NM"))
print("periods", sorted({r["PRD_DE"] for r in d}))
print("ages", list(dict.fromkeys(r["C1_NM"] for r in d)))
print("items", list(dict.fromkeys(r["ITM_NM"] for r in d)))
last = max(r["PRD_DE"] for r in d)
for r in d:
    if r["PRD_DE"] == last and "15" in r["C1_NM"]:
        print(last, r["C1_NM"], r["ITM_NM"], r["DT"], r.get("UNIT_NM"))
