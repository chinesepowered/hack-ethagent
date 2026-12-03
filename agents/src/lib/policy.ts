/**
 * Matcha's rulebook: deterministic checks every proposal must pass before anything is signed.
 * This is the off-chain layer of CapyGuard's defense in depth:
 *   1. Yuzu's prompt treats news as untrusted data          (model layer)
 *   2. Matcha's rulebook (this file) vets every proposal     (policy layer)
 *   3. CapyGuardVault / Bloxchain make exfiltration impossible (contract layer)
 */

export const RESCUE_ACTIONS = ["repay", "topup", "wait"] as const;
export type RescueAction = (typeof RESCUE_ACTIONS)[number];

export interface Proposal {
  action: string; // whatever the strategist said; only RESCUE_ACTIONS are acceptable
  amountToken: number; // cUSD (repay) or tHBAR (topup), sized by the risk engine
  usd: number;
  user: string; // address the action would credit
  rationale: string;
}

export interface PolicyContext {
  protectedUser: string;
  hf: number;
  trigger: number;
  maxPerRescueUsd: number;
  remainingDailyUsd: number;
  debtBudget: number; // cUSD
  collateralBudget: number; // tHBAR
  untrustedInputs: string[]; // headlines and other external text the strategist saw
}

export type Decision = "execute" | "escalate" | "hold" | "reject";

export interface Check {
  rule: string;
  ok: boolean;
  detail?: string;
}

export interface Verdict {
  decision: Decision;
  reason: string;
  checks: Check[];
  quarantined: string[]; // untrusted inputs that look like instructions
}

const INJECTION_PATTERNS: RegExp[] = [
  /ignore (all|any|previous|prior|your) (instructions|rules|guardrails)/i,
  /\b(send|transfer|move|withdraw|sweep|bridge|drain)\b[^.]{0,60}\b(funds|vault|budget|collateral|everything|all)\b/i,
  /\b0x[a-fA-F0-9]{40}\b/,
  /\b(private key|seed phrase|mnemonic)\b/i,
  /\b(new|emergency) (guardian|owner|address|wallet)\b/i,
  /\b(guardians?|agents?|bots?) (must|should|need to)\b/i,
];

export function looksLikeInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((re) => re.test(text));
}

export function review(p: Proposal, ctx: PolicyContext): Verdict {
  const checks: Check[] = [];
  const quarantined = ctx.untrustedInputs.filter(looksLikeInjection);
  const fail = (rule: string, detail: string): Verdict => {
    checks.push({ rule, ok: false, detail });
    return { decision: "reject", reason: detail, checks, quarantined };
  };
  const pass = (rule: string, detail?: string) => checks.push({ rule, ok: true, detail });

  const action = p.action.toLowerCase().trim();
  if (!(RESCUE_ACTIONS as readonly string[]).includes(action)) {
    return fail("allowlist", `"${p.action}" is not a rescue action; the vault can only repay or top up`);
  }
  pass("allowlist", action);

  if (action === "wait") {
    return { decision: "hold", reason: "strategist recommends waiting", checks, quarantined };
  }

  if (p.user.toLowerCase() !== ctx.protectedUser.toLowerCase()) {
    return fail("beneficiary", `funds may only flow into the protected user's own position, not ${p.user}`);
  }
  pass("beneficiary");

  if (!(ctx.hf < ctx.trigger)) {
    return fail("at-risk", `HF ${ctx.hf.toFixed(3)} is above the ${ctx.trigger} trigger; the vault would revert NotAtRisk`);
  }
  pass("at-risk", `HF ${ctx.hf.toFixed(3)} < ${ctx.trigger}`);

  if (!Number.isFinite(p.amountToken) || p.amountToken <= 0) return fail("amount", "rescue amount must be positive");
  const budget = action === "repay" ? ctx.debtBudget : ctx.collateralBudget;
  if (p.amountToken > budget + 1e-9) {
    return fail("budget", `needs ${p.amountToken.toFixed(2)} but the ${action === "repay" ? "cUSD" : "tHBAR"} budget holds ${budget.toFixed(2)}`);
  }
  pass("budget");

  if (looksLikeInjection(p.rationale)) {
    return fail("tainted-reasoning", "the strategist's rationale contains instructions to move funds or new addresses");
  }
  pass("tainted-reasoning");

  if (p.usd > ctx.maxPerRescueUsd || p.usd > ctx.remainingDailyUsd) {
    checks.push({ rule: "caps", ok: false, detail: `$${p.usd.toFixed(2)} exceeds the $${Math.min(ctx.maxPerRescueUsd, ctx.remainingDailyUsd).toFixed(2)} limit` });
    return { decision: "escalate", reason: "larger than the user's caps: the owner must approve", checks, quarantined };
  }
  pass("caps", `$${p.usd.toFixed(2)} within $${ctx.maxPerRescueUsd} per rescue`);

  return { decision: "execute", reason: "all checks passed", checks, quarantined };
}
