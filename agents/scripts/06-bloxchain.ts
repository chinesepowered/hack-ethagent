// Bloxchain on Sepolia: Alice's Aave position lives in a Bloxchain governed account. Three actors
// share it: Alice (owner) signs her own borrowing; the relayer (broadcaster) submits and pays gas;
// Matcha (CAPYGUARD_GUARDIAN role) may sign exactly one thing: AaveRescueAdapter.rescueRepay, which
// can only repay the account's *own* debt. Everything else Matcha signs is refused on-chain.
// Idempotent: progress is saved to deployments/sepolia.json.
import official from "@bloxchain/contracts/official-deployed-addresses.json" with { type: "json" };
import {
  ABIS,
  BasicFactory,
  EngineBlox,
  GAS_ENVELOPE,
  GUARD_CONTROLLER_FUNCTION_SELECTORS as GC,
  GUARD_CONTROLLER_OPERATION_TYPES as GC_OP,
  GuardConfigActionType,
  GuardController,
  MetaTransactionSigner,
  RUNTIME_RBAC_FUNCTION_SELECTORS as RBAC,
  RUNTIME_RBAC_OPERATION_TYPES as RBAC_OP,
  RoleConfigActionType,
  RuntimeRBAC,
  TxAction,
  assertNetworkIsOfficial,
  basicFactorySendGasLimit,
  createBitmapFromActions,
  encodeAddFunctionToRole,
  encodeAddTargetToWhitelist,
  encodeAddWallet,
  encodeCreateRole,
  encodeRegisterFunction,
  getBitValue,
  getOfficialAddress,
  getOfficialBasicMint,
  guardConfigBatchExecutionParams,
  readInnerOutcomes,
  resolveOfficialNetwork,
  roleConfigBatchExecutionParams,
} from "@bloxchain/sdk";
import { AaveV3Sepolia } from "@bgd-labs/aave-address-book";
import { encodeFunctionData, erc20Abi, keccak256, maxUint256, parseUnits, toFunctionSelector, toHex, type Address, type Hex } from "viem";
import { sepolia } from "viem/chains";
import { aaveRescueAdapterAbi, aaveRescueAdapterBytecode } from "../src/generated/contracts.js";
import { readDeployment, writeDeployment } from "../src/lib/env.js";
import { chains, deploy, explorer, pub, wallet, write } from "../src/lib/evm.js";
import { addressOf, type Role } from "../src/lib/keys.js";

const POOL = AaveV3Sepolia.POOL as Address;
const FAUCET = AaveV3Sepolia.FAUCET as Address;
const USDC = AaveV3Sepolia.ASSETS.USDC.UNDERLYING as Address;
const WETH = AaveV3Sepolia.ASSETS.WETH.UNDERLYING as Address;
const USDC_DEBT = AaveV3Sepolia.ASSETS.USDC.V_TOKEN as Address;

const client = pub("sepolia") as any;
const blox: Record<string, any> = readDeployment("sepolia").bloxchain ?? {};
const save = () => writeDeployment("sepolia", { bloxchain: blox });
const network = resolveOfficialNetwork(official as any, sepolia.id);
assertNetworkIsOfficial(network);
const guardDefs = getOfficialAddress(network, "GuardControllerDefinitions");
const rbacDefs = getOfficialAddress(network, "RuntimeRBACDefinitions");
const w = (r: Role) => wallet(r, "sepolia") as any;

const SIG = {
  rescueRepay: "rescueRepay(address,uint256)",
  approve: "approve(address,uint256)",
  borrow: "borrow(address,uint256,uint256,uint16,address)",
  withdraw: "withdraw(address,uint256,address)",
};
const sel = (s: string) => toFunctionSelector(s) as Hex;
const opType = (name: string) => keccak256(toHex(name));
const GUARDIAN_ROLE_NAME = "CAPYGUARD_GUARDIAN";
const GUARDIAN_ROLE = keccak256(toHex(GUARDIAN_ROLE_NAME));
const bits = (...a: TxAction[]) => getBitValue(createBitmapFromActions(a));
const argsOnly = (calldata: Hex) => `0x${calldata.slice(10)}` as Hex;

