import { hexToString, type Address } from "viem";
import { capyGuardVaultAbi, capyLendAbi, capyOracleAbi } from "../generated/contracts.js";
import { readDeployment } from "./env.js";
import { pub } from "./evm.js";
import { addressOf } from "./keys.js";

export const hedera = () => {
  const d = readDeployment("hedera-testnet");
  return {
    lend: d.contracts.CapyLend.address as Address,
    vault: d.contracts.CapyGuardVault.address as Address,
    oracle: d.contracts.CapyOracle.address as Address,
    tHBAR: d.contracts.tHBAR.address as Address,
    cUSD: d.contracts.cUSD.address as Address,
    crewTopic: d.hcs.crewTopic as string,
  };
};

const n18 = (x: bigint) => Number(x) / 1e18;

export interface PositionView {
  who: "alice" | "bob";
  address: Address;
  collateral: number;
  debt: number;
  collateralUsd: number;
  hf: number;
}

export interface World {
  price: number;
  priceSource: string;
  priceRound: number;
  priceUpdatedAt: number;
  positions: Record<"alice" | "bob", PositionView>;
  policy: { guardian: Address; active: boolean; trigger: number; target: number; maxPerRescueUsd: number; dailyCapUsd: number };
  budget: { debt: number; collateral: number };
  remainingDailyUsd: number;
  proposals: number;
}

/** One consistent snapshot of everything the crew reasons about, read straight from Hedera. */
export async function readWorld(): Promise<World> {
  const c = hedera();
  const client = pub("hedera");
  const alice = addressOf("alice");
  const read = (address: Address, abi: any, functionName: string, args: any[] = []) =>
    client.readContract({ address, abi, functionName, args } as any) as Promise<any>;
  const [latest, pa, pb, pol, budgets, remaining, proposals] = await Promise.all([
    read(c.oracle, capyOracleAbi, "latest"),
    read(c.lend, capyLendAbi, "position", [alice]),
    read(c.lend, capyLendAbi, "position", [addressOf("bob")]),
    read(c.vault, capyGuardVaultAbi, "policyOf", [alice]),
    read(c.vault, capyGuardVaultAbi, "budgets", [alice]),
    read(c.vault, capyGuardVaultAbi, "remainingDailyUsd", [alice]),
    read(c.vault, capyGuardVaultAbi, "proposalCount"),
  ]);
  const pos = (who: "alice" | "bob", p: any): PositionView => ({
    who,
    address: addressOf(who),
    collateral: n18(p[0]),
    debt: n18(p[1]),
    collateralUsd: n18(p[2]),
    hf: p[1] === 0n ? Infinity : n18(p[3]),
  });
  return {
    price: Number(latest[0]) / 1e8,
    priceUpdatedAt: Number(latest[1]),
    priceSource: hexToString(latest[2], { size: 32 }).replace(/\0+$/, ""),
    priceRound: Number(latest[3]),
    positions: { alice: pos("alice", pa), bob: pos("bob", pb) },
    policy: {
      guardian: pol[0],
      active: pol[1],
      trigger: n18(pol[2]),
      target: n18(pol[3]),
      maxPerRescueUsd: n18(pol[4]),
      dailyCapUsd: n18(pol[5]),
    },
    budget: { debt: n18(budgets[0]), collateral: n18(budgets[1]) },
    remainingDailyUsd: n18(remaining),
    proposals: Number(proposals),
  };
}
