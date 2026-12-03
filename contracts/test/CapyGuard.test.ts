import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { network } from "hardhat";
import { getAddress, stringToHex } from "viem";

const E18 = 10n ** 18n;
const usd = (n: number | bigint) => BigInt(n) * E18;
const px = (dollars: number) => BigInt(Math.round(dollars * 1e8)); // 8-decimal oracle price
const COINGECKO = stringToHex("coingecko", { size: 32 });
const STRESS = stringToHex("stress-test", { size: 32 });
const Repay = 0;
const TopUp = 1;

describe("CapyGuard", async function () {
  const { viem, networkHelpers } = await network.create();
  const [deployer, alice, bob, guardian, caiman, mallory] = await viem.getWalletClients();
  const as = (w: typeof alice) => ({ account: w.account });

  async function deploy() {
    const tHBAR = await viem.deployContract("MockToken", ["Test HBAR", "tHBAR", deployer.account.address]);
    const cUSD = await viem.deployContract("MockToken", ["Capy USD", "cUSD", deployer.account.address]);
    const oracle = await viem.deployContract("CapyOracle", [deployer.account.address]);
    await oracle.write.setReporter([deployer.account.address, true]);
    await oracle.write.push([px(0.25), COINGECKO]);

    const lend = await viem.deployContract("CapyLend", [tHBAR.address, cUSD.address, oracle.address]);
    const vault = await viem.deployContract("CapyGuardVault", [lend.address]);

    await cUSD.write.mint([lend.address, usd(1_000_000)]); // market liquidity
    for (const u of [alice, bob]) await tHBAR.write.mint([u.account.address, usd(10_000)]);
    await cUSD.write.mint([alice.account.address, usd(500)]);
    await cUSD.write.mint([caiman.account.address, usd(10_000)]);

    // Alice and Bob open identical positions: 4,000 tHBAR @ $0.25 = $1,000, borrow $600 -> HF 1.333
    for (const u of [alice, bob]) {
      await tHBAR.write.approve([lend.address, usd(4_000)], as(u));
      await lend.write.deposit([usd(4_000)], as(u));
      await lend.write.borrow([usd(600)], as(u));
    }
    // Alice hires the crew: act below HF 1.20, restore to 1.35, $60 per rescue, $150 per day.
    await vault.write.protect(
      [guardian.account.address, (120n * E18) / 100n, (135n * E18) / 100n, usd(60), usd(150)],
      as(alice),
    );
    await cUSD.write.approve([vault.address, usd(300)], as(alice));
    await vault.write.fund([usd(300), 0n], as(alice));
    return { tHBAR, cUSD, oracle, lend, vault };
  }

  const hf = async (lend: Awaited<ReturnType<typeof deploy>>["lend"], who: typeof alice) =>
    lend.read.healthFactor([who.account.address]);

  describe("CapyLend", function () {
    it("computes the health factor from the oracle price", async function () {
      const { lend } = await deploy();
      // $1,000 * 0.8 / $600 = 1.3333
      assert.equal(await hf(lend, alice), (1000n * 8n * E18) / (10n * 600n));
    });

    it("refuses to lend beyond 70% LTV", async function () {
      const { lend } = await deploy();
      await viem.assertions.revertWithCustomError(
        lend.write.borrow([usd(101)], as(alice)),
        lend,
        "ExceedsBorrowLimit",
      );
    });

    it("lets anyone liquidate below HF 1.0 for an 8% bonus, never above", async function () {
      const { lend, oracle, cUSD, tHBAR } = await deploy();
      await viem.assertions.revertWithCustomError(
        lend.write.liquidate([bob.account.address, usd(100)], as(caiman)),
        lend,
        "NotLiquidatable",
      );
      await oracle.write.push([px(0.18), STRESS]); // $720 * 0.8 / $600 = 0.96
      await cUSD.write.approve([lend.address, usd(300)], as(caiman));
      await lend.write.liquidate([bob.account.address, usd(1_000)], as(caiman)); // capped at 50%
      assert.equal(await lend.read.debtOf([bob.account.address]), usd(300));
      // seized = 300 * 1.08 / 0.18 = 1,800 tHBAR
      assert.equal(await tHBAR.read.balanceOf([caiman.account.address]), usd(1_800));
    });

    it("refuses state changes on a stale price but keeps views alive", async function () {
      const { lend } = await deploy();
      await networkHelpers.time.increase(2 * 24 * 3600);
      await viem.assertions.revertWithCustomError(lend.write.borrow([usd(1)], as(alice)), lend, "StalePrice");
      assert.ok((await hf(lend, alice)) > E18);
    });
  });

  describe("CapyGuardVault: the guardian can only help", function () {
    it("rescues an at-risk position within caps and strictly raises its HF", async function () {
      const { lend, vault, oracle } = await deploy();
      await oracle.write.push([px(0.22), STRESS]); // HF 1.1733 < trigger 1.20
      const before = await hf(lend, alice);
      await viem.assertions.emit(vault.write.rescue([alice.account.address, Repay, usd(50), 7n], as(guardian)), vault, "Rescued");
      const after = await hf(lend, alice);
      assert.ok(after > before, "HF must go up");
      assert.equal(await lend.read.debtOf([alice.account.address]), usd(550));
      assert.equal(await vault.read.debtBudget([alice.account.address]), usd(250));
    });

    it("does nothing while the position is healthy", async function () {
      const { vault } = await deploy();
      await viem.assertions.revertWithCustomError(
        vault.write.rescue([alice.account.address, Repay, usd(10), 1n], as(guardian)),
        vault,
        "NotAtRisk",
      );
    });

    it("only the named guardian can act, and only for users who hired it", async function () {
      const { vault, oracle } = await deploy();
      await oracle.write.push([px(0.2), STRESS]);
      await viem.assertions.revertWithCustomError(
        vault.write.rescue([alice.account.address, Repay, usd(10), 1n], as(mallory)),
        vault,
        "NotGuardian",
      );
      await viem.assertions.revertWithCustomError(
        vault.write.rescue([bob.account.address, Repay, usd(10), 1n], as(guardian)),
        vault,
        "NotGuardian",
      );
    });

    it("enforces the per-rescue cap and the rolling 24h cap", async function () {
      const { vault, oracle } = await deploy();
      await oracle.write.push([px(0.19), STRESS]);
      await viem.assertions.revertWithCustomError(
        vault.write.rescue([alice.account.address, Repay, usd(61), 1n], as(guardian)),
        vault,
        "CapExceeded",
      );
      await vault.write.rescue([alice.account.address, Repay, usd(60), 2n], as(guardian));
      await oracle.write.push([px(0.17), STRESS]);
      await vault.write.rescue([alice.account.address, Repay, usd(60), 3n], as(guardian));
      await oracle.write.push([px(0.15), STRESS]);
      await viem.assertions.revertWithCustomError(
        vault.write.rescue([alice.account.address, Repay, usd(60), 4n], as(guardian)),
        vault,
        "DailyCapExceeded",
      );
      await networkHelpers.time.increase(24 * 3600 + 1);
      await oracle.write.push([px(0.15), STRESS]);
      await vault.write.rescue([alice.account.address, Repay, usd(60), 5n], as(guardian));
    });

    it("escalates big rescues to the user, who alone can approve them", async function () {
      const { lend, vault, oracle } = await deploy();
      await oracle.write.push([px(0.18), STRESS]); // HF 0.96 territory: needs > $60
      await vault.write.proposeRescue([alice.account.address, Repay, usd(200), 9n], as(guardian));
      assert.equal(await vault.read.proposalCount(), 1n);
      await viem.assertions.revertWithCustomError(vault.write.approveRescue([0n], as(guardian)), vault, "NotYourProposal");
      await viem.assertions.revertWithCustomError(vault.write.approveRescue([0n], as(mallory)), vault, "NotYourProposal");
      await vault.write.approveRescue([0n], as(alice));
      assert.equal(await lend.read.debtOf([alice.account.address]), usd(400));
      await viem.assertions.revertWithCustomError(vault.write.approveRescue([0n], as(alice)), vault, "AlreadySettled");
    });

    it("tops up collateral from the collateral budget", async function () {
      const { lend, vault, oracle, tHBAR } = await deploy();
      await tHBAR.write.approve([vault.address, usd(400)], as(alice));
      await vault.write.fund([0n, usd(400)], as(alice));
      await oracle.write.push([px(0.22), STRESS]);
      await vault.write.rescue([alice.account.address, TopUp, usd(200), 11n], as(guardian)); // $44 of tHBAR
      assert.equal(await lend.read.collateralOf([alice.account.address]), usd(4_200));
    });

    it("never lets the guardian take funds: only the user withdraws, only to themselves", async function () {
      const { vault, cUSD } = await deploy();
      await viem.assertions.revertWithCustomError(
        vault.write.withdrawBudget([usd(1), 0n], as(guardian)),
        vault,
        "InsufficientBudget",
      );
      const before = await cUSD.read.balanceOf([alice.account.address]);
      await vault.write.withdrawBudget([usd(100), 0n], as(alice));
      assert.equal(await cUSD.read.balanceOf([alice.account.address]), before + usd(100));
      assert.equal(getAddress((await vault.read.policyOf([alice.account.address]))[0]), getAddress(guardian.account.address));
    });

    it("rejects nonsensical policies", async function () {
      const { vault } = await deploy();
      await viem.assertions.revertWithCustomError(
        vault.write.protect([bob.account.address, E18, (13n * E18) / 10n, usd(10), usd(100)], as(bob)),
        vault,
        "BadPolicy",
      );
      await viem.assertions.revertWithCustomError(
        vault.write.protect([guardian.account.address, (12n * E18) / 10n, (13n * E18) / 10n, usd(100), usd(10)], as(bob)),
        vault,
        "BadPolicy",
      );
    });
  });

  describe("CapyOracle", function () {
    it("accepts prices only from reporters and tags the source", async function () {
      const { oracle } = await deploy();
      await viem.assertions.revertWithCustomError(oracle.write.push([px(1), COINGECKO], as(mallory)), oracle, "NotReporter");
      await oracle.write.push([px(0.3), STRESS]);
      const [price, , source] = await oracle.read.latest();
      assert.equal(price, px(0.3));
      assert.equal(source, STRESS);
    });
  });
});