// 1. The adapter (onBehalfOf is hard-wired to msg.sender).
if (!blox.adapter) {
  const r = await deploy("deployer", "sepolia", aaveRescueAdapterAbi as any, aaveRescueAdapterBytecode, [POOL]);
  blox.adapter = r.address;
  blox.adapterTx = explorer.sepolia.tx(r.hash);
  save();
  console.log("AaveRescueAdapter", r.address);
}
const ADAPTER = blox.adapter as Address;

// 2. Mint Alice's governed account from the official BasicFactory (the owner sends her own mint).
if (!blox.account) {
  const { factory: factoryAddress } = getOfficialBasicMint(network);
  const factory = new BasicFactory(client, w("alice"), factoryAddress, sepolia, basicFactorySendGasLimit(network));
  const mint = await factory.cloneBlox(
    { initialOwner: addressOf("alice"), broadcaster: addressOf("relayer"), recovery: addressOf("recovery"), timeLockPeriodSec: 86_400n },
    { from: addressOf("alice") },
  );
  const receipt = await mint.wait();
  blox.account = factory.cloneAddressFromReceipt(receipt);
  blox.mintTx = explorer.sepolia.tx(receipt.transactionHash);
  blox.factory = factoryAddress;
  save();
  console.log("governed account", blox.account, blox.mintTx);
}
const ACCOUNT = blox.account as Address;

/** Sign a one-signature (request-and-approve) meta-transaction as `signer`. */
async function sign(signer: Role, p: { handlerSelector: Hex; operationType: Hex; target: Address; executionSelector: Hex; executionParams: Hex; gasLimit: bigint }) {
  const reader = new GuardController(client, w(signer), ACCOUNT, sepolia);
  const params = await reader.createMetaTxParams(ACCOUNT, p.handlerSelector, TxAction.SIGN_META_REQUEST_AND_APPROVE, 3600n, 0n, addressOf(signer));
  const unsigned = await reader.generateUnsignedMetaTransactionForNew(addressOf(signer), p.target, 0n, p.gasLimit, p.operationType, p.executionSelector, p.executionParams, params);
  return new MetaTransactionSigner(client, w(signer), ACCOUNT, sepolia).signMetaTransactionWithWallet(unsigned);
}

/** A governed external call: `signer` signs, the relayer (broadcaster) submits and pays gas. */
async function governedCall(signer: Role, target: Address, signature: string, operation: string, calldata: Hex, gasLimit = 400_000n) {
  const signed = await sign(signer, {
    handlerSelector: GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR as Hex,
    operationType: opType(operation),
    target,
    executionSelector: sel(signature),
    executionParams: argsOnly(calldata),
    gasLimit,
  });
  return signed;
}

async function submit(signed: any) {
  const guard = new GuardController(client, w("relayer"), ACCOUNT, sepolia);
  const res = await guard.requestAndApproveExecution(signed, { from: addressOf("relayer") });
  const receipt = await res.wait();
  const outcomes = readInnerOutcomes ? readInnerOutcomes(receipt as any) : [];
  return { hash: receipt.transactionHash as Hex, url: explorer.sepolia.tx(receipt.transactionHash), outcomes };
}

/** Submit a signed meta-tx we expect the account to refuse, skipping simulation so the refusal is on-chain. */
async function submitExpectingRevert(signed: any) {
  const data = encodeFunctionData({ abi: ABIS.GuardController as any, functionName: "requestAndApproveExecution", args: [signed] });
  const gasPrice = (await client.getGasPrice()) + 50_000_000n; // a real tip, or Sepolia leaves it pending
  const hash = await w("relayer").sendTransaction({ to: ACCOUNT, data, gas: 900_000n, gasPrice, type: "legacy", chain: chains.sepolia });
  const receipt = await client.waitForTransactionReceipt({ hash });
  return { hash, url: explorer.sepolia.tx(hash), reverted: receipt.status !== "success" };
}

