// Generate one testnet key per actor (kept outside the repo, in $CAPY_SECRETS_DIR/keys.json).
import fs from "node:fs";
import path from "node:path";
import type { Hex } from "viem";
import { SECRETS_DIR } from "../src/lib/env.js";
import { ensureKeys } from "../src/lib/keys.js";

// Reuse an already-funded deployer key if one exists.
const legacy = path.join(SECRETS_DIR, "deployer.json");
const seed = fs.existsSync(legacy) ? { deployer: JSON.parse(fs.readFileSync(legacy, "utf8")).privateKey as Hex } : undefined;

const keys = ensureKeys(seed);
for (const [role, k] of Object.entries(keys)) console.log(role.padEnd(9), k.address, k.hederaId ?? "");
