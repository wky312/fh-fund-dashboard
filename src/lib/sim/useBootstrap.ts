"use client";
/** 未來情境模擬的 client hook：載入淨值 → 組工作 → Worker 池平行跑（失敗時主執行緒分批備援）→ 彙總。 */
import { useCallback, useEffect, useRef, useState } from "react";
import { loadRaw } from "../engine/load";
import type { FundInfo } from "../engine/market";
import type { ContractSpec } from "../engine/specs";
import type { FundLite } from "../scenarios/events";
import { aggregate, type SimSummary } from "./aggregate";
import { assess, type Adequacy } from "./history";
import { buildJob, DEFAULT_PATHS, type SimSettings } from "./job";
import { withProxy, type ProxyIndex, type ProxySeries } from "./proxy";
import { DEFAULT_SEED } from "./rng";
import { runPath, type PathOut, type SimJob } from "./runPaths";
import { monthEnds } from "./synth";

export type SimState =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "blocked"; adequacy: Adequacy }
  | { status: "running"; done: number; total: number; adequacy: Adequacy }
  | { status: "done"; summary: SimSummary; paths: PathOut[]; adequacy: Adequacy; settings: SimSettings; dates: string[]; ms: number; dropped: string[] }
  | { status: "error"; message: string };

type RunArgs = { contracts: ContractSpec[]; ids: string[]; infos: Record<string, FundInfo>; funds: Record<string, FundLite>; latest: string; settings: SimSettings; paths?: number };

function workerCount(): number {
  const hc = typeof navigator !== "undefined" ? navigator.hardwareConcurrency || 4 : 4;
  return Math.max(1, Math.min(8, hc - 1));
}

/** 用 Worker 池跑；任何 Worker 建立或執行失敗都改回主執行緒（同樣的 seed，結果相同） */
function runPool(job: SimJob, total: number, onProgress: (n: number) => void, isLive: () => boolean, register: (stop: () => void) => void): Promise<PathOut[]> {
  const out: PathOut[] = new Array(total);
  let done = 0;
  const mainThread = (from: number): Promise<PathOut[]> =>
    new Promise((resolve, reject) => {
      const me = monthEnds(job.dates);
      let i = from;
      const tick = () => {
        try {
          if (!isLive()) return resolve(out);
          const stop = Math.min(total, i + 10);
          for (; i < stop; i++) if (!out[i]) { out[i] = runPath(job, i, me); done++; }
          onProgress(done);
          if (i < total) setTimeout(tick, 0);
          else resolve(out);
        } catch (e) {
          reject(e); // 例外交給 run() 顯示錯誤，不讓畫面卡在「模擬中」
        }
      };
      tick();
    });

  let workers: Worker[] = [];
  try {
    const W = workerCount();
    workers = Array.from({ length: W }, () => new Worker(new URL("./sim.worker.ts", import.meta.url)));
    const runId = Math.floor(Math.random() * 1e9);
    return new Promise((resolve, reject) => {
      let finished = 0;
      let failed = false;
      const cleanup = () => workers.forEach((w) => w.terminate());
      register(cleanup);
      const fail = () => {
        if (failed) return;
        failed = true;
        cleanup();
        // 已完成的路徑保留，剩下的由主執行緒補完
        mainThread(0).then(resolve, reject);
      };
      const per = Math.ceil(total / W);
      workers.forEach((w, k) => {
        const from = k * per, to = Math.min(total, from + per);
        if (from >= to) { finished++; return; }
        w.onmessage = (e: MessageEvent<{ runId: number; type: string; batch?: { i: number; p: PathOut }[] }>) => {
          if (failed || e.data.runId !== runId) return;
          if (!isLive()) { cleanup(); resolve(out); return; }
          if (e.data.type === "batch") {
            for (const { i, p } of e.data.batch!) { out[i] = p; done++; }
            onProgress(done);
          } else if (e.data.type === "done") {
            if (++finished === W) { cleanup(); resolve(out); }
          } else fail();
        };
        w.onerror = fail;
        w.postMessage({ runId, job, from, to });
      });
      if (finished === W) { cleanup(); resolve(out); }
    });
  } catch {
    workers.forEach((w) => w.terminate());
    return mainThread(0);
  }
}

/** 抓需要的推估資料；抓不到就當作沒有（照實際淨值模擬） */
async function loadProxies(ids: string[]): Promise<Record<string, ProxySeries>> {
  const get = async <T,>(url: string): Promise<T | null> => {
    try {
      const r = await fetch(url);
      return r.ok ? ((await r.json()) as T) : null;
    } catch {
      return null;
    }
  };
  const index = await get<ProxyIndex>("/data/proxy/index.json");
  const out: Record<string, ProxySeries> = {};
  await Promise.all(ids.filter((id) => index?.[id]).map(async (id) => {
    const p = await get<ProxySeries>(`/data/proxy/${id}.json`);
    if (p) out[id] = p;
  }));
  return out;
}

export function useBootstrap() {
  const [state, setState] = useState<SimState>({ status: "idle" });
  const gen = useRef(0);
  const stopPool = useRef<(() => void) | null>(null);
  const halt = () => { stopPool.current?.(); stopPool.current = null; };
  useEffect(() => () => { gen.current++; halt(); }, []);

  const run = useCallback(async (a: RunArgs) => {
    halt();
    const my = ++gen.current;
    const live = () => gen.current === my;
    setState({ status: "loading" });
    try {
      const [raw, proxies] = await Promise.all([loadRaw(a.ids), loadProxies(a.ids)]);
      if (!live()) return;
      const { cal } = raw;
      const { navs, actualStart } = withProxy(raw.navs, proxies);
      const built = buildJob({ cal, navs, ids: a.ids, infos: a.infos, contracts: a.contracts, latest: a.latest, settings: a.settings, seed: DEFAULT_SEED, actualStart });
      const adequacy = assess(built.R, a.contracts, a.funds, a.latest, actualStart);
      if (adequacy.level === "block") { setState({ status: "blocked", adequacy }); return; }
      if (!built.job.specs.length) { setState({ status: "error", message: "沒有可模擬的合約，請先調整合約設定。" }); return; }
      const total = a.paths ?? DEFAULT_PATHS;
      setState({ status: "running", done: 0, total, adequacy });
      const t0 = performance.now();
      let last = 0;
      const paths = await runPool(built.job, total, (n) => {
        const now = performance.now();
        if (live() && (now - last > 120 || n === total)) { last = now; setState({ status: "running", done: n, total, adequacy }); }
      }, live, (stop) => { stopPool.current = stop; });
      stopPool.current = null;
      if (!live()) return;
      const months = monthEnds(built.job.dates).map((k) => built.job.dates[k]);
      const summary = aggregate(paths, months, undefined, built.job.specs.some((c) => c.type === "monthly"));
      setState({ status: "done", summary, paths, adequacy, settings: a.settings, dates: months, ms: performance.now() - t0, dropped: built.dropped.map((d) => d.id) });
    } catch {
      if (live()) setState({ status: "error", message: "模擬失敗，請重新整理後再試一次。" });
    }
  }, []);

  const reset = useCallback(() => { gen.current++; halt(); setState({ status: "idle" }); }, []);
  return { state, run, reset };
}
