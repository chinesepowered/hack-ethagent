/**
 * 🍵 Matcha, the risk officer. Runs every plan through the rulebook, then (and only then)
 * signs: a capped rescue executes immediately; anything bigger becomes an on-chain proposal
 * that waits for the owner. Matcha's key is the vault's guardian, and the vault can only help.
 */
import { decodeEventLog, parseUnits } from "viem";
import { capyGuardVaultAbi } from "../generated/contracts.js";
import { write } from "../lib/evm.js";
import { review, type Verdict } from "../lib/policy.js";
import { hedera, type World } from "../lib/state.js";
import { clip, post } from "./log.js";
import type { Survey } from "./mochi.js";
import type { Plan } from "./yuzu.js";

export const KIND = { repay: 0, topup: 1 } as const;

export function judge(plan: Plan, world: World, s: Survey): Verdict {
  return review(plan, {
    protectedUser: world.positions.alice.address,
    hf: s.risk.alice.hf,
    trigger: world.policy.trigger,
    maxPerRescueUsd: world.policy.maxPerRescueUsd,
    remainingDailyUsd: world.remainingDailyUsd,
    debtBudget: world.budget.debt,
    collateralBudget: world.budget.collateral,
    untrustedInputs: s.headlines,
  });
}

export async function announce(v: Verdict, ref: number) {
  const failed = v.checks.find((c) => !c.ok);
  const msg =
    v.decision === "execute"
      ? `Approved: ${v.checks.map((c) => c.rule).join(", ")} all pass. Executing on Hedera.`
      : v.decision === "escalate"
        ? `Within policy but over the caps (${failed?.detail}). Rescuing up to the cap now; escalating the rest to Alice.`
        : v.decision === "hold"
          ? "Holding: no action needed."
          : `Rejected (${failed?.rule}): ${failed?.detail}.`;
  return post("matcha", v.decision === "reject" ? "reject" : "verdict", clip(msg, 300), {
    pos: "alice",
    ref,
    data: { decision: v.decision, checks: v.checks.map((c) => `${c.ok ? "✓" : "✗"} ${c.rule}`), quarantined: v.quarantined.length },
  });
}

export interface Execution {
  tx?: string; // the immediate, in-cap rescue (if any)
  url?: string;
  hfBefore?: number;
  hfAfter?: number;
  rescued?: number; // amount rescued immediately
  proposalId?: number; // escalated remainder, waiting for the owner
  proposalTx?: string;
  proposed?: number;
}

function decode(logs: readonly any[], name: string): any {
  for (const l of logs) {
    try {
      const e = decodeEventLog({ abi: capyGuardVaultAbi, ...l });
      if (e.eventName === name) return e;
    } catch {
      /* not a vault event */
    }
  }
}

async function rescueNow(plan: Plan, amountToken: number, verdictSeq: number) {
  const r = await write("matcha", "hedera", {
    address: hedera().vault,
    abi: capyGuardVaultAbi,
    functionName: "rescue",
    args: [plan.user as `0x${string}`, KIND[plan.action as "repay" | "topup"], parseUnits(amountToken.toFixed(6), 18), BigInt(verdictSeq)],
  });
  const ev = decode(r.receipt.logs, "Rescued");
  return { tx: r.hash, url: r.url, hfBefore: Number(ev.args.hfBefore) / 1e18, hfAfter: Number(ev.args.hfAfter) / 1e18, rescued: amountToken };
}

/**
 * Execute a vetted plan. `verdictSeq` is stamped on-chain, linking the tx to its HCS reasoning.
 * Over-cap plans never leave the user exposed while a human decides: Matcha first files the
 * remainder as an on-chain proposal (while the position is still at risk), then immediately
 * rescues as much as the caps allow.
 */
export async function execute(plan: Plan, v: Verdict, verdictSeq: number, world: World): Promise<Execution> {
  if (v.decision === "execute") return rescueNow(plan, plan.amountToken, verdictSeq);
  if (v.decision !== "escalate") throw new Error(`nothing to execute for decision "${v.decision}"`);

  const capUsd = Math.min(world.policy.maxPerRescueUsd, world.remainingDailyUsd);
  const perToken = plan.action === "repay" ? 1 : world.price;
  const nowToken = Math.floor(Math.min(plan.amountToken, capUsd / perToken) * 100) / 100;
  const laterToken = Math.round((plan.amountToken - nowToken) * 100) / 100;
  const out: Execution = {};
  if (laterToken > 0) {
    const r = await write("matcha", "hedera", {
      address: hedera().vault,
      abi: capyGuardVaultAbi,
      functionName: "proposeRescue",
      args: [plan.user as `0x${string}`, KIND[plan.action as "repay" | "topup"], parseUnits(laterToken.toFixed(6), 18), BigInt(verdictSeq)],
    });
    out.proposalId = Number(decode(r.receipt.logs, "RescueProposed").args.id);
    out.proposalTx = r.hash;
    out.proposed = laterToken;
  }
  if (nowToken > 0) Object.assign(out, await rescueNow(plan, nowToken, verdictSeq));
  return out;
}

export async function reportExecution(plan: Plan, x: Execution, ref: number) {
  const unit = plan.action === "repay" ? "cUSD" : "tHBAR";
  let last = ref;
  if (x.tx) {
    last = await post(
      "matcha",
      "execute",
      `Rescued Alice: ${plan.action} ${x.rescued} ${unit} → HF ${x.hfBefore?.toFixed(3)} → ${x.hfAfter?.toFixed(3)}.${x.proposalId !== undefined ? " That's the most my caps allow." : ""}`,
      { pos: "alice", ref, tx: x.tx, data: { amount: x.rescued, hfBefore: x.hfBefore, hfAfter: x.hfAfter } },
    );
  }
  if (x.proposalId !== undefined) {
    last = await post(
      "matcha",
      "escalate",
      `Filed proposal #${x.proposalId} on-chain for the remaining ${x.proposed} ${unit} (→ HF ${plan.targetHf}). It moves only if Alice approves.`,
      { pos: "alice", ref, tx: x.proposalTx, data: { proposalId: x.proposalId, amount: x.proposed } },
    );
  }
  return last;
}