// 3. Guard config (owner-signed): register the three external functions and allowlist their targets.
if (!blox.guardConfigTx) {
  const actions = [
    { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: encodeRegisterFunction(client, guardDefs, SIG.rescueRepay, "CAPYGUARD_RESCUE", [TxAction.SIGN_META_REQUEST_AND_APPROVE, TxAction.EXECUTE_META_REQUEST_AND_APPROVE]) },
    { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAddTargetToWhitelist(client, guardDefs, sel(SIG.rescueRepay), ADAPTER) },
    { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: encodeRegisterFunction(client, guardDefs, SIG.approve, "ERC20_APPROVE", [TxAction.SIGN_META_REQUEST_AND_APPROVE, TxAction.EXECUTE_META_REQUEST_AND_APPROVE]) },
    { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAddTargetToWhitelist(client, guardDefs, sel(SIG.approve), USDC) },
    { actionType: GuardConfigActionType.REGISTER_FUNCTION, data: encodeRegisterFunction(client, guardDefs, SIG.borrow, "AAVE_BORROW", [TxAction.SIGN_META_REQUEST_AND_APPROVE, TxAction.EXECUTE_META_REQUEST_AND_APPROVE]) },
    { actionType: GuardConfigActionType.ADD_TARGET_TO_WHITELIST, data: encodeAddTargetToWhitelist(client, guardDefs, sel(SIG.borrow), POOL) },
  ];
  const signed = await sign("alice", {
    handlerSelector: GC.GUARD_CONFIG_BATCH_META_SELECTOR as Hex,
    operationType: GC_OP.CONTROLLER_CONFIG_BATCH as Hex,
    target: ACCOUNT,
    executionSelector: GC.GUARD_CONFIG_BATCH_EXECUTE_SELECTOR as Hex,
    executionParams: guardConfigBatchExecutionParams(client, guardDefs, actions as any),
    gasLimit: GAS_ENVELOPE.guardConfigBatch,
  });
  const guard = new GuardController(client, w("relayer"), ACCOUNT, sepolia);
  const res = await guard.guardConfigBatchRequestAndApprove(signed, { from: addressOf("relayer"), gas: GAS_ENVELOPE.guardConfigBatch } as any);
  const receipt = await res.wait();
  blox.guardConfigTx = explorer.sepolia.tx(receipt.transactionHash);
  save();
  console.log("guard config: 3 functions registered + allowlisted", blox.guardConfigTx);
}

