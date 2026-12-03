// Give every crew member an ERC-8004 identity on Hedera testnet. Each capybara registers *itself*
// (it owns its identity NFT) and writes an on-chain back-pointer to its ENS name, which is what
// makes the ENSIP-25 link verifiable in both directions without trusting any web server.
import fs from "node:fs";
import path from "node:path";
import { decodeEventLog, stringToHex } from "viem";
import { IDENTITY_REGISTRY, identityRegistryAbi } from "../src/generated/erc8004.js";
import { REPO_ROOT, env, readDeployment, writeDeployment } from "../src/lib/env.js";
import { explorer, write } from "../src/lib/evm.js";
import { addressOf, key } from "../src/lib/keys.js";
import { CREW, avatarUrl, ensName, registrationUrl, type CrewName } from "../src/lib/profiles.js";

const registry = readDeployment("hedera-testnet").erc8004 ?? { identityRegistry: IDENTITY_REGISTRY, agents: {} };
const outDir = path.join(REPO_ROOT, "web/public/agents");
fs.mkdirSync(outDir, { recursive: true });

for (const agent of Object.keys(CREW) as CrewName[]) {
  let entry = registry.agents[agent];
  if (!entry?.agentId) {
    const r = await write(agent, "hedera", { address: IDENTITY_REGISTRY, abi: identityRegistryAbi, functionName: "register", args: [registrationUrl(agent)] });
    const ev = r.receipt.logs
      .map((l) => {
        try {
          return decodeEventLog({ abi: identityRegistryAbi, ...l });
        } catch {
          return null;
        }
      })
      .find((e) => e?.eventName === "Registered") as any;
    entry = { agentId: Number(ev.args.agentId), owner: addressOf(agent), registerTx: r.url };
    registry.agents[agent] = entry;
    writeDeployment("hedera-testnet", { erc8004: registry });
    console.log(`${agent}: agentId ${entry.agentId}`, r.url);
  }
  if (!entry.ensMetadataTx) {
    const r = await write(agent, "hedera", {
      address: IDENTITY_REGISTRY,
      abi: identityRegistryAbi,
      functionName: "setMetadata",
      args: [BigInt(entry.agentId), "ens", stringToHex(ensName(agent))],
    });
    entry.ensMetadataTx = r.url;
    writeDeployment("hedera-testnet", { erc8004: registry });
    console.log(`${agent}: metadata ens = ${ensName(agent)}`, r.url);
  }

  // The registration file served at agentURI (ERC-8004 "registration-v1").
  const p = CREW[agent];
  const file = {
    type: "https://eips.ethereum.org/EIPS/eip-8004#registration-v1",
    name: `${p.name} · CapyGuard ${p.title.toLowerCase()}`,
    description: p.blurb,
    image: avatarUrl(agent),
    services: [
      { name: "ENS", endpoint: ensName(agent) },
      { name: "web", endpoint: env.dashboardUrl },
    ],
    active: true,
    x402Support: false,
    registrations: [{ agentRegistry: `eip155:296:${IDENTITY_REGISTRY}`, agentId: entry.agentId }],
    supportedTrust: ["reputation"],
    capyguard: {
      role: p.title,
      hederaAccount: key(agent).hederaId,
      evmAddress: addressOf(agent),
      crewTopic: readDeployment("hedera-testnet").hcs.crewTopic,
    },
  };
  fs.writeFileSync(path.join(outDir, `${agent}.json`), JSON.stringify(file, null, 2) + "\n");
}
writeDeployment("hedera-testnet", { erc8004: { identityRegistry: IDENTITY_REGISTRY, hashscan: explorer.hedera.contract(IDENTITY_REGISTRY) } });
console.log(JSON.stringify(registry.agents, null, 1));
process.exit(0);
