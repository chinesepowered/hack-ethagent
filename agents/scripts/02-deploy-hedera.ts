// Deploy the CapyGuard market to Hedera testnet (idempotent: re-running skips what exists).
import type { Abi, Address, Hex } from "viem";
import {
  capyGuardVaultAbi,
  capyGuardVaultBytecode,
  capyLendAbi,
  capyLendBytecode,
  capyOracleAbi,
  capyOracleBytecode,
  mockTokenAbi,
  mockTokenBytecode,
} from "../src/generated/contracts.js";
import { readDeployment, writeDeployment } from "../src/lib/env.js";
import { deploy, explorer, pub, write } from "../src/lib/evm.js";
import { mirror } from "../src/lib/hedera.js";
import { addressOf } from "../src/lib/keys.js";

const E18 = 10n ** 18n;
const deployer = addressOf("deployer");
const contracts: Record<string, any> = readDeployment("hedera-testnet").contracts ?? {};

async function ensure(name: string, abi: Abi, bytecode: Hex, args: readonly unknown[]): Promise<Address> {
  if (contracts[name]?.address) {
    console.log(`exists   ${name.padEnd(15)} ${contracts[name].address}`);
    return contracts[name].address;
  }
  const r = await deploy("deployer", "hedera", abi, bytecode, args);
  // The mirror node knows the Hedera-native contract id (0.0.x) a moment later.
  let contractId: string | undefined;
  for (let i = 0; i < 10 && !contractId; i++) {
    try {
      contractId = (await mirror(`/contracts/${r.address}`)).contract_id;
    } catch {
      await new Promise((res) => setTimeout(res, 1500));
    }
  }
  contracts[name] = { address: r.address, contractId, deployTx: r.hash, hashscan: explorer.hedera.contract(r.address) };
  writeDeployment("hedera-testnet", { contracts });
  console.log(`deployed ${name.padEnd(15)} ${r.address} ${contractId ?? ""} gas=${r.receipt.gasUsed}`);
  return r.address;
}

const tHBAR = await ensure("tHBAR", mockTokenAbi, mockTokenBytecode, ["CapyGuard Test HBAR", "tHBAR", deployer]);
const cUSD = await ensure("cUSD", mockTokenAbi, mockTokenBytecode, ["CapyGuard Test USD", "cUSD", deployer]);
const oracle = await ensure("CapyOracle", capyOracleAbi, capyOracleBytecode, [deployer]);
const lend = await ensure("CapyLend", capyLendAbi, capyLendBytecode, [tHBAR, cUSD, oracle]);
await ensure("CapyGuardVault", capyGuardVaultAbi, capyGuardVaultBytecode, [lend]);

// Mochi, the sentinel, is the only price reporter.
const client = pub("hedera");
if (!(await client.readContract({ address: oracle, abi: capyOracleAbi, functionName: "isReporter", args: [addressOf("mochi")] }))) {
  const r = await write("deployer", "hedera", { address: oracle, abi: capyOracleAbi, functionName: "setReporter", args: [addressOf("mochi"), true] });
  console.log("mochi is the oracle reporter", r.url);
}
// Seed the market with cUSD liquidity to lend out.
const liquidity = await client.readContract({ address: cUSD, abi: mockTokenAbi, functionName: "balanceOf", args: [lend] });
if (liquidity < 50_000n * E18) {
  const r = await write("deployer", "hedera", { address: cUSD, abi: mockTokenAbi, functionName: "mint", args: [lend, 100_000n * E18] });
  console.log("seeded 100,000 cUSD of market liquidity", r.url);
}
process.exit(0);
