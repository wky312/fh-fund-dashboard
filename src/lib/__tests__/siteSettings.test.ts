import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { checkPassword, clearFails, failDelayMs, makeToken, recordFail, tooManyFails, verifyToken } from "../adminAuth";
import { cleanContact, cleanFeatured, cleanPortfolios, cleanSetting, cleanUrl, DEFAULT_SETTINGS } from "../siteSettings";

const ids = new Set(["03", "12", "10", "05"]);

describe("cleanUrl / cleanContact", () => {
  it("只接受 http(s)；空字串＝未設定", () => {
    expect(cleanUrl("")).toEqual({ ok: true, value: "" });
    expect(cleanUrl("https://line.me/ti/p/abc#~").ok).toBe(true);
    expect(cleanUrl("javascript:alert(1)").ok).toBe(false);
    expect(cleanUrl("not a url").ok).toBe(false);
  });
  it("驗證電話與 Email", () => {
    expect(cleanContact({ lineUrl: "", openAccountUrl: "", phone: "02-8161-6786", email: "a@b.com.tw" }).ok).toBe(true);
    expect(cleanContact({ lineUrl: "", openAccountUrl: "", phone: "<script>", email: "" }).ok).toBe(false);
    expect(cleanContact({ lineUrl: "", openAccountUrl: "", phone: "", email: "bad" }).ok).toBe(false);
    expect(cleanContact(null).ok).toBe(false);
  });
});

describe("cleanFeatured", () => {
  it("清理字串、檢查基金代號與重複", () => {
    const r = cleanFeatured({ theme: " 本期 ", items: [{ id: "03", tag: " 台股 ", reason: " 理由 " }] }, { fundIds: ids });
    expect(r).toEqual({ ok: true, value: { theme: "本期", items: [{ id: "03", tag: "台股", reason: "理由" }] } });
    expect(cleanFeatured({ theme: "", items: [{ id: "99", tag: "", reason: "" }] }, { fundIds: ids }).ok).toBe(false);
    expect(cleanFeatured({ theme: "", items: [{ id: "03", tag: "", reason: "" }, { id: "03", tag: "", reason: "" }] }).ok).toBe(false);
    expect(cleanFeatured({ theme: "", items: [{ id: "", tag: "", reason: "" }] }).ok).toBe(false);
  });
  it("預設值本身合格", () => {
    expect(cleanFeatured(DEFAULT_SETTINGS.featured).ok).toBe(true);
    expect(cleanContact(DEFAULT_SETTINGS.contact).ok).toBe(true);
    expect(cleanPortfolios(DEFAULT_SETTINGS.portfolios).ok).toBe(true);
  });
});

describe("cleanPortfolios", () => {
  const mc = { id: "a", type: "mother-child", tag: "t", name: "N", reason: "r", origin: "12", initial: 1_000_000, days: [16, 6], mode: "std", years: 5, targets: [{ fund: "03", amount: 10000, tp: 15 }] };
  const dca = { id: "b", type: "dca", tag: "t", name: "N", reason: "r", fund: "03", amount: 10000, days: [6], years: 5 };
  it("接受合法的兩種類型，扣款日排序去重", () => {
    const r = cleanPortfolios({ items: [mc, dca] }, { fundIds: ids });
    expect(r.ok && r.value.items[0]).toMatchObject({ type: "mother-child", days: [6, 16] });
  });
  it("擋掉不合法的輸入", () => {
    const bad = (o: object) => cleanPortfolios({ items: [{ ...mc, ...o }] }, { fundIds: ids }).ok;
    expect(bad({ origin: "99" })).toBe(false);
    expect(bad({ initial: 100_000 })).toBe(false);
    expect(bad({ days: [] })).toBe(false);
    expect(bad({ days: [32] })).toBe(false);
    expect(bad({ mode: "x" })).toBe(false);
    expect(bad({ mode: "custom" })).toBe(false); // 缺 r
    expect(bad({ targets: [] })).toBe(false);
    expect(bad({ targets: [{ fund: "12", amount: 10000, tp: null }] })).toBe(false); // 標的＝原始基金
    expect(bad({ targets: [{ fund: "03", amount: 2000, tp: null }] })).toBe(false);
    expect(bad({ name: " " })).toBe(false);
    expect(bad({ years: 0 })).toBe(false);
    expect(cleanPortfolios({ items: [{ ...dca, amount: 3500 }] }, { fundIds: ids }).ok).toBe(false); // 非千元倍數
    expect(cleanPortfolios({ items: [{ ...dca, type: "x" }] }).ok).toBe(false);
  });
  it("cleanSetting 擋未知項目", () => {
    expect(cleanSetting("nope", {}).ok).toBe(false);
  });
});

