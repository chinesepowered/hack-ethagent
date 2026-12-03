/**
 * Deterministic risk math. The LLM chooses *what* to do; this module decides *how much*, so a
 * model can never hallucinate a rescue size. Mirrors CapyLend's on-chain parameters.
 */

export const LIQ_THRESHOLD = 0.8;
export const LTV = 0.7;
export const LIQ_BONUS = 0.08;

export interface Position {
  collateral: number; // tHBAR
  debt: number; // USD
  price: number; // USD per HBAR
}

export function healthFactor(p: Position): number {
  return p.debt <= 0 ? Infinity : (p.collateral * p.price * LIQ_THRESHOLD) / p.debt;
}

/** HBAR price at which the position becomes liquidatable (HF = 1). */
export function liquidationPrice(p: Position): number {
  return p.collateral <= 0 ? Infinity : p.debt / (p.collateral * LIQ_THRESHOLD);
}

/** USD of debt to repay so HF reaches `target`. */
export function repayToTarget(p: Position, target: number): number {
  return Math.max(0, p.debt - (p.collateral * p.price * LIQ_THRESHOLD) / target);
}

/** tHBAR to add as collateral so HF reaches `target`. */
export function topUpToTarget(p: Position, target: number): number {
  return Math.max(0, (target * p.debt) / (LIQ_THRESHOLD * p.price) - p.collateral);
}

/** Per-sqrt-hour volatility of log returns from evenly spaced prices `intervalMin` apart. */
export function hourlyVol(prices: number[], intervalMin = 5): number {
  if (prices.length < 3) return 0;
  const rets: number[] = [];
  for (let i = 1; i < prices.length; i++) rets.push(Math.log(prices[i] / prices[i - 1]));
  const mean = rets.reduce((a, b) => a + b, 0) / rets.length;
  const variance = rets.reduce((a, r) => a + (r - mean) ** 2, 0) / (rets.length - 1);
  return Math.sqrt(variance) * Math.sqrt(60 / intervalMin);
}

/** Standard normal CDF via erf (Abramowitz-Stegun 7.1.26, |error| < 1.5e-7). */
export function normCdf(x: number): number {
  const z = Math.abs(x) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * z);
  const erf = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-z * z);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

/**
 * Probability that price touches `barrier` (below spot) within `hours`, for driftless geometric
 * Brownian motion: P = 2 * Phi(ln(barrier / spot) / (sigma * sqrt(T))).
 */
export function touchProbability(spot: number, barrier: number, volPerSqrtHour: number, hours: number): number {
  if (barrier >= spot) return 1;
  if (volPerSqrtHour <= 0 || hours <= 0) return 0;
  return Math.min(1, 2 * normCdf(Math.log(barrier / spot) / (volPerSqrtHour * Math.sqrt(hours))));
}

export interface RescueOption {
  kind: "repay" | "topup";
  amountToken: number; // cUSD for repay, tHBAR for topup
  usdCost: number;
  hfAfter: number;
}

/** Both ways to reach `target`, cheapest first. Repaying is usually ~target/LT cheaper per HF point. */
export function rescueOptions(p: Position, target: number): RescueOption[] {
  const r = repayToTarget(p, target);
  const t = topUpToTarget(p, target);
  const opts: RescueOption[] = [
    { kind: "repay", amountToken: r, usdCost: r, hfAfter: healthFactor({ ...p, debt: p.debt - r }) },
    { kind: "topup", amountToken: t, usdCost: t * p.price, hfAfter: healthFactor({ ...p, collateral: p.collateral + t }) },
  ];
  return opts.sort((a, b) => a.usdCost - b.usdCost);
}

export const round2 = (x: number) => Math.round(x * 100) / 100;
export const round4 = (x: number) => Math.round(x * 10_000) / 10_000;
