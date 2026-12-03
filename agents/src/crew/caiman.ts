/**
 * 🐊 Caiman, a liquidation bot: not part of the crew, but the reason it exists. It liquidates any
 * position below HF 1.0 for an 8% bonus. Positions without a guardian are its lunch.
 */
import { decodeEventLog } from "viem";
import { capyLendAbi } from "../generated/contracts.js";
import { write } from "../lib/evm.js";
import { hedera, type World } from "../lib/state.js";

export interface Kill {
  who: "alice" | "bob";
  tx: string;
  url: string;
  repaid: number;
  seized: number;
  hfBefore: number;
}

export async function hunt(world: World): Promise<Kill[]> {
  const kills: Kill[] = [];
  for (const who of ["alice", "bob"] as const) {
    const p = world.positions[who];
    if (!(p.hf < 1)) continue;
    const repay = BigInt(Math.floor(p.debt * 0.5 * 1e6)) * 10n ** 12n; // close factor: 50%
    const r = await write("caiman", "hedera", {
      address: hedera().lend,
      abi: capyLendAbi,
      functionName: "liquidate",
      args: [p.address, repay],
    });
    const ev = r.receipt.logs
      .map((l) => {
        try {
          return decodeEventLog({ abi: capyLendAbi, ...l });
        } catch {
          return null;
        }
      })
      .find((e) => e?.eventName === "Liquidated") as any;
    kills.push({
      who,
      tx: r.hash,
      url: r.url,
      repaid: Number(ev.args.repaid) / 1e18,
      seized: Number(ev.args.collateralSeized) / 1e18,
      hfBefore: Number(ev.args.healthFactorBefore) / 1e18,
    });
    console.log(`🐊 Caiman  liquidated ${who}: repaid $${(Number(ev.args.repaid) / 1e18).toFixed(2)}, seized ${(Number(ev.args.collateralSeized) / 1e18).toFixed(0)} tHBAR`, r.url);
  }
  return kills;
}
