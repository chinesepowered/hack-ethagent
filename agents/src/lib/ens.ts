/**
 * ENSv2 helpers: DNS-encoded names, EAC role bitmaps, ERC-7930 interoperable addresses (ENSIP-25),
 * owned-account consent proofs (ENSIP-28), and the writers the crew uses to keep its records live.
 */
import {
  encodeAbiParameters,
  encodeFunctionData,
  keccak256,
  namehash,
  numberToHex,
  toHex,
  type Address,
  type Hex,
  type LocalAccount,
} from "viem";
import { packetToBytes } from "viem/ens";
import { ENSV2_SEPOLIA, permissionedResolverAbi, universalResolverV2Abi } from "../generated/ensv2.js";
import { readDeployment } from "./env.js";
import { pub, write } from "./evm.js";
import type { Role } from "./keys.js";

export const SEPOLIA_CHAIN_ID = 11155111;
export const HEDERA_TESTNET_CHAIN_ID = 296;

/** Setters take the DNS wire-format name, not a namehash. */
export const dns = (name: string): Hex => toHex(packetToBytes(name));

/** Every regular role and its admin counterpart (the ENS CLI's default for a fresh resolver). */
export const ALL_ROLES = BigInt("0x" + "1".repeat(64));
export const admin = (role: bigint) => role << 128n;

export const RESOLVER_ROLE = { SET_ADDRESS: 1n << 0n, SET_TEXT: 1n << 4n, SET_DATA: 1n << 24n, LINK: 1n << 28n } as const;
export const REGISTRY_ROLE = {
  REGISTRAR: 1n << 0n,
  SET_PARENT: 1n << 8n,
  UNREGISTER: 1n << 12n,
  RENEW: 1n << 16n,
  SET_SUBREGISTRY: 1n << 20n,
  SET_RESOLVER: 1n << 24n,
  CAN_TRANSFER_ADMIN: (1n << 28n) << 128n,
} as const;

/** ENSIP-11 / ENSIP-19 coin type for an EVM chain. */
export const evmCoinType = (chainId: number) => 0x80000000n | BigInt(chainId);

/** ERC-7930 v1 interoperable address for an EVM chain + 20-byte address. */
export function erc7930(chainId: number, address: Address): Hex {
  let ref = numberToHex(chainId).slice(2);
  if (ref.length % 2) ref = "0" + ref;
  const refLen = (ref.length / 2).toString(16).padStart(2, "0");
  return `0x00010000${refLen}${ref}14${address.slice(2).toLowerCase()}` as Hex;
}

/** ENSIP-25 text record key linking a name to its ERC-8004 registry entry. */
export const agentRegistrationKey = (chainId: number, registry: Address, agentId: number | bigint) =>
  `agent-registration[${erc7930(chainId, registry)}][${agentId}]`;

// ------------------------------------------------------------------ ENSIP-28 owned accounts

export const CONSENT_TYPES = {
  Consent: [
    { name: "node", type: "bytes32" },
    { name: "accountChainId", type: "uint256" },
    { name: "account", type: "address" },
    { name: "expiresAt", type: "uint256" },
  ],
} as const;

export const accountsKey = (chainId: number) => `accounts[${chainId}]`;
export const proofKey = (chainId: number, account: Address) => `accounts[${chainId}][${account.toLowerCase()}]`;
export const encodeAccounts = (accounts: Address[]) =>
  encodeAbiParameters(
    accounts.map(() => ({ type: "address" as const })),
    accounts,
  );

/** The listed account signs consent to being associated with `name` (EIP-712, no verifyingContract). */
export async function ownedAccountRecords(name: string, accountChainId: number, signer: LocalAccount, ttlDays = 180) {
  const expiresAt = BigInt(Math.floor(Date.now() / 1000) + ttlDays * 86_400);
  const signature = await signer.signTypedData({
    domain: { name: "ENS Name Owned Accounts", version: "1", chainId: SEPOLIA_CHAIN_ID },
    types: CONSENT_TYPES,
    primaryType: "Consent",
    message: { node: namehash(name), accountChainId: BigInt(accountChainId), account: signer.address, expiresAt },
  });
  return [
    { key: accountsKey(accountChainId), value: encodeAccounts([signer.address]) },
    { key: proofKey(accountChainId, signer.address), value: encodeAbiParameters([{ type: "uint256" }, { type: "bytes" }], [expiresAt, signature]) },
  ];
}

// ------------------------------------------------------------------ resolver calldata

export const setTextCall = (name: string, key: string, value: string) =>
  encodeFunctionData({ abi: permissionedResolverAbi, functionName: "setText", args: [dns(name), key, value] });
export const setDataCall = (name: string, key: string, value: Hex) =>
  encodeFunctionData({ abi: permissionedResolverAbi, functionName: "setData", args: [dns(name), key, value] });
export const setAddressCall = (name: string, coinType: bigint, address: Address) =>
  encodeFunctionData({ abi: permissionedResolverAbi, functionName: "setAddress", args: [dns(name), coinType, address] });
/** EAC: a setter call whose selector + argument (e.g. the text key) define the delegated scope. */
export const textSetterScope = (key: string) =>
  encodeFunctionData({ abi: permissionedResolverAbi, functionName: "setText", args: ["0x", key, ""] });
export const resourceOfKey = (key: string) => BigInt(keccak256(toHex(key)));

// ------------------------------------------------------------------ live records

/** Read a text record through the ENSv2 Universal Resolver (what any wallet or app would do). */
export async function readText(name: string, key: string): Promise<string> {
  return (
    (await pub("sepolia").getEnsText({ name, key, universalResolverAddress: ENSV2_SEPOLIA.UniversalResolverV2 as Address })) ?? ""
  );
}

export const STATUS_KEY = "status";
export const GUARDIAN_STATUS_KEY = "capyguard.status";

/**
 * Matcha keeps two ENS records current after every rescue, using only the narrow rights it was
 * delegated: `status` on its own name, and `capyguard.status` on Alice's name. Best-effort: an
 * ENS hiccup on Sepolia never blocks a rescue on Hedera.
 */
export async function publishGuardianStatus(role: Role, text: string) {
  const ens = readDeployment("sepolia").ens;
  if (!ens?.alice?.resolver) return;
  try {
    await write(role, "sepolia", { address: ens.alice.resolver, abi: permissionedResolverAbi, functionName: "setText", args: [dns(ens.alice.name), GUARDIAN_STATUS_KEY, text] });
    const own = ens.agents?.[role];
    if (own?.resolver) {
      await write(role, "sepolia", { address: own.resolver, abi: permissionedResolverAbi, functionName: "setText", args: [dns(own.name), STATUS_KEY, text] });
    }
    console.log(`🪪 ENS     ${role}: "${text}" → ${ens.alice.name} [${GUARDIAN_STATUS_KEY}]`);
  } catch (e) {
    console.warn("ENS status update skipped:", (e as Error).message.split("\n")[0]);
  }
}

void universalResolverV2Abi;
