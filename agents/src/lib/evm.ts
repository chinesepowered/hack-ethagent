import {
  createPublicClient,
  createWalletClient,
  http,
  type Abi,
  type Address,
  type Chain,
  type ContractFunctionArgs,
  type ContractFunctionName,
  type Hex,
  type TransactionReceipt,
} from "viem";
import { hederaTestnet, sepolia } from "viem/chains";
import { env } from "./env.js";
import { account, type Role } from "./keys.js";

export const chains = {
  hedera: { ...hederaTestnet, rpcUrls: { default: { http: [env.hederaRpc] } } } as Chain,
  sepolia: { ...sepolia, rpcUrls: { default: { http: [env.sepoliaRpc] } } } as Chain,
};
export type ChainKey = keyof typeof chains;

const publics = new Map<ChainKey, ReturnType<typeof createPublicClient>>();
export function pub(chain: ChainKey) {
  if (!publics.has(chain)) {
    publics.set(chain, createPublicClient({ chain: chains[chain], transport: http(undefined, { retryCount: 4, timeout: 60_000 }) }));
  }
  return publics.get(chain)!;
}

export function wallet(role: Role, chain: ChainKey) {
  return createWalletClient({ account: account(role), chain: chains[chain], transport: http(undefined, { retryCount: 2, timeout: 60_000 }) });
}

export const explorer = {
  hedera: {
    tx: (hash: string) => `https://hashscan.io/testnet/transaction/${hash}`,
    contract: (addr: string) => `https://hashscan.io/testnet/contract/${addr}`,
    account: (id: string) => `https://hashscan.io/testnet/account/${id}`,
    topic: (id: string) => `https://hashscan.io/testnet/topic/${id}`,
  },
  sepolia: {
    tx: (hash: string) => `https://sepolia.etherscan.io/tx/${hash}`,
    address: (addr: string) => `https://sepolia.etherscan.io/address/${addr}`,
  },
};

/**
 * Hedera bills at least 80% of the gas *limit*, so we never send viem's generous defaults:
 * estimate, add a 15% margin, and use a legacy gas price read from the relay.
 */
async function hederaFees(chain: ChainKey, request: { account: Address; to?: Address; data: Hex; value?: bigint }) {
  if (chain === "sepolia") {
    // Sepolia's suggested tip (a few wei) can leave transactions pending for minutes; tip 0.05 gwei.
    const block = await pub(chain).getBlock();
    const tip = 50_000_000n;
    return { maxPriorityFeePerGas: tip, maxFeePerGas: (block.baseFeePerGas ?? 0n) * 2n + tip };
  }
  if (chain !== "hedera") return {};
  const client = pub(chain);
  const [gas, gasPrice] = await Promise.all([
    client.estimateGas({ account: request.account, to: request.to, data: request.data, value: request.value }),
    client.getGasPrice(),
  ]);
  return { gas: (gas * 115n) / 100n, gasPrice, type: "legacy" as const };
}

export interface WriteResult {
  hash: Hex;
  receipt: TransactionReceipt;
  url: string;
}

export async function write<
  const abi extends Abi,
  fn extends ContractFunctionName<abi, "nonpayable" | "payable">,
>(
  role: Role,
  chain: ChainKey,
  c: { address: Address; abi: abi; functionName: fn; args: ContractFunctionArgs<abi, "nonpayable" | "payable", fn> },
): Promise<WriteResult> {
  const client = pub(chain);
  const from = account(role);
  const { request } = await client.simulateContract({ ...(c as any), account: from });
  const { encodeFunctionData } = await import("viem");
  const data = encodeFunctionData(c as any);
  const fees = await hederaFees(chain, { account: from.address, to: c.address, data });
  const hash = await wallet(role, chain).writeContract({ ...(request as any), ...fees });
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 300_000 });
  if (receipt.status !== "success") throw new Error(`${String(c.functionName)} reverted: ${hash}`);
  return { hash, receipt, url: chain === "hedera" ? explorer.hedera.tx(hash) : explorer.sepolia.tx(hash) };
}

/** Send a transaction we *expect* to revert, skipping simulation, so the refusal is recorded on-chain. */
export async function sendExpectingRevert(role: Role, chain: ChainKey, to: Address, data: Hex, gas = 120_000n) {
  const client = pub(chain);
  const gasPrice = (await client.getGasPrice()) + (chain === "sepolia" ? 50_000_000n : 0n);
  const hash = await wallet(role, chain).sendTransaction({ to, data, gas, gasPrice, type: "legacy" } as any);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 300_000 });
  return { hash, receipt, reverted: receipt.status !== "success", url: chain === "hedera" ? explorer.hedera.tx(hash) : explorer.sepolia.tx(hash) };
}

export async function deploy(role: Role, chain: ChainKey, abi: Abi, bytecode: Hex, args: readonly unknown[] = []) {
  const client = pub(chain);
  const from = account(role);
  const { encodeDeployData } = await import("viem");
  const data = encodeDeployData({ abi, bytecode, args } as any);
  const fees = await hederaFees(chain, { account: from.address, data });
  const hash = await wallet(role, chain).sendTransaction({ data, ...fees } as any);
  const receipt = await client.waitForTransactionReceipt({ hash, timeout: 300_000 });
  if (receipt.status !== "success" || !receipt.contractAddress) throw new Error(`deploy failed: ${hash}`);
  return { address: receipt.contractAddress, hash, receipt };
}
