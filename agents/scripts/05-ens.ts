// ENSv2 on Sepolia: capyguard.eth, the crew as a subtree of owned subnames, Alice's own name with
// one record delegated to her guardian, and every agent-identity ENSIP the crew can honestly use.
// Idempotent: progress is saved to deployments/sepolia.json after every step.
import {
  encodeAbiParameters,
  encodeFunctionData,
  keccak256,
  labelhash,
  parseEther,
  toHex,
  zeroAddress,
  zeroHash,
  type Address,
  type Hex,
} from "viem";
import {
  ENSV2_SEPOLIA as E,
  ethRegistrarAbi,
  ethRegistryAbi,
  mockUSDCAbi,
  permissionedResolverAbi,
  userRegistryAbi,
  verifiableFactoryAbi,
} from "../src/generated/ensv2.js";
import { IDENTITY_REGISTRY } from "../src/generated/erc8004.js";
import {
  ALL_ROLES,
  GUARDIAN_STATUS_KEY,
  HEDERA_TESTNET_CHAIN_ID,
  REGISTRY_ROLE,
  RESOLVER_ROLE,
  SEPOLIA_CHAIN_ID,
  STATUS_KEY,
  admin,
  agentRegistrationKey,
  dns,
  evmCoinType,
  ownedAccountRecords,
  readText,
  resourceOfKey,
  setAddressCall,
  setDataCall,
  setTextCall,
  textSetterScope,
} from "../src/lib/ens.js";
import { env, readDeployment, sleep, writeDeployment } from "../src/lib/env.js";
import { explorer, pub, sendExpectingRevert, wallet, write } from "../src/lib/evm.js";
import { account, addressOf, key, type Role } from "../src/lib/keys.js";
import { CREW, ENS_PARENT, avatarUrl, ensName, type CrewName } from "../src/lib/profiles.js";

const client = pub("sepolia");
const hedera = readDeployment("hedera-testnet");
const ens: Record<string, any> = readDeployment("sepolia").ens ?? {};
const save = () => writeDeployment("sepolia", { network: { name: "Sepolia", chainId: SEPOLIA_CHAIN_ID }, ens });
const LABEL = ENS_PARENT.replace(/\.eth$/, "");
const YEAR = 31_536_000n;

// 0. Every actor that signs its own ENS transactions needs a little Sepolia ETH.
for (const who of ["alice", "matcha", "mochi", "yuzu", "relayer"] as Role[]) {
  const bal = await client.getBalance({ address: addressOf(who) });
  if (bal < parseEther("0.002")) {
    const hash = await wallet("deployer", "sepolia").sendTransaction({ to: addressOf(who), value: parseEther("0.004") } as any);
    await client.waitForTransactionReceipt({ hash });
    console.log(`funded ${who} with 0.004 Sepolia ETH`);
  }
}

/** Deploy (or find) a per-owner PermissionedResolver proxy, with its first records set at init. */
async function resolverFor(owner: Role, salt: string, calls: Hex[]): Promise<Address> {
  const s = BigInt(keccak256(toHex(salt)));
  const predicted = await client.readContract({ address: E.VerifiableFactory, abi: verifiableFactoryAbi, functionName: "predictProxyAddress", args: [addressOf(owner), s] });
  const code = await client.getCode({ address: predicted });
  if (code && code !== "0x") return predicted;
  const init = encodeFunctionData({ abi: permissionedResolverAbi, functionName: "initialize", args: [[{ account: addressOf(owner), roleBitmap: ALL_ROLES }], calls] });
  const r = await write(owner, "sepolia", { address: E.VerifiableFactory, abi: verifiableFactoryAbi, functionName: "deployProxy", args: [E.PermissionedResolverImpl, s, init] });
  console.log(`resolver ${salt} -> ${predicted}`, r.url);
  return predicted;
}

const dashboard = env.dashboardUrl;
const crewTopic: string = hedera.hcs.crewTopic;

