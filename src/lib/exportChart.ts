// 把頁面上的 SVG 走勢圖輸出成 PNG（含標題、圖例、免責聲明），供下載 / 分享。
// 做法：複製 SVG → 把 CSS 變數 / color-mix 等換成實際算出的顏色 → 包進有底色的外層 SVG → 畫到 canvas。

export type ExportLegend = { name: string; color: string; value?: string; dash?: boolean; valueColor?: string };
/** 圖例改成「名稱｜數值」表格（一列一檔），兩個欄位標題 */
export type ExportTable = { nameHead: string; valueHead: string };

const FONT = "'Noto Sans TC','Microsoft JhengHei','PingFang TC',sans-serif";
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** 任意 CSS 顏色（含 var()）換成瀏覽器實際算出的值 */
export function resolveColor(css: string): string {
  const el = document.createElement("i");
  el.style.color = css;
  document.body.appendChild(el);
  const v = getComputedStyle(el).color;
  el.remove();
  return v;
}
export function toHex(css: string): string {
  const c = document.createElement("canvas");
  c.width = c.height = 1;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = resolveColor(css);
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
  return `#${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}`;
}

export async function chartToPng(svg: SVGSVGElement, o: { title: string; subtitle?: string; legend: ExportLegend[]; footer?: string; table?: ExportTable }): Promise<Blob> {
  const vb = svg.viewBox.baseVal;
  const W = Math.round(vb.width), H = Math.round(vb.height);
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const src = [svg, ...svg.querySelectorAll("*")], dst = [clone, ...clone.querySelectorAll("*")];
  src.forEach((s, i) => {
    const d = dst[i] as SVGElement;
    const cs = getComputedStyle(s);
    d.removeAttribute("style");
    d.removeAttribute("class");
    if (d instanceof SVGTextElement) {
      d.setAttribute("fill", cs.fill);
      d.setAttribute("font-family", FONT);
    } else if (d instanceof SVGRectElement) {
      d.setAttribute("fill", cs.fill); // 區段底色（bands）用 CSS 變數上色，移除 style 後要補回
    } else if (d instanceof SVGPathElement || d instanceof SVGLineElement) {
      d.setAttribute("fill", cs.fill);
      d.setAttribute("stroke", cs.stroke);
      d.setAttribute("stroke-width", cs.strokeWidth);
      d.setAttribute("stroke-opacity", cs.strokeOpacity);
      if (cs.strokeDasharray && cs.strokeDasharray !== "none") d.setAttribute("stroke-dasharray", cs.strokeDasharray);
    }
  });
  const top = o.subtitle ? 62 : 44;
  clone.setAttribute("x", "0");
  clone.setAttribute("y", String(top));
  clone.setAttribute("width", String(W));
  clone.setAttribute("height", String(H));

  const cs = getComputedStyle(document.body);
  const bg = cs.backgroundColor, t1 = cs.color, t3 = resolveColor("var(--t3)"), ln = resolveColor("var(--line)");
  const legendTop = top + H + 14;
  const tb = o.table;
  const ROW = 28, HEAD = 26;
  let total: number, legend: string;
  if (tb) {
    // 表格式圖例：一列一檔，名稱靠左、數值靠右，方便客戶對照
    total = legendTop + HEAD + o.legend.length * ROW + 30;
    legend = `<text x="12" y="${legendTop + 17}" font-size="12" fill="${t3}" font-family="${FONT}">${esc(tb.nameHead)}</text>` +
      `<text x="${W - 12}" y="${legendTop + 17}" font-size="12" fill="${t3}" text-anchor="end" font-family="${FONT}">${esc(tb.valueHead)}</text>` +
      `<line x1="12" x2="${W - 12}" y1="${legendTop + HEAD}" y2="${legendTop + HEAD}" stroke="${t1}" stroke-width="1"/>` +
      o.legend.map((l, i) => {
        const y = legendTop + HEAD + i * ROW;
        return `<line x1="12" x2="30" y1="${y + ROW / 2}" y2="${y + ROW / 2}" stroke="${l.color}" stroke-width="3"${l.dash ? ' stroke-dasharray="4 3"' : ""}/>` +
          `<text x="38" y="${y + ROW / 2 + 5}" font-size="14" fill="${t1}" font-family="${FONT}">${esc(l.name)}</text>` +
          `<text x="${W - 12}" y="${y + ROW / 2 + 5}" font-size="14" font-weight="700" text-anchor="end" fill="${l.valueColor ?? t1}" font-family="${FONT}">${esc(l.value ?? "")}</text>` +
          `<line x1="12" x2="${W - 12}" y1="${y + ROW}" y2="${y + ROW}" stroke="${ln}" stroke-width="1"/>`;
      }).join("");
  } else {
  const colW = Math.max(220, Math.floor(W / Math.max(1, Math.min(2, o.legend.length))));
  const perRow = Math.max(1, Math.floor(W / colW));
  const rows = Math.ceil(o.legend.length / perRow);
  total = legendTop + rows * 24 + 26;
  legend = o.legend.map((l, i) => {
    const x = (i % perRow) * colW + 12, y = legendTop + Math.floor(i / perRow) * 24 + 12;
    return `<line x1="${x}" x2="${x + 18}" y1="${y}" y2="${y}" stroke="${l.color}" stroke-width="3"${l.dash ? ' stroke-dasharray="4 3"' : ""}/>` +
      `<text x="${x + 26}" y="${y + 4}" font-size="13" fill="${t1}" font-family="${FONT}">${esc(l.name)}${l.value ? `  ${esc(l.value)}` : ""}</text>`;
  }).join("");
  }
  const outer = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${total}" viewBox="0 0 ${W} ${total}">` +
    `<rect width="${W}" height="${total}" fill="${bg}"/>` +
    `<text x="12" y="26" font-size="17" font-weight="700" fill="${t1}" font-family="${FONT}">${esc(o.title)}</text>` +
    (o.subtitle ? `<text x="12" y="46" font-size="12" fill="${t3}" font-family="${FONT}">${esc(o.subtitle)}</text>` : "") +
    new XMLSerializer().serializeToString(clone) + legend +
    `<text x="12" y="${total - 8}" font-size="10.5" fill="${t3}" font-family="${FONT}">${esc(o.footer ?? "歷史資料回測，僅供參考，不代表未來績效，也不構成投資建議。")}</text></svg>`;

  const img = new Image();
  await new Promise<void>((res, rej) => { img.onload = () => res(); img.onerror = () => rej(new Error("圖片轉換失敗")); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(outer)}`; });
  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = W * scale; canvas.height = total * scale;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(scale, scale);
  ctx.drawImage(img, 0, 0, W, total);
  return await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("輸出失敗"))), "image/png"));
}

export function downloadBlob(blob: Blob, name: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
