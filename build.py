"""Joins src/ into one index.html. Use: python3 build.py"""
import re
from pathlib import Path
R = Path(__file__).parent; S = lambda n: (R / "src" / n).read_text(encoding="utf-8")
core = re.sub(r"^export ", "", S("core.js"), flags=re.M)
html = S("template.html").replace("/*CORE*/", core).replace("/*APP*/", S("app.js"))
(R / "index.html").write_text(html, encoding="utf-8"); print(len(html) // 1024, "KB")