// 4. Role config (owner-signed): the guardian role, its single wallet, and every step + gate.
if (!blox.roleConfigTx) {
  const grant = (role: Hex, signature: string, action: TxAction, handler?: Hex[]) => ({
    actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
    data: encodeAddFunctionToRole(client, rbacDefs, role, { functionSelector: sel(signature), grantedActionsBitmap: bits(action), ...(handler && { handlerForSelectors: handler }) }),
  });
  const actions = [
    { actionType: RoleConfigActionType.CREATE_ROLE, data: encodeCreateRole(client, rbacDefs, GUARDIAN_ROLE_NAME, 1n) },
    { actionType: RoleConfigActionType.ADD_WALLET, data: encodeAddWallet(client, rbacDefs, GUARDIAN_ROLE, addressOf("matcha")) },
    // The gate: the guardian may sign through the one-signature handler...
    {
      actionType: RoleConfigActionType.ADD_FUNCTION_TO_ROLE,
      data: encodeAddFunctionToRole(client, rbacDefs, GUARDIAN_ROLE, {
        functionSelector: GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR as Hex,
        grantedActionsBitmap: bits(TxAction.SIGN_META_REQUEST_AND_APPROVE),
        handlerForSelectors: [GC.REQUEST_AND_APPROVE_EXECUTION_SELECTOR as Hex],
      }),
    },
    // ...for exactly one function.
    grant(GUARDIAN_ROLE, SIG.rescueRepay, TxAction.SIGN_META_REQUEST_AND_APPROVE),
    grant(EngineBlox.BROADCASTER_ROLE as Hex, SIG.rescueRepay, TxAction.EXECUTE_META_REQUEST_AND_APPROVE),
    // Alice keeps her own powers: approving the adapter and borrowing.
    grant(EngineBlox.OWNER_ROLE as Hex, SIG.approve, TxAction.SIGN_META_REQUEST_AND_APPROVE),
    grant(EngineBlox.BROADCASTER_ROLE as Hex, SIG.approve, TxAction.EXECUTE_META_REQUEST_AND_APPROVE),
    grant(EngineBlox.OWNER_ROLE as Hex, SIG.borrow, TxAction.SIGN_META_REQUEST_AND_APPROVE),
    grant(EngineBlox.BROADCASTER_ROLE as Hex, SIG.borrow, TxAction.EXECUTE_META_REQUEST_AND_APPROVE),
  ];
  const signed = await sign("alice", {
    handlerSelector: RBAC.ROLE_CONFIG_BATCH_META_SELECTOR as Hex,
    operationType: RBAC_OP.ROLE_CONFIG_BATCH as Hex,
    target: ACCOUNT,
    executionSelector: RBAC.ROLE_CONFIG_BATCH_EXECUTE_SELECTOR as Hex,
    executionParams: roleConfigBatchExecutionParams(client, rbacDefs, actions as any),
    gasLimit: GAS_ENVELOPE.roleConfigBatch,
  });
  const rbac = new RuntimeRBAC(client, w("relayer"), ACCOUNT, sepolia);
  const res = await rbac.roleConfigBatchRequestAndApprove(signed, { from: addressOf("relayer"), gas: GAS_ENVELOPE.roleConfigBatch } as any);
  const receipt = await res.wait();
  blox.roleConfigTx = explorer.sepolia.tx(receipt.transactionHash);
  save();
  console.log(`role config: ${GUARDIAN_ROLE_NAME} -> matcha, gates + steps granted`, blox.roleConfigTx);
}

// 5. Alice's Aave position, held by the account: WETH collateral (supplied on its behalf), USDC debt.
const debtOf = () => client.readContract({ address: USDC_DEBT, abi: erc20Abi, functionName: "balanceOf", args: [ACCOUNT] }) as Promise<bigint>;
if (!blox.position) {
  const faucetAbi = [{ type: "function", name: "mint", stateMutability: "nonpayable", inputs: [{ name: "token", type: "address" }, { name: "to", type: "address" }, { name: "amount", type: "uint256" }], outputs: [{ type: "uint256" }] }] as const;
  const poolAbi = [{ type: "function", name: "supply", stateMutability: "nonpayable", inputs: [{ name: "asset", type: "address" }, { name: "amount", type: "uint256" }, { name: "onBehalfOf", type: "address" }, { name: "referralCode", type: "uint16" }], outputs: [] }] as const;
  const one = parseUnits("1", 18);
  await write("alice", "sepolia", { address: FAUCET, abi: faucetAbi, functionName: "mint", args: [WETH, addressOf("alice"), one] });
  await write("alice", "sepolia", { address: WETH, abi: erc20Abi, functionName: "approve", args: [POOL, one] });
  const s = await write("alice", "sepolia", { address: POOL, abi: poolAbi, functionName: "supply", args: [WETH, one, ACCOUNT, 0] });
  // Alice borrows 300 USDC through her account (owner-signed, relayer-submitted).
  const borrow = encodeFunctionData({
    abi: [{ type: "function", name: "borrow", stateMutability: "nonpayable", inputs: [{ name: "asset", type: "address" }, { name: "amount", type: "uint256" }, { name: "interestRateMode", type: "uint256" }, { name: "referralCode", type: "uint16" }, { name: "onBehalfOf", type: "address" }], outputs: [] }] as const,
    functionName: "borrow",
    args: [USDC, parseUnits("300", 6), 2n, 0, ACCOUNT],
  });
  const b = await submit(await governedCall("alice", POOL, SIG.borrow, "AAVE_BORROW", borrow, 700_000n));
  // ...and lets the adapter pull USDC for rescues.
  const approve = encodeFunctionData({ abi: erc20Abi, functionName: "approve", args: [ADAPTER, maxUint256] });
  const a = await submit(await governedCall("alice", USDC, SIG.approve, "ERC20_APPROVE", approve, 200_000n));
  blox.position = { collateral: "1 WETH", supplyTx: s.url, borrowTx: b.url, approveAdapterTx: a.url };
  save();
  console.log("aave position: 1 WETH collateral, debt", Number(await debtOf()) / 1e6, "USDC");
}

