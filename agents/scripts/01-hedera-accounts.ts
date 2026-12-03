// Create a Hedera testnet account for every actor, aliased to its EVM address, and fund it.
import { writeDeployment } from "../src/lib/env.js";
import { explorer } from "../src/lib/evm.js";
import { createAliasedAccount, hederaIdOf } from "../src/lib/hedera.js";
import { loadKeys, saveKeys, type Role } from "../src/lib/keys.js";

// Small balances: every actor pays for its own transactions (and HCS messages), so HashScan shows
// who did what. Totals ~19 HBAR; the deployer keeps the rest for deployments.
const FUNDING: Partial<Record<Role, number>> = { mochi: 4, yuzu: 1.5, matcha: 5, caiman: 2.5, alice: 3.5, bob: 2.5 };

const keys = loadKeys();
keys.deployer!.hederaId ??= await hederaIdOf(keys.deployer!.address);
if (!keys.deployer!.hederaId) throw new Error("Fund the deployer address on the Hedera faucet first");
saveKeys(keys);

for (const [role, hbar] of Object.entries(FUNDING) as [Role, number][]) {
  const k = keys[role]!;
  k.hederaId ??= await hederaIdOf(k.address);
  if (!k.hederaId) {
    k.hederaId = await createAliasedAccount("deployer", role, hbar);
    console.log(`created ${role.padEnd(7)} ${k.hederaId}  (${hbar} HBAR)  ${k.address}`);
  } else console.log(`exists  ${role.padEnd(7)} ${k.hederaId}`);
  saveKeys(keys);
}

writeDeployment("hedera-testnet", {
  network: { name: "Hedera Testnet", chainId: 296, explorer: "https://hashscan.io/testnet" },
  accounts: Object.fromEntries(
    (["deployer", "mochi", "yuzu", "matcha", "caiman", "alice", "bob"] as Role[]).map((r) => [
      r,
      { hederaId: keys[r]!.hederaId, evm: keys[r]!.address, hashscan: explorer.hedera.account(keys[r]!.hederaId!) },
    ]),
  ),
});
process.exit(0);