describe("adminAuth", () => {
  const OLD = { ...process.env };
  beforeEach(() => { process.env.ADMIN_PASSWORD = "correct horse"; process.env.ADMIN_SESSION_SECRET = "s3cret"; });
  afterEach(() => { process.env = { ...OLD }; });
  it("密碼比對", () => {
    expect(checkPassword("correct horse")).toBe(true);
    expect(checkPassword("correct horsE")).toBe(false);
    expect(checkPassword("")).toBe(false);
    delete process.env.ADMIN_PASSWORD;
    expect(checkPassword("anything")).toBe(false);
  });
  it("token：有效、過期、被竄改", () => {
    const now = Date.UTC(2026, 10, 30);
    const t = makeToken(now);
    expect(verifyToken(t, now + 1000)).toBe(true);
    expect(verifyToken(t, now + 8 * 86400_000)).toBe(false); // 超過 7 天
    const [v, exp, sig] = t.split(".");
    expect(verifyToken(`${v}.${Number(exp) + 99999}.${sig}`, now)).toBe(false); // 改過期時間
    expect(verifyToken(`${v}.${exp}.${sig.slice(0, -2)}xx`, now)).toBe(false);
    expect(verifyToken(undefined)).toBe(false);
    expect(verifyToken("garbage")).toBe(false);
  });
  it("換 session secret 後舊 token 失效", () => {
    const t = makeToken();
    process.env.ADMIN_SESSION_SECRET = "other";
    expect(verifyToken(t)).toBe(false);
  });
  it("失敗限流依來源分開：一個來源被鎖不影響其他來源，成功後清除", () => {
    const now = Date.now();
    expect(tooManyFails("1.1.1.1", now)).toBe(false);
    for (let i = 0; i < 8; i++) recordFail("1.1.1.1", now);
    expect(tooManyFails("1.1.1.1", now)).toBe(true);
    expect(tooManyFails("2.2.2.2", now)).toBe(false); // 攻擊者鎖自己，管理者不受影響
    expect(tooManyFails("1.1.1.1", now + 11 * 60_000)).toBe(false); // 10 分鐘後解除
    clearFails("1.1.1.1");
    expect(tooManyFails("1.1.1.1", now)).toBe(false);
  });
  it("失敗延遲逐次加長、有上限", () => {
    const now = Date.now();
    expect(failDelayMs("9.9.9.9", now)).toBe(800);
    recordFail("9.9.9.9", now); expect(failDelayMs("9.9.9.9", now)).toBe(800);
    recordFail("9.9.9.9", now); expect(failDelayMs("9.9.9.9", now)).toBe(1600);
    for (let i = 0; i < 6; i++) recordFail("9.9.9.9", now);
    expect(failDelayMs("9.9.9.9", now)).toBe(8000);
    clearFails("9.9.9.9");
  });
  it("全站失敗過多只會讓『輸錯』更慢，不會封鎖任何來源", () => {
    const now = Date.now() + 100 * 60_000; // 避開前面測試留下的紀錄
    for (let i = 0; i < 30; i++) recordFail(`ip-${i}`, now); // 輪換 30 個來源各錯一次
    expect(tooManyFails("clean-admin", now)).toBe(false); // 乾淨來源不被封鎖
    expect(failDelayMs("clean-admin", now)).toBeGreaterThan(800); // 但輸錯會被額外減速
    expect(failDelayMs("clean-admin", now + 11 * 60_000)).toBe(800); // 過了時間窗就恢復
  });
  it("來源表有硬上限：灌入大量不同來源不會無限成長", () => {
    const now = Date.now() + 200 * 60_000;
    for (let i = 0; i < 6000; i++) recordFail(`flood-${i}`, now);
    expect(tooManyFails("flood-0", now)).toBe(false); // 最舊的已被丟掉
    for (let i = 0; i < 8; i++) recordFail("flood-latest", now);
    expect(tooManyFails("flood-latest", now)).toBe(true); // 最新的仍有效
  });
});
