import { describe, expect, it } from "vitest";
import {
  healthFactor,
  hourlyVol,
  liquidationPrice,
  normCdf,
  repayToTarget,
  rescueOptions,
  topUpToTarget,
  touchProbability,
} from "../src/lib/risk.js";

const alice = { collateral: 20_000, debt: 600, price: 0.0496 };

describe("risk engine (mirrors CapyLend)", () => {
  it("matches the on-chain health factor", () => {
    expect(healthFactor(alice)).toBeCloseTo((20_000 * 0.0496 * 0.8) / 600, 10);
    expect(healthFactor({ ...alice, debt: 0 })).toBe(Infinity);
  });

  it("finds the liquidation price where HF = 1", () => {
    const p = liquidationPrice(alice);
    expect(healthFactor({ ...alice, price: p })).toBeCloseTo(1, 10);
  });

  it("sizes a repay and a top-up that both land exactly on target", () => {
    const stressed = { ...alice, price: 0.0446 };
    const r = repayToTarget(stressed, 1.35);
    const t = topUpToTarget(stressed, 1.35);
    expect(healthFactor({ ...stressed, debt: stressed.debt - r })).toBeCloseTo(1.35, 8);
    expect(healthFactor({ ...stressed, collateral: stressed.collateral + t })).toBeCloseTo(1.35, 8);
    expect(repayToTarget(alice, 1.2)).toBe(0); // already above target: nothing to do
  });

  it("knows repaying is cheaper per HF point than adding collateral (by target / LT)", () => {
    const [cheapest, other] = rescueOptions({ ...alice, price: 0.0446 }, 1.35);
    expect(cheapest.kind).toBe("repay");
    expect(other.usdCost / cheapest.usdCost).toBeCloseTo(1.35 / 0.8, 6);
  });

  it("estimates volatility and barrier-touch probability sensibly", () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 6);
    expect(normCdf(1.96)).toBeCloseTo(0.975, 3);
    const flat = Array.from({ length: 50 }, () => 1);
    expect(hourlyVol(flat)).toBe(0);
    const zigzag = Array.from({ length: 50 }, (_, i) => (i % 2 ? 1.01 : 1));
    expect(hourlyVol(zigzag)).toBeGreaterThan(0);
    expect(touchProbability(1, 1.1, 0.05, 1)).toBe(1); // barrier above spot: already touched
    expect(touchProbability(1, 0.8, 0.05, 1)).toBeLessThan(0.001);
    expect(touchProbability(1, 0.8, 0.05, 24)).toBeGreaterThan(touchProbability(1, 0.8, 0.05, 1));
  });
});