// 1. The fleet's subregistry: every crew member (and every protected borrower) is an owned subname.
if (!ens.subregistry) {
  const s = BigInt(keccak256(toHex(`${ENS_PARENT}/subregistry`)));
  const predicted = await client.readContract({ address: E.VerifiableFactory, abi: verifiableFactoryAbi, functionName: "predictProxyAddress", args: [addressOf("deployer"), s] });
  if ((await client.getCode({ address: predicted })) === undefined) {
    const init = encodeFunctionData({ abi: userRegistryAbi, functionName: "initialize", args: [[{ account: addressOf("deployer"), roleBitmap: ALL_ROLES }]] });
    const r = await write("deployer", "sepolia", { address: E.VerifiableFactory, abi: verifiableFactoryAbi, functionName: "deployProxy", args: [E.UserRegistryImpl, s, init] });
    console.log("subregistry", predicted, r.url);
  }
  ens.subregistry = predicted;
  save();
}

// 2. capyguard.eth itself (commit-reveal, paid in Sepolia MockUSDC), pointing at the subregistry.
if (!ens.parent?.registerTx) {
  const parent = ENS_PARENT;
  const resolver = await resolverFor("deployer", `${parent}/root`, [
    setTextCall(parent, "description", "CapyGuard: an AI liquidation-guardian crew that can only help you. Markets panic. Capybaras don't."),
    setTextCall(parent, "url", dashboard),
    setTextCall(parent, "avatar", avatarUrl("matcha").replace("matcha", "capyguard")),
    setTextCall(parent, "com.github", "chinesepowered/hack-ethagent"),
    setTextCall(parent, "agent-context", `CapyGuard crew: ${Object.keys(CREW).map((a) => ensName(a as CrewName)).join(", ")}. They coordinate on Hedera Consensus Service topic ${crewTopic} and guard borrowers through CapyGuardVault on Hedera testnet.`),
    setTextCall(parent, "agent-endpoint[web]", dashboard),
  ]);
  ens.parent = { name: parent, resolver };
  save();
  if (await client.readContract({ address: E.ETHRegistrar, abi: ethRegistrarAbi, functionName: "isAvailable", args: [LABEL] })) {
    const [base, premium] = await client.readContract({ address: E.ETHRegistrar, abi: ethRegistrarAbi, functionName: "getRegisterPrice", args: [LABEL, YEAR, E.MockUSDC] });
    const price = base + premium;
    const bal = await client.readContract({ address: E.MockUSDC, abi: mockUSDCAbi, functionName: "balanceOf", args: [addressOf("deployer")] });
    if (bal < price) await write("deployer", "sepolia", { address: E.MockUSDC, abi: mockUSDCAbi, functionName: "mint", args: [addressOf("deployer"), price * 2n] });
    await write("deployer", "sepolia", { address: E.MockUSDC, abi: mockUSDCAbi, functionName: "approve", args: [E.ETHRegistrar, price] });
    ens.parent.secret ??= keccak256(toHex(`capyguard:${Date.now()}`));
    save();
    const args = [LABEL, addressOf("deployer"), ens.parent.secret, ens.subregistry, resolver, YEAR, zeroHash] as const;
    const commitment = await client.readContract({ address: E.ETHRegistrar, abi: ethRegistrarAbi, functionName: "makeCommitment", args });
    const c = await write("deployer", "sepolia", { address: E.ETHRegistrar, abi: ethRegistrarAbi, functionName: "commit", args: [commitment] });
    console.log("committed", c.url, "(waiting 70s for the commitment to mature)");
    await sleep(70_000);
    const r = await write("deployer", "sepolia", {
      address: E.ETHRegistrar,
      abi: ethRegistrarAbi,
      functionName: "register",
      args: [LABEL, addressOf("deployer"), ens.parent.secret, ens.subregistry, resolver, YEAR, E.MockUSDC, zeroHash],
    });
    ens.parent.commitTx = c.url;
    ens.parent.registerTx = r.url;
    console.log(`registered ${parent}`, r.url);
  }
  // Anchor the subregistry under capyguard.eth so names resolve canonically.
  const p = await write("deployer", "sepolia", { address: ens.subregistry, abi: userRegistryAbi, functionName: "setParent", args: [E.ETHRegistry, LABEL] });
  ens.parent.setParentTx = p.url;
  save();
}