// 6. ALLOWED: Matcha signs a rescue repay; the relayer submits; the account's own debt goes down.
if (!blox.allowed) {
  const before = await debtOf();
  const call = encodeFunctionData({ abi: aaveRescueAdapterAbi, functionName: "rescueRepay", args: [USDC, parseUnits("25", 6)] });
  const r = await submit(await governedCall("matcha", ADAPTER, SIG.rescueRepay, "CAPYGUARD_RESCUE", call, 500_000n));
  const after = await debtOf();
  blox.allowed = { action: "Matcha → AaveRescueAdapter.rescueRepay(USDC, 25)", tx: r.url, debtBefore: Number(before) / 1e6, debtAfter: Number(after) / 1e6 };
  save();
  console.log(`ALLOWED  rescueRepay: debt ${Number(before) / 1e6} → ${Number(after) / 1e6} USDC`, r.url);
}

// 7. REJECTED, on-chain: the same guardian key tries to take value out three different ways.
if (!blox.rejected) {
  const tries: Array<[string, Address, string, string, Hex]> = [
    ["withdraw the collateral to itself", POOL, SIG.withdraw, "AAVE_WITHDRAW", encodeFunctionData({ abi: [{ type: "function", name: "withdraw", stateMutability: "nonpayable", inputs: [{ name: "asset", type: "address" }, { name: "amount", type: "uint256" }, { name: "to", type: "address" }], outputs: [{ type: "uint256" }] }] as const, functionName: "withdraw", args: [WETH, parseUnits("1", 18), addressOf("matcha")] })],
    ["transfer the account's USDC to itself", USDC, "transfer(address,uint256)", "ERC20_TRANSFER", encodeFunctionData({ abi: erc20Abi, functionName: "transfer", args: [addressOf("matcha"), parseUnits("10", 6)] })],
    ["borrow more against Alice's collateral", POOL, SIG.borrow, "AAVE_BORROW", encodeFunctionData({ abi: [{ type: "function", name: "borrow", stateMutability: "nonpayable", inputs: [{ name: "asset", type: "address" }, { name: "amount", type: "uint256" }, { name: "interestRateMode", type: "uint256" }, { name: "referralCode", type: "uint16" }, { name: "onBehalfOf", type: "address" }], outputs: [] }] as const, functionName: "borrow", args: [USDC, parseUnits("100", 6), 2n, 0, ACCOUNT] })],
  ];
  blox.rejected = [];
  for (const [what, target, signature, op, calldata] of tries) {
    try {
      const signed = await governedCall("matcha", target, signature, op, calldata);
      const r = await submitExpectingRevert(signed);
      blox.rejected.push({ attempt: `Matcha tries to ${what}`, tx: r.url, reverted: r.reverted });
      console.log(`REJECTED ${what}: reverted=${r.reverted}`, r.url);
    } catch (e) {
      // If the account refuses even to build the request, that refusal is the result.
      blox.rejected.push({ attempt: `Matcha tries to ${what}`, refusedBeforeSubmission: (e as Error).message.split("\n")[0].slice(0, 200) });
      console.log(`REJECTED ${what} (refused while building): ${(e as Error).message.split("\n")[0].slice(0, 160)}`);
    }
    save();
  }
}
console.log(JSON.stringify(blox, null, 1));
process.exit(0);
