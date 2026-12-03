// Read-only access to Hedera (mirror node REST, CORS-enabled) and ENSv2 on Sepolia (public RPC).
import {
  createPublicClient,
  decodeAbiParameters,
  decodeFunctionResult,
  encodeFunctionData,
  http,
  namehash,
  numberToHex,
  parseAbi,
  toHex,
  verifyTypedData,
  type Abi,
  type Address,
  type Hex,
} from "viem";
import { sepolia } from "viem/chains";
import { packetToBytes } from "viem/ens";

export const MIRROR = "https://testnet.mirrornode.hedera.com/api/v1";
export const UNIVERSAL_RESOLVER_V2 = "0x24e1d8e068620b647ca097f961a61055f4f42d72" as const;
export const IDENTITY_REGISTRY = "0x8004A818BFB912233c491871b3d84c89A494BD9e" as const;
export const HEDERA_CHAIN_ID = 296;
export const SEPOLIA_CHAIN_ID = 11155111;

export const sepoliaClient = createPublicClient({ chain: sepolia, transport: http("https://ethereum-sepolia-rpc.publicnode.com") });

/** eth_call against Hedera through the mirror node (no wallet, no RPC key, works from any browser). */
export async function hederaCall<T = any>(to: Address, abi: Abi, functionName: string, args: readonly unknown[] = []): Promise<T> {
  const data = encodeFunctionData({ abi, functionName, args } as any);
  const res = await fetch(`${MIRROR}/contracts/call`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ data, to, block: "latest", estimate: false }),
  });
  if (!res.ok) throw new Error(`mirror call ${functionName}: ${res.status}`);
  const { result } = await res.json();
  return decodeFunctionResult({ abi, functionName, data: result } as any) as T;
}

export interface CrewMessage {
  seq: number;
  at: string; // consensus timestamp
  payer: string;
  agent: "mochi" | "yuzu" | "matcha";
  kind: string;
  msg: string;
  pos?: string;
  ref?: number;
  tx?: string;
  data?: Record<string, any>;
}

export async function crewMessages(topicId: string, limit = 60): Promise<CrewMessage[]> {
  const res = await fetch(`${MIRROR}/topics/${topicId}/messages?order=desc&limit=${limit}`);
  if (!res.ok) return [];
  const { messages } = await res.json();
  return messages
    .map((m: any) => {
      try {
        const body = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m.message), (c) => c.charCodeAt(0))));
        return { ...body, seq: m.sequence_number, at: m.consensus_timestamp, payer: m.payer_account_id };
      } catch {
        return null;
      }
    })
    .filter(Boolean);
}

// ------------------------------------------------------------------ ENS (ENSv2 Universal Resolver)

const dns = (name: string) => toHex(packetToBytes(name));
const urAbi = parseAbi(["function resolve(bytes name, bytes data) view returns (bytes, address)"]);
const dataAbi = parseAbi(["function data(bytes32 node, string key) view returns (bytes)"]);

export async function ensText(name: string, key: string): Promise<string> {
  try {
    return (await sepoliaClient.getEnsText({ name, key, universalResolverAddress: UNIVERSAL_RESOLVER_V2 })) ?? "";
  } catch {
    return "";
  }
}

export async function ensAddr(name: string, chainId?: number): Promise<Address | null> {
  try {
    return await sepoliaClient.getEnsAddress({
      name,
      universalResolverAddress: UNIVERSAL_RESOLVER_V2,
      ...(chainId && { coinType: 0x80000000n | BigInt(chainId) }),
    });
  } catch {
    return null;
  }
}

/** ENSIP-24 data record, read through the Universal Resolver. */
export async function ensData(name: string, key: string): Promise<Hex> {
  try {
    const call = encodeFunctionData({ abi: dataAbi, functionName: "data", args: [namehash(name), key] });
    const [result] = await sepoliaClient.readContract({ address: UNIVERSAL_RESOLVER_V2, abi: urAbi, functionName: "resolve", args: [dns(name), call] });
    return decodeFunctionResult({ abi: dataAbi, functionName: "data", data: result }) as Hex;
  } catch {
    return "0x";
  }
}

/** ERC-7930 interoperable address (EVM), as used by ENSIP-25. */
export function erc7930(chainId: number, address: Address): string {
  let ref = numberToHex(chainId).slice(2);
  if (ref.length % 2) ref = "0" + ref;
  return `0x00010000${(ref.length / 2).toString(16).padStart(2, "0")}${ref}14${address.slice(2).toLowerCase()}`;
}

export interface OwnedAccount {
  chainId: number;
  account: Address;
  expiresAt: number;
  verified: boolean;
}

/** ENSIP-28: list the accounts a name claims, and verify each account's own EIP-712 consent. */
export async function ownedAccounts(name: string, chainId: number): Promise<OwnedAccount[]> {
  const list = await ensData(name, `accounts[${chainId}]`);
  if (!list || list === "0x") return [];
  const n = (list.length - 2) / 64;
  const accounts = decodeAbiParameters(Array.from({ length: n }, () => ({ type: "address" as const })), list) as Address[];
  return Promise.all(
    accounts.map(async (account) => {
      const proof = await ensData(name, `accounts[${chainId}][${account.toLowerCase()}]`);
      if (!proof || proof === "0x") return { chainId, account, expiresAt: 0, verified: false };
      const [expiresAt, signature] = decodeAbiParameters([{ type: "uint256" }, { type: "bytes" }], proof);
      const verified =
        Number(expiresAt) * 1000 > Date.now() &&
        (await verifyTypedData({
          address: account,
          domain: { name: "ENS Name Owned Accounts", version: "1", chainId: SEPOLIA_CHAIN_ID },
          types: {
            Consent: [
              { name: "node", type: "bytes32" },
              { name: "accountChainId", type: "uint256" },
              { name: "account", type: "address" },
              { name: "expiresAt", type: "uint256" },
            ],
          },
          primaryType: "Consent",
          message: { node: namehash(name), accountChainId: BigInt(chainId), account, expiresAt },
          signature,
        }));
      return { chainId, account, expiresAt: Number(expiresAt), verified };
    }),
  );
}

export const identityAbi = parseAbi([
  "function ownerOf(uint256 agentId) view returns (address)",
  "function getMetadata(uint256 agentId, string metadataKey) view returns (bytes)",
  "function tokenURI(uint256 agentId) view returns (string)",
]);