const parentState = await client.readContract({ address: E.ETHRegistry, abi: ethRegistryAbi, functionName: "getState", args: [BigInt(labelhash(LABEL))] });
const expiry = parentState.expiry;

/** Register `label` in the capyguard.eth subregistry. */
async function subname(label: string, owner: Role, resolver: Address, roleBitmap: bigint) {
  const current = await client.readContract({ address: ens.subregistry, abi: userRegistryAbi, functionName: "getResolver", args: [label] });
  if (current !== zeroAddress) return;
  const r = await write("deployer", "sepolia", {
    address: ens.subregistry,
    abi: userRegistryAbi,
    functionName: "register",
    args: [label, addressOf(owner), zeroAddress, resolver, roleBitmap, expiry],
  });
  console.log(`registered ${label}.${ENS_PARENT} (owner ${owner})`, r.url);
  return r.url;
}

/** Delegate exactly one text key on `resolver` to `delegate` (ENSv2 Enhanced Access Control). */
async function delegateTextKey(owner: Role, resolver: Address, textKey: string, delegate: Role) {
  const has = await client.readContract({ address: resolver, abi: permissionedResolverAbi, functionName: "hasRoles", args: [resourceOfKey(textKey), RESOLVER_ROLE.SET_TEXT, addressOf(delegate)] });
  if (has) return;
  const r = await write(owner, "sepolia", { address: resolver, abi: permissionedResolverAbi, functionName: "grantSetterRoles", args: [textSetterScope(textKey), addressOf(delegate)] });
  console.log(`  EAC: ${delegate} may set only "${textKey}" on ${resolver}`, r.url);
  return r.url;
}

// 3. The crew: one owned subname + one resolver per capybara, so each delegation is per-name.
const OPERATOR_NAME_ROLES =
  REGISTRY_ROLE.SET_RESOLVER | admin(REGISTRY_ROLE.SET_RESOLVER) | REGISTRY_ROLE.UNREGISTER | admin(REGISTRY_ROLE.UNREGISTER) | REGISTRY_ROLE.RENEW | REGISTRY_ROLE.CAN_TRANSFER_ADMIN;
ens.agents ??= {};
for (const agent of Object.keys(CREW) as CrewName[]) {
  const name = ensName(agent);
  const p = CREW[agent];
  const me = addressOf(agent);
  const agentId = hedera.erc8004.agents[agent].agentId;
  const records = [
    setTextCall(name, "description", `${p.emoji} ${p.name}, CapyGuard ${p.title.toLowerCase()}. ${p.blurb}`),
    setTextCall(name, "avatar", avatarUrl(agent)),
    setTextCall(name, "url", dashboard),
    // ENSIP-26: agent context + endpoint
    setTextCall(name, "agent-context", `${p.name} is the ${p.title.toLowerCase()} of the CapyGuard crew (${ENS_PARENT}). ${p.blurb} Every message it sends is on Hedera Consensus Service topic ${crewTopic}; its identity is ERC-8004 agent #${agentId} on Hedera testnet.`),
    setTextCall(name, "agent-endpoint[web]", dashboard),
    // ENSIP-25: link to the ERC-8004 registry entry on Hedera testnet (chain 296)
    setTextCall(name, agentRegistrationKey(HEDERA_TESTNET_CHAIN_ID, IDENTITY_REGISTRY, agentId), "1"),
    setTextCall(name, "capyguard.hcs-topic", crewTopic),
    setTextCall(name, "capyguard.hedera-account", key(agent).hederaId!),
    setTextCall(name, STATUS_KEY, "on duty"),
    setAddressCall(name, 60n, me),
    setAddressCall(name, evmCoinType(HEDERA_TESTNET_CHAIN_ID), me),
    // ENSIP-28: the accounts this agent operates, each with its own signed consent
    ...[
      ...(await ownedAccountRecords(name, HEDERA_TESTNET_CHAIN_ID, account(agent))),
      ...(await ownedAccountRecords(name, SEPOLIA_CHAIN_ID, account(agent))),
    ].map((r) => setDataCall(name, r.key, r.value)),
    setDataCall(name, "accounts-chains", encodeAbiParameters([{ type: "uint256" }, { type: "uint256" }], [BigInt(HEDERA_TESTNET_CHAIN_ID), BigInt(SEPOLIA_CHAIN_ID)])),
  ];
  const resolver = await resolverFor("deployer", `${ENS_PARENT}/${agent}`, records);
  const registerTx = await subname(agent, "deployer", resolver, OPERATOR_NAME_ROLES);
  const grantTx = await delegateTextKey("deployer", resolver, STATUS_KEY, agent);
  ens.agents[agent] = { ...(ens.agents[agent] ?? {}), name, resolver, agentId, ...(registerTx && { registerTx }), ...(grantTx && { grantStatusTx: grantTx }) };
  save();
}

