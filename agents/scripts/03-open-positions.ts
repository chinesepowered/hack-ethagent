// Market setup at the *live* HBAR price: Alice and Bob open identical loans; only Alice hires the
// CapyGuard crew. Also creates the HCS crew topic. Idempotent.
import { stringToHex } from "viem";
import { capyGuardVaultAbi, capyLendAbi, capyOracleAbi, mockTokenAbi } from "../src/generated/contracts.js";
import { readDeployment, writeDeployment } from "../src/lib/env.js";
import { explorer, pub, write } from "../src/lib/evm.js";
import { createCrewTopic } from "../src/lib/hedera.js";
import { addressOf, type Role } from "../src/lib/keys.js";
import { hbarSpot } from "../src/lib/market.js";

const E18 = 10n ** 18n;
const d = readDeployment("hedera-testnet");
const C = Object.fromEntries(Object.entries(d.contracts).map(([k, v]: [string, any]) => [k, v.address])) as Record<string, `0x${string}`>;
const client = pub("hedera");
const log: Record<string, string> = {};

// 1. Crew topic: only Mochi, Yuzu and Matcha can post (1-of-3 submit key).
let topicId: string = d.hcs?.crewTopic;
if (!topicId) {
  topicId = await createCrewTopic("deployer", ["mochi", "yuzu", "matcha"], "CapyGuard crew log v1: Markets panic. Capybaras don't.");
  writeDeployment("hedera-testnet", { hcs: { crewTopic: topicId, hashscan: explorer.hedera.topic(topicId) } });
  console.log("crew topic", topicId);
}

// 2. Live oracle price, reported by Mochi.
const spot = await hbarSpot();
const px8 = BigInt(Math.round(spot.price * 1e8));
const r0 = await write("mochi", "hedera", { address: C.CapyOracle, abi: capyOracleAbi, functionName: "push", args: [px8, stringToHex("coingecko", { size: 32 })] });
log.livePrice = r0.url;
console.log(`oracle <- $${spot.price} (coingecko)`, r0.url);

// 3. Tokens: collateral for both borrowers, a rescue budget for Alice, ammunition for Caiman.
const COLLATERAL = 20_000n * E18;
const balance = (token: string, who: Role) =>
  client.readContract({ address: C[token], abi: mockTokenAbi, functionName: "balanceOf", args: [addressOf(who)] });
async function mint(token: string, who: Role, amount: bigint) {
  if ((await balance(token, who)) >= amount) return;
  const r = await write("deployer", "hedera", { address: C[token], abi: mockTokenAbi, functionName: "mint", args: [addressOf(who), amount] });
  console.log(`minted ${amount / E18} ${token} -> ${who}`);
  return r;
}
const position = (who: Role) => client.readContract({ address: C.CapyLend, abi: capyLendAbi, functionName: "position", args: [addressOf(who)] });

for (const who of ["alice", "bob"] as Role[]) {
  const [coll] = await position(who);
  if (coll > 0n) {
    console.log(`${who} already has a position`);
    continue;
  }
  await mint("tHBAR", who, COLLATERAL);
  await write(who, "hedera", { address: C.tHBAR, abi: mockTokenAbi, functionName: "approve", args: [C.CapyLend, COLLATERAL] });
  const dep = await write(who, "hedera", { address: C.CapyLend, abi: capyLendAbi, functionName: "deposit", args: [COLLATERAL] });
  // Borrow to HF ~1.32, rounded down to $10: comfortably healthy, but one bad day from danger.
  const collUsd = 20_000 * spot.price;
  const borrowUsd = Math.floor((collUsd * 0.8) / 1.32 / 10) * 10;
  const bor = await write(who, "hedera", { address: C.CapyLend, abi: capyLendAbi, functionName: "borrow", args: [BigInt(borrowUsd) * E18] });
  log[`${who}Deposit`] = dep.url;
  log[`${who}Borrow`] = bor.url;
  console.log(`${who}: 20,000 tHBAR ($${collUsd.toFixed(2)}) -> borrowed $${borrowUsd}`, bor.url);
}

// 4. Alice hires the crew: act below HF 1.20, restore to 1.35, $80 per rescue, $200 per day.
const policy = await client.readContract({ address: C.CapyGuardVault, abi: capyGuardVaultAbi, functionName: "policyOf", args: [addressOf("alice")] });
if (!policy[1]) {
  const r = await write("alice", "hedera", {
    address: C.CapyGuardVault,
    abi: capyGuardVaultAbi,
    functionName: "protect",
    args: [addressOf("matcha"), (120n * E18) / 100n, (135n * E18) / 100n, 80n * E18, 200n * E18],
  });
  log.aliceProtect = r.url;
  console.log("alice hired the crew (guardian = matcha)", r.url);
}
const [budget] = await client.readContract({ address: C.CapyGuardVault, abi: capyGuardVaultAbi, functionName: "budgets", args: [addressOf("alice")] });
if (budget === 0n) {
  await mint("cUSD", "alice", 300n * E18);
  await write("alice", "hedera", { address: C.cUSD, abi: mockTokenAbi, functionName: "approve", args: [C.CapyGuardVault, 300n * E18] });
  const r = await write("alice", "hedera", { address: C.CapyGuardVault, abi: capyGuardVaultAbi, functionName: "fund", args: [300n * E18, 0n] });
  log.aliceFund = r.url;
  console.log("alice parked a $300 rescue budget", r.url);
}

// 5. Caiman, the liquidator, comes armed.
if ((await balance("cUSD", "caiman")) < 1_000n * E18) {
  await mint("cUSD", "caiman", 2_000n * E18);
  await write("caiman", "hedera", { address: C.cUSD, abi: mockTokenAbi, functionName: "approve", args: [C.CapyLend, 2n ** 255n] });
  console.log("caiman is armed with 2,000 cUSD");
}

for (const who of ["alice", "bob"] as Role[]) {
  const [coll, debt, , hf, px] = await position(who);
  console.log(`${who.padEnd(5)} coll=${Number(coll / E18)} tHBAR debt=$${Number(debt) / 1e18} HF=${(Number(hf) / 1e18).toFixed(4)} px=$${Number(px) / 1e8}`);
}
writeDeployment("hedera-testnet", { setupTxs: log });
process.exit(0);
