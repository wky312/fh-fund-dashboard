"""投信投顧公會（sitca.org.tw）ASP.NET 查詢頁的小工具：GET 取 hidden 欄位 → POST 帶選項 → 取回表格。"""
import re, requests
from html.parser import HTMLParser

BASE = "https://www.sitca.org.tw/ROC/Industry/"
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130 Safari/537.36"}


def _hidden(html):
    return {m.group(1): m.group(2) for m in re.finditer(r'<input[^>]*type="hidden"[^>]*name="([^"]+)"[^>]*value="([^"]*)"', html)}


def query(page, fields, session=None, button=None):
    s = session or requests.Session()
    s.headers.update(UA)
    r = s.get(BASE + page + ".aspx", timeout=30); r.raise_for_status()
    data = _hidden(r.text)
    data.update({f"ctl00$ContentPlaceHolder1${k}": v for k, v in fields.items()})
    if button:
        data[f"ctl00$ContentPlaceHolder1${button}"] = "查詢"
    r = s.post(BASE + page + ".aspx", data=data, timeout=60); r.raise_for_status()
    return r.text


class _T(HTMLParser):
    def __init__(self):
        super().__init__(); self.tables, self.cur, self.row, self.cell, self.depth = [], None, None, None, 0
    def handle_starttag(self, tag, a):
        if tag == "table": self.cur = []; self.tables.append(self.cur)
        elif tag == "tr" and self.cur is not None: self.row = []
        elif tag in ("td", "th") and self.row is not None: self.cell = []
    def handle_endtag(self, tag):
        if tag in ("td", "th") and self.cell is not None and self.row is not None:
            self.row.append(" ".join("".join(self.cell).split())); self.cell = None
        elif tag == "tr" and self.row is not None and self.cur is not None:
            self.cur.append(self.row); self.row = None
    def handle_data(self, d):
        if self.cell is not None: self.cell.append(d)


def tables(html):
    p = _T(); p.feed(html); return [t for t in p.tables if t]
