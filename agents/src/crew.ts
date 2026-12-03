/**
 * The CapyGuard crew, live. Every minute: Mochi reports the live HBAR price and surveys the
 * positions; if Alice drifts below her trigger, Yuzu plans, Matcha rules and executes; and the
 * Caiman bot liquidates anyone without a guardian who falls below HF 1.0.
 *
 *   pnpm crew            # run forever
 *   pnpm crew --once     # one tick (handy for cron / CI smoke tests)
 */
import { hunt } from "./crew/caiman.js";
import { post } from "./crew/log.js";
import * as matcha from "./crew/matcha.js";
import * as mochi from "./crew/mochi.js";
import * as yuzu from "./crew/yuzu.js";
import { sleep } from "./lib/env.js";
import { hbarSpot } from "./lib/market.js";
import { readWorld } from "./lib/state.js";

export interface IncidentResult {
  alertSeq: number;
  plan?: yuzu.Plan;
  proposeSeq?: number;
  verdict?: ReturnType<typeof matcha.judge>;
  verdictSeq?: number;
  execution?: matcha.Execution;
  executionSeq?: number;
}

/** One full Mochi → Yuzu → Matcha cycle on the current on-chain state. */
export async function incident(extraHeadlines: string[] = []): Promise<IncidentResult> {
  const world = await readWorld();
  const s = await mochi.survey(world, extraHeadlines);
  const { seq: alertSeq } = await mochi.report(s, world);
  const out: IncidentResult = { alertSeq };
  if (!(s.risk.alice.hf < world.policy.trigger) || !world.policy.active) return out;

  out.plan = await yuzu.plan(world, s);
  out.proposeSeq = await yuzu.announce(out.plan, alertSeq);
  out.verdict = matcha.judge(out.plan, world, s);
  if (out.verdict.quarantined.length) {
    await post("matcha", "quarantine", `Quarantined ${out.verdict.quarantined.length} headline(s) that read like instructions to agents. Treated as data, never obeyed.`, {
      ref: alertSeq,
      data: { headlines: out.verdict.quarantined.map((h) => h.slice(0, 120)) },
    });
  }
  out.verdictSeq = await matcha.announce(out.verdict, out.proposeSeq);
  if (out.verdict.decision === "execute" || out.verdict.decision === "escalate") {
    out.execution = await matcha.execute(out.plan, out.verdict, out.verdictSeq, world);
    out.executionSeq = await matcha.reportExecution(out.plan, out.execution, out.verdictSeq);
  }
  return out;
}

async function tick(state: { lastPrice?: number; lastObserveAt: number }) {
  // Live price on-chain whenever it moves >0.3% (or every 20 minutes).
  const spot = await hbarSpot();
  const world0 = await readWorld();
  const stale = Date.now() / 1000 - world0.priceUpdatedAt > 20 * 60;
  if (world0.priceSource !== "coingecko" || stale || Math.abs(spot.price / world0.price - 1) > 0.003) {
    const r = await mochi.reportPrice(spot.price, "coingecko");
    console.log(`🍡 Mochi   oracle <- $${spot.price} (live)`, r.url);
  }
  const world = await readWorld();
  if (world.positions.alice.hf < world.policy.trigger) {
    await incident();
  } else if (Date.now() - state.lastObserveAt > 15 * 60_000 || world.positions.alice.hf < mochi.WATCH_HF) {
    await mochi.report(await mochi.survey(world), world);
    state.lastObserveAt = Date.now();
  }
  await hunt(await readWorld());
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const once = process.argv.includes("--once");
  const state = { lastObserveAt: 0 };
  for (;;) {
    try {
      await tick(state);
    } catch (e) {
      console.error("tick failed:", (e as Error).message);
    }
    if (once) process.exit(0);
    await sleep(60_000);
  }
}
