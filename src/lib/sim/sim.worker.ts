/// <reference lib="webworker" />
/** 未來情境模擬 Worker：收到一段路徑編號 [from, to)，分批回傳精簡結果。 */
import { runPath, type SimJob } from "./runPaths";
import { monthEnds } from "./synth";

type Msg = { runId: number; job: SimJob; from: number; to: number };

const ctx = self as unknown as DedicatedWorkerGlobalScope;
ctx.onmessage = (e: MessageEvent<Msg>) => {
  const { runId, job, from, to } = e.data;
  try {
    const me = monthEnds(job.dates);
    let batch: { i: number; p: ReturnType<typeof runPath> }[] = [];
    for (let i = from; i < to; i++) {
      batch.push({ i, p: runPath(job, i, me) });
      if (batch.length >= 20) { ctx.postMessage({ runId, type: "batch", batch }); batch = []; }
    }
    if (batch.length) ctx.postMessage({ runId, type: "batch", batch });
    ctx.postMessage({ runId, type: "done" });
  } catch (err) {
    ctx.postMessage({ runId, type: "error", message: String(err) });
  }
};
