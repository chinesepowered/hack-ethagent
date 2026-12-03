import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** Repository root (agents/src/lib -> ../../..). */
export const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..");

/** Secrets live outside the repo: keys.json (testnet keys) and .env (API keys). */
export const SECRETS_DIR = process.env.CAPY_SECRETS_DIR ?? path.join(os.homedir(), ".capyguard");

function loadEnvFile(file: string) {
  if (!fs.existsSync(file)) return;
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, "");
  }
}
loadEnvFile(path.join(REPO_ROOT, ".env"));
loadEnvFile(path.join(SECRETS_DIR, ".env"));

export const env = {
  hederaRpc: process.env.HEDERA_RPC_URL ?? "https://testnet.hashio.io/api",
  mirror: process.env.HEDERA_MIRROR_URL ?? "https://testnet.mirrornode.hedera.com",
  sepoliaRpc: process.env.SEPOLIA_RPC_URL ?? "https://ethereum-sepolia-rpc.publicnode.com",
  llmBaseUrl: process.env.LLM_BASE_URL ?? "https://api.inference.wandb.ai/v1",
  llmApiKey: process.env.LLM_API_KEY ?? "",
  llmModel: process.env.LLM_MODEL ?? "Qwen/Qwen3.8-27B",
  dashboardUrl: process.env.DASHBOARD_URL ?? "https://chinesepowered.github.io/hack-ethagent/",
};

export const DEPLOYMENTS_DIR = path.join(REPO_ROOT, "deployments");

export function readDeployment<T = Record<string, any>>(name: string): T {
  const file = path.join(DEPLOYMENTS_DIR, `${name}.json`);
  return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf8")) : ({} as T);
}

/** Merge-and-write a deployment record (addresses, tx hashes, topic ids) for the README and dashboard. */
export function writeDeployment(name: string, patch: Record<string, any>) {
  const current = readDeployment(name);
  const next = deepMerge(current, patch);
  fs.mkdirSync(DEPLOYMENTS_DIR, { recursive: true });
  fs.writeFileSync(path.join(DEPLOYMENTS_DIR, `${name}.json`), JSON.stringify(next, null, 2) + "\n");
  return next;
}

function deepMerge(a: any, b: any): any {
  if (Array.isArray(a) || Array.isArray(b) || typeof a !== "object" || typeof b !== "object" || !a || !b) return b;
  const out = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = k in a ? deepMerge(a[k], v) : v;
  return out;
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
