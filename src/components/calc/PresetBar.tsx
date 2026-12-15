/** 試算條件上方的「推薦組合」按鈕：點了把該組合帶入表單（資料來自後台推薦組合，第一組＝開頁預設） */
export default function PresetBar({ items, activeId, onPick }: { items: { id: string; name: string }[]; activeId?: string; onPick: (id: string) => void }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-col gap-2 text-xs text-t3">
      推薦組合（點一下帶入）
      <div className="flex flex-wrap gap-2">
        {items.map((p) => (
          <button key={p.id} type="button" className="chip" aria-pressed={p.id === activeId} onClick={() => onPick(p.id)}>{p.name}</button>
        ))}
      </div>
    </div>
  );
}
