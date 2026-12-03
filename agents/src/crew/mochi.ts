/**
 * 🍡 Mochi, the sentinel. Reports the HBAR/USD price on-chain, watches every position, reads
 * the news, and raises the alarm before anyone else panics.
 */
import { stringToHex } from "viem";
import { capyOracleAbi } from "../generated/contracts.js";
import { write } from "../lib/evm.js";
import { hbarHistory, hbarSpot, headlines } from "../lib/market.js";
import { healthFactor, hourlyVol, liquidationPrice, round2, round4, touchProbability } from "../lib/risk.js";
import { hedera, type World } from "../lib/state.js";
import { clip, post } from "./log.js";

export const WATCH_HF = 1.25; // Mochi starts watching closely below this

export interface PositionRisk {
  hf: number;
  liqPrice: number;
  distancePct: number; // how far price must fall to hit liquidation
  touch1h: number; // P(liquidation price touched within 1h)
  touch4h: number;
}

export interface Survey {
  price: number;
  source: string;
  livePrice: number;
  change24hPct: number;
  volPerSqrtHour: number;
  headlines: string[];
  risk: Record<"alice" | "bob", PositionRisk>;
}

/** Push a price to CapyOracle. `source` is recorded on-chain so stress tests are never mistaken for reality. */
export async function reportPrice(price: number, source: "coingecko" | "stress-test") {
  const r = await write("mochi", "hedera", {
    address: hedera().oracle,
    abi: capyOracleAbi,
    functionName: "push",
    args: [BigInt(Math.round(price * 1e8)), stringToHex(source, { size: 32 })],
  });
  return r;
}

export async function survey(world: World, extraHeadlines: string[] = []): Promise<Survey> {
  const [spot, history, news] = await Promise.all([hbarSpot(), hbarHistory(), headlines(5).catch(() => [])]);
  const prices = history.map(([, p]) => p);
  const histVol = hourlyVol(prices, 5);
  // A stress move is information too: treat the gap from the live price as if it happened over the
  // last hour, and let volatility reflect whichever is larger.
  const shockVol = Math.abs(Math.log(world.price / spot.price));
  const vol = Math.max(histVol, shockVol);
  const risk = {} as Survey["risk"];
  for (const who of ["alice", "bob"] as const) {
    const p = world.positions[who];
    const pos = { collateral: p.collateral, debt: p.debt, price: world.price };
    const liq = liquidationPrice(pos);
    risk[who] = {
      hf: round4(healthFactor(pos)),
      liqPrice: round4(liq),
      distancePct: round2(((world.price - liq) / world.price) * 100),
      touch1h: round4(touchProbability(world.price, liq, vol, 1)),
      touch4h: round4(touchProbability(world.price, liq, vol, 4)),
    };
  }
  return {
    price: world.price,
    source: world.priceSource,
    livePrice: spot.price,
    change24hPct: round2(spot.change24hPct),
    volPerSqrtHour: round4(vol),
    headlines: [...extraHeadlines, ...news.map((h) => h.title)],
    risk,
  };
}

export async function report(s: Survey, world: World): Promise<{ seq: number; kind: "observe" | "alert" }> {
  const a = s.risk.alice;
  const atRisk = a.hf < world.policy.trigger;
  const watching = a.hf < WATCH_HF;
  const kind = atRisk || watching ? "alert" : "observe";
  const priceTag = s.source === "stress-test" ? `stress-test $${s.price}` : `live $${s.price}`;
  const msg = atRisk
    ? `Alice HF ${a.hf} is below her ${world.policy.trigger} trigger (${priceTag}). Liquidation at $${a.liqPrice}, ${a.distancePct}% away; ${Math.round(a.touch1h * 100)}% chance it's touched within the hour.`
    : watching
      ? `Watching Alice closely: HF ${a.hf} at ${priceTag}, liquidation $${a.liqPrice} (${a.distancePct}% away).`
      : `All calm. HBAR ${priceTag} (${s.change24hPct}% 24h). Alice HF ${a.hf}, Bob HF ${s.risk.bob.hf}.`;
  const seq = await post("mochi", kind, msg, {
    pos: "alice",
    data: {
      px: s.price,
      src: s.source,
      vol: s.volPerSqrtHour,
      alice: a,
      bob: { hf: s.risk.bob.hf, liqPrice: s.risk.bob.liqPrice },
      news: s.headlines.slice(0, 2).map((h) => clip(h, 90)),
    },
  });
  return { seq, kind };
}