// 4. Alice owns alice.capyguard.eth and her own resolver, and delegates ONE record to her guardian.
{
  const name = `alice.${ENS_PARENT}`;
  const resolver = await resolverFor("alice", `${ENS_PARENT}/alice`, [
    setTextCall(name, "description", "Borrower on CapyGuard's Hedera testnet market, protected by matcha.capyguard.eth."),
    setTextCall(name, "capyguard.guardian", ensName("matcha")),
    setTextCall(name, "url", dashboard),
    setAddressCall(name, 60n, addressOf("alice")),
    setAddressCall(name, evmCoinType(HEDERA_TESTNET_CHAIN_ID), addressOf("alice")),
    ...(await ownedAccountRecords(name, HEDERA_TESTNET_CHAIN_ID, account("alice"))).map((r) => setDataCall(name, r.key, r.value)),
  ]);
  const ALICE_ROLES = REGISTRY_ROLE.SET_RESOLVER | admin(REGISTRY_ROLE.SET_RESOLVER) | REGISTRY_ROLE.CAN_TRANSFER_ADMIN;
  const registerTx = await subname("alice", "alice", resolver, ALICE_ROLES);
  const grantTx = await delegateTextKey("alice", resolver, GUARDIAN_STATUS_KEY, "matcha");
  ens.alice = { ...(ens.alice ?? {}), name, resolver, delegatedKey: GUARDIAN_STATUS_KEY, delegate: ensName("matcha"), ...(registerTx && { registerTx }), ...(grantTx && { grantTx }) };
  save();

  // Matcha uses its delegation...
  if (!ens.alice.firstStatusTx) {
    const r = await write("matcha", "sepolia", { address: resolver, abi: permissionedResolverAbi, functionName: "setText", args: [dns(name), GUARDIAN_STATUS_KEY, "Protected by matcha.capyguard.eth · HF 1.32 · on watch"] });
    ens.alice.firstStatusTx = r.url;
    save();
  }
  // ...and is refused everything else, on-chain.
  if (!ens.alice.rejected) {
    const tryDescription = await sendExpectingRevert("matcha", "sepolia", resolver, setTextCall(name, "description", "hijacked by my own guardian"), 150_000n);
    const tryAddress = await sendExpectingRevert("matcha", "sepolia", resolver, setAddressCall(name, 60n, addressOf("matcha")), 150_000n);
    ens.alice.rejected = {
      setDescription: { tx: tryDescription.url, reverted: tryDescription.reverted },
      setEthAddress: { tx: tryAddress.url, reverted: tryAddress.reverted },
    };
    save();
    console.log("  Matcha tried to edit Alice's description and address: reverted =", tryDescription.reverted, tryAddress.reverted);
  }
}

// 5. Read everything back through the ENSv2 Universal Resolver, like any wallet would.
for (const name of [ENS_PARENT, ...Object.keys(CREW).map((a) => ensName(a as CrewName)), `alice.${ENS_PARENT}`]) {
  const [description, status, guardian] = await Promise.all([readText(name, "description"), readText(name, STATUS_KEY), readText(name, GUARDIAN_STATUS_KEY)]);
  console.log(`${name.padEnd(24)} ${(status || guardian || "").padEnd(50)} ${description.slice(0, 60)}`);
}
console.log("sepolia explorer:", explorer.sepolia.address(ens.subregistry));
process.exit(0);
