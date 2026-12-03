// Restore the demo market to its opening state at the *current live price*: both borrowers back to
// 20,000 tHBAR collateral at HF ~1.32, Alice's rescue budget back to $300. Safe to run repeatedly.
import { capyGuardVaultAbi, capyLendAbi, mockTokenAbi } from "../src/generated/contracts.js";
import * as mochi from "../src/crew/mochi.js";
import { write } from "../src/lib/evm.js";
import { addressOf } from "../src/lib/keys.js";
import { hbarSpot } from "../src/lib/market.js";
import { hedera, readWorld } from "../src/lib/state.js";

const c = hedera();
const wei = (x: number) => BigInt(Math.round(x * 1e6)) * 10n ** 12n;
const live = (await hbarSpot()).price;
console.log("oracle <-", live, (await mochi.reportPrice(live, "coingecko")).url);

let world = await readWorld();
for (const who of ["alice", "bob"] as const) {
  const p = world.positions[who];
  const add = 20_000 - p.collateral;
  if (add > 0.01) {
    await write("deployer", "hedera", { address: c.tHBAR, abi: mockTokenAbi, functionName: "mint", args: [addressOf(who), wei(add)] });
    await write(who, "hedera", { address: c.tHBAR, abi: mockTokenAbi, functionName: "approve", args: [c.lend, wei(add)] });
    await write(who, "hedera", { address: c.lend, abi: capyLendAbi, functionName: "deposit", args: [wei(add)] });
  }
  const targetDebt = Math.floor((20_000 * live * 0.8) / 1.32 / 10) * 10;
  if (targetDebt - p.debt > 0.01) {
    await write(who, "hedera", { address: c.lend, abi: capyLendAbi, functionName: "borrow", args: [wei(targetDebt - p.debt)] });
  }
  console.log(`${who}: collateral 20,000 tHBAR, debt -> $${targetDebt}`);
}
world = await readWorld();
const topUp = 300 - world.budget.debt;
if (topUp > 0.01) {
  await write("deployer", "hedera", { address: c.cUSD, abi: mockTokenAbi, functionName: "mint", args: [addressOf("alice"), wei(topUp)] });
  await write("alice", "hedera", { address: c.cUSD, abi: mockTokenAbi, functionName: "approve", args: [c.vault, wei(topUp)] });
  await write("alice", "hedera", { address: c.vault, abi: capyGuardVaultAbi, functionName: "fund", args: [wei(topUp), 0n] });
  console.log(`alice's rescue budget topped back up to $300 (+$${topUp.toFixed(2)})`);
}
world = await readWorld();
console.log("alice HF", world.positions.alice.hf.toFixed(4), "bob HF", world.positions.bob.hf.toFixed(4), "budget", world.budget.debt, "remaining daily", world.remainingDailyUsd);
process.exit(0);
