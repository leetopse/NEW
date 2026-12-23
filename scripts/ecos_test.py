"""한국은행 ECOS 연결 시험. 인증키와 요청 주소는 출력하지 않는다."""
import json, os, sys, urllib.parse, urllib.request
from datetime import date

key = os.environ.get("ECOS_KEY", "").strip()
if not key:
    print("RESULT: NO_KEY")
    sys.exit(1)


def get(path):
    url = "https://ecos.bok.or.kr/api/" + path.replace("{K}", urllib.parse.quote(key, safe=""))
    try:
        with urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=40) as r:
            d = json.loads(r.read().decode("utf-8"))
    except Exception as e:  # 주소에 키가 있으므로 예외 내용은 출력하지 않는다
        print("RESULT: NETWORK_ERROR", type(e).__name__, getattr(e, "code", ""))
        sys.exit(1)
    if "RESULT" in d:
        print("RESULT: API_ERROR", d["RESULT"].get("CODE"), str(d["RESULT"].get("MESSAGE", "")).replace(key, "***"))
        sys.exit(1)
    return d


rows = get("KeyStatisticList/{K}/json/kr/1/100")["KeyStatisticList"]["row"]
print("RESULT: OK 100대 지표", len(rows))
for r in rows:
    print("|".join(str(r.get(k)) for k in ("CLASS_NAME", "KEYSTAT_NAME", "DATA_VALUE", "CYCLE", "UNIT_NAME")))
y = date.today().year
rows = get(f"StatisticSearch/{{K}}/json/kr/1/100/722Y001/M/{y - 1}01/{y}12/0101000")["StatisticSearch"]["row"]
print("RESULT: OK 기준금리", [(r["TIME"], r["DATA_VALUE"]) for r in rows])
