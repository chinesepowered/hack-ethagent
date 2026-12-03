import fs from "node:fs";
import path from "node:path";
import type { Address, Hex } from "viem";
import { generatePrivateKey, privateKeyToAccount } from "viem/accounts";
import { SECRETS_DIR } from "./env.js";

/**
 * Every actor in the demo has its own secp256k1 key. The same key gives the same 0x address on
 * Hedera (as an EVM alias) and on Sepolia, which is what lets one ENS name vouch for an agent on
 * both chains (ENSIP-28).
 */
export const ROLES = [
  "deployer", // operator: deploys contracts, owns capyguard.eth
  "mochi", // sentinel: watches prices, positions and news; reports the oracle price
  "yuzu", // strategist: LLM reasoning, proposes rescues
  "matcha", // risk officer: enforces the rulebook, executes rescues (the vault's guardian)
  "caiman", // the liquidator bot the crew defends against
  "alice", // protected borrower
  "bob", // unprotected borrower
  "relayer", // Bloxchain broadcaster on Sepolia (submits and pays gas, cannot sign)
  "recovery", // Bloxchain recovery address on Sepolia
] as const;
export type Role = (typeof ROLES)[number];

export interface KeyEntry {
  privateKey: Hex;
  address: Address;
  hederaId?: string;
}

const KEYS_FILE = path.join(SECRETS_DIR, "keys.json");

export function loadKeys(): Partial<Record<Role, KeyEntry>> {
  return fs.existsSync(KEYS_FILE) ? JSON.parse(fs.readFileSync(KEYS_FILE, "utf8")) : {};
}

export function saveKeys(keys: Partial<Record<Role, KeyEntry>>) {
  fs.mkdirSync(SECRETS_DIR, { recursive: true, mode: 0o700 });
  fs.writeFileSync(KEYS_FILE, JSON.stringify(keys, null, 2) + "\n", { mode: 0o600 });
}

export function ensureKeys(seed?: Partial<Record<Role, Hex>>) {
  const keys = loadKeys();
  for (const role of ROLES) {
    if (keys[role]) continue;
    const pk = seed?.[role] ?? generatePrivateKey();
    keys[role] = { privateKey: pk, address: privateKeyToAccount(pk).address };
  }
  saveKeys(keys);
  return keys as Record<Role, KeyEntry>;
}

export function key(role: Role): KeyEntry {
  const k = loadKeys()[role];
  if (!k) throw new Error(`No key for "${role}" in ${KEYS_FILE}. Run: pnpm --filter @capyguard/agents setup:keys`);
  return k;
}

export const account = (role: Role) => privateKeyToAccount(key(role).privateKey);
export const addressOf = (role: Role) => key(role).address;
