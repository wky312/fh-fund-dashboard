"""用 ../composite/scene.html 的版型與繪圖函式，加上本資料夾的 scenes.js 組成 scene.html。"""
from pathlib import Path

HERE = Path(__file__).parent
base = (HERE.parent / "composite/scene.html").read_text(encoding="utf-8").replace("\r\n", "\n")
head = base[:base.index("// ---------- scenes ----------")].replace('href="node_modules/', 'href="../composite/node_modules/')
main = base[base.index("// ---------- main ----------"):]
for a, b in [
    ("sc.id==='s9'?1", "sc.id==='s10'?1"),
    ("!['s2','s9'].includes(sc.id)", "!['s2','s10'].includes(sc.id)"),
    ('src="logo.png"', 'src="../composite/logo.png"'),
    ("letter-spacing:3px\">複合投資法<", "letter-spacing:3px\">定時定額<"),
]:
    assert a in main, a
    main = main.replace(a, b)
(HERE / "scene.html").write_text(head + (HERE / "scenes.js").read_text(encoding="utf-8") + "\n" + main, encoding="utf-8", newline="\n")
print("scene.html ok")
