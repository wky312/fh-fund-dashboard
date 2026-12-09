"""由兩支影片的 narration.json 產生給錄音者的 Word 稿。"""
import json
from pathlib import Path

from docx import Document
from docx.oxml.ns import qn
from docx.shared import Pt, RGBColor

HERE = Path(__file__).parent
OUT = HERE.parent / "docs/video"

for folder, prefix, title in [("dca", "dca", "定時定額"), ("composite", "composite", "複合投資法")]:
    scenes = json.loads((HERE / folder / "narration.json").read_text(encoding="utf-8"))
    doc = Document()
    st = doc.styles["Normal"]
    st.font.name = "Microsoft JhengHei"
    st.element.rPr.rFonts.set(qn("w:eastAsia"), "微軟正黑體")
    st.font.size = Pt(13)
    doc.add_heading(f"{title}｜影片錄音稿", level=1)
    for tip in [
        f"請一段錄一個檔，共 {len(scenes)} 個檔，檔名照各段標題（例如 {prefix}_01.mp3）。",
        "同一段內，每一行之間停約半秒；標示（停頓）的地方停約一秒。",
        "照稿念，不加字、不改字。若要改稿，請一併告知。",
        "全部用同一個聲音、同樣語速；格式 MP3 或 WAV，不要加背景音樂。",
    ]:
        doc.add_paragraph(tip, style="List Bullet")
    for n, s in enumerate(scenes, 1):
        doc.add_heading(f"{prefix}_{n:02d}", level=2)
        for line in s["lines"]:
            p = doc.add_paragraph()
            if line.get("before"):
                r = p.add_run("（停頓）")
                r.font.color.rgb = RGBColor(0xB0, 0x22, 0x2B)
            p.add_run(line["sub"])
    path = OUT / f"{title}-錄音稿.docx"
    doc.save(path)
    chars = sum(len(l["sub"]) for s in scenes for l in s["lines"])
    print(path, len(scenes), "段", chars, "字")
