"""Independent reference numbers, built a different way. Use: python3 tests/make_reference.py"""
import json
from pathlib import Path
# The same example study, totalled line by line in plain Python with day-level spending.
P, S, V, SA, MB = 300, 40, 9, 2, 3
steps = [("protocol", 5), ("startup", 6), ("enrol", 14), ("treat", 6), ("clean", 2.5), ("report", 3)]
t = {}; t["protocol"] = (0, 5); t["startup"] = (5, 11); t["enrol"] = (5, 19); t["treat"] = (19, 25); t["clean"] = (25, 27.5); t["report"] = (27.5, 30.5)
end = 30.5
import math
mon = S * math.ceil(end / MB)
lines = [P * 14000, P * V * 420, S * 22000, mon * 2600, P * V * SA * 240, P * 3100,
         1 * end * 13000, 2.5 * end * 10500, 1.2 * end * 9000, .8 * end * 12000, .5 * end * 16000, 95000, 40000, 60000]
direct = sum(lines); over = direct * .28; res = (direct + over) * .1
out = {"end": end, "monvisits": mon, "direct": direct, "total": direct + over + res, "monthly": [], "critical": ["protocol", "enrol", "treat", "clean", "report"]}
# Day-level spending, then summed into months
where = {0: ("enrol", "grow"), 1: ("enrol", 1), 2: ("startup", 1), 3: ("monitor", 1), 4: ("enrol", 1), 5: ("enrol", "grow")}
span = {"setup": t["protocol"], "startup": t["startup"], "enrol": t["enrol"], "monitor": (t["startup"][0], t["clean"][0]), "visits": (t["enrol"][0], t["treat"][1]), "clean": t["clean"], "report": t["report"], "spread": (0, end)}
plan = [("enrol", "grow", P * 14000), ("visits", 1, P * V * 420), ("startup", 1, S * 22000), ("monitor", 1, mon * 2600), ("visits", 1, P * V * SA * 240), ("enrol", "grow", P * 3100)]
plan += [("spread", 1, x) for x in lines[6:11]] + [("setup", 1, x) for x in lines[11:]]
N = 31; step_days = 20000; cur = [0.0] * N
for key, shape, amt in plan:
    a, b = span[key]; ws = []
    for i in range(step_days):
        lo = a + (b - a) * i / step_days; hi = a + (b - a) * (i + 1) / step_days; mid = (lo + hi) / 2
        rel = (mid - a) / (b - a); w = (4 * rel * (1 - rel) + .25) if shape == "grow" else 1
        ws.append((mid, (hi - lo) * w))
    tot = sum(w for _, w in ws)
    for mid, w in ws: cur[min(N - 1, int(mid))] += amt * w / tot
f = 1 + (over + res) / direct
out["monthly"] = [round(v * f, 6) for v in cur]
Path(__file__).with_name("reference.json").write_text(json.dumps(out, indent=1)); print({k: v for k, v in out.items() if k != "monthly"})
