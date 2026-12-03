// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {ReentrancyGuard} from "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

interface ICapyLend {
    function collateral() external view returns (IERC20);
    function debtAsset() external view returns (IERC20);
    function price() external view returns (uint256);
    function healthFactor(address user) external view returns (uint256);
    function repayFor(address user, uint256 amount) external returns (uint256 paid);
    function depositFor(address user, uint256 amount) external;
}

/// @title CapyGuardVault: "an agent that can only help you"
/// @notice A user parks a rescue budget here and names a guardian (the CapyGuard crew).
///         The guardian can move that budget in exactly two directions, both *into the user's
///         own lending position*: repay the user's debt, or add to the user's collateral.
///         There is no code path that sends funds to the guardian or to any third party.
///         Only the user can withdraw their budget, and only to themselves.
///
///         Guardrails enforced on-chain, per user:
///           - the guardian may act only while the position is actually at risk (HF < trigger)
///           - every rescue must strictly improve the health factor
///           - per-rescue and rolling 24h USD caps; anything larger becomes a *proposal*
///             that waits for the user's explicit approval (human in the loop)
///           - every action carries `hcsSeq`, the Hedera Consensus Service sequence number
///             of the crew message that justified it, so the reasoning is auditable.
contract CapyGuardVault is ReentrancyGuard {
    using SafeERC20 for IERC20;

    enum Kind {
        Repay, // spend cUSD budget to repay the user's debt
        TopUp // spend tHBAR budget to add to the user's collateral
    }

    struct Policy {
        address guardian;
        bool active;
        uint64 triggerHf; // guardian may act only below this HF (1e18 = 1.0)
        uint64 targetHf; // HF the crew should restore (read by the agents)
        uint128 maxPerRescueUsd; // 1e18 = $1
        uint128 dailyCapUsd; // rolling 24h
    }

    struct Window {
        uint64 start;
        uint192 spentUsd;
    }

    struct Proposal {
        address user;
        Kind kind;
        bool settled;
        uint64 hcsSeq;
        uint256 amount;
        uint256 usdValue;
    }

    error BadPolicy();
    error NotGuardian();
    error NotYourProposal();
    error AlreadySettled();
    error NotAtRisk(uint256 healthFactor, uint256 trigger);
    error CapExceeded(uint256 usdValue, uint256 cap);
    error DailyCapExceeded(uint256 spentUsd, uint256 cap);
    error InsufficientBudget(uint256 requested, uint256 available);
    error DidNotHelp(uint256 hfBefore, uint256 hfAfter);

    event Protected(
        address indexed user,
        address indexed guardian,
        uint64 triggerHf,
        uint64 targetHf,
        uint128 maxPerRescueUsd,
        uint128 dailyCapUsd
    );
    event Unprotected(address indexed user);
    event Funded(address indexed user, uint256 debtAmount, uint256 collateralAmount);
    event BudgetWithdrawn(address indexed user, uint256 debtAmount, uint256 collateralAmount);
    event Rescued(
        address indexed user,
        address indexed guardian,
        Kind kind,
        uint256 amount,
        uint256 usdValue,
        uint256 hfBefore,
        uint256 hfAfter,
        uint64 hcsSeq
    );
    event RescueProposed(
        uint256 indexed id, address indexed user, Kind kind, uint256 amount, uint256 usdValue, uint64 hcsSeq
    );
    event RescueApproved(uint256 indexed id, address indexed user, uint256 hfBefore, uint256 hfAfter);
    event RescueCancelled(uint256 indexed id, address indexed by);

    ICapyLend public immutable lend;
    IERC20 public immutable collateral;
    IERC20 public immutable debtAsset;

    mapping(address => Policy) public policyOf;
    mapping(address => uint256) public debtBudget;
    mapping(address => uint256) public collateralBudget;
    mapping(address => Window) public windowOf;
    Proposal[] public proposals;

    constructor(ICapyLend lend_) {
        lend = lend_;
        collateral = lend_.collateral();
        debtAsset = lend_.debtAsset();
    }

    // ------------------------------------------------------------ user side

    /// @notice Name a guardian and the rules it must live by.
    function protect(
        address guardian,
        uint64 triggerHf,
        uint64 targetHf,
        uint128 maxPerRescueUsd,
        uint128 dailyCapUsd
    ) external {
        if (
            guardian == address(0) || guardian == msg.sender || triggerHf <= 1e18 || targetHf <= triggerHf
                || maxPerRescueUsd == 0 || maxPerRescueUsd > dailyCapUsd
        ) revert BadPolicy();
        policyOf[msg.sender] = Policy(guardian, true, triggerHf, targetHf, maxPerRescueUsd, dailyCapUsd);
        emit Protected(msg.sender, guardian, triggerHf, targetHf, maxPerRescueUsd, dailyCapUsd);
    }

    function unprotect() external {
        policyOf[msg.sender].active = false;
        emit Unprotected(msg.sender);
    }

    /// @notice Park a rescue budget. It stays yours: only you can withdraw it.
    function fund(uint256 debtAmount, uint256 collateralAmount) external {
        if (debtAmount > 0) {
            debtAsset.safeTransferFrom(msg.sender, address(this), debtAmount);
            debtBudget[msg.sender] += debtAmount;
        }
        if (collateralAmount > 0) {
            collateral.safeTransferFrom(msg.sender, address(this), collateralAmount);
            collateralBudget[msg.sender] += collateralAmount;
        }
        emit Funded(msg.sender, debtAmount, collateralAmount);
    }

    /// @notice Withdraw your own budget, to yourself. The guardian has no equivalent.
    function withdrawBudget(uint256 debtAmount, uint256 collateralAmount) external nonReentrant {
        if (debtAmount > debtBudget[msg.sender]) revert InsufficientBudget(debtAmount, debtBudget[msg.sender]);
        if (collateralAmount > collateralBudget[msg.sender]) {
            revert InsufficientBudget(collateralAmount, collateralBudget[msg.sender]);
        }
        debtBudget[msg.sender] -= debtAmount;
        collateralBudget[msg.sender] -= collateralAmount;
        if (debtAmount > 0) debtAsset.safeTransfer(msg.sender, debtAmount);
        if (collateralAmount > 0) collateral.safeTransfer(msg.sender, collateralAmount);
        emit BudgetWithdrawn(msg.sender, debtAmount, collateralAmount);
    }

    /// @notice Approve a rescue the guardian escalated because it exceeded the caps.
    function approveRescue(uint256 id) external nonReentrant returns (uint256 hfAfter) {
        Proposal storage p = proposals[id];
        if (p.user != msg.sender) revert NotYourProposal();
        if (p.settled) revert AlreadySettled();
        p.settled = true;
        uint256 hfBefore = lend.healthFactor(p.user);
        hfAfter = _execute(p.user, p.kind, p.amount);
        emit RescueApproved(id, p.user, hfBefore, hfAfter);
    }

    function cancelRescue(uint256 id) external {
        Proposal storage p = proposals[id];
        if (msg.sender != p.user && msg.sender != policyOf[p.user].guardian) revert NotYourProposal();
        if (p.settled) revert AlreadySettled();
        p.settled = true;
        emit RescueCancelled(id, msg.sender);
    }

    // ------------------------------------------------------------ guardian side

    /// @notice Rescue a position at risk, within the user's caps. Funds can only flow into the
    ///         user's own position, and the health factor must go up.
    function rescue(address user, Kind kind, uint256 amount, uint64 hcsSeq)
        external
        nonReentrant
        returns (uint256 hfAfter)
    {
        Policy memory pol = _guardianCheck(user);
        uint256 hfBefore = lend.healthFactor(user);
        uint256 usd = usdValue(kind, amount);
        if (usd > pol.maxPerRescueUsd) revert CapExceeded(usd, pol.maxPerRescueUsd);
        _consumeDailyCap(user, usd, pol.dailyCapUsd);

        hfAfter = _execute(user, kind, amount);
        if (hfAfter <= hfBefore) revert DidNotHelp(hfBefore, hfAfter);
        emit Rescued(user, msg.sender, kind, amount, usd, hfBefore, hfAfter, hcsSeq);
    }

    /// @notice Escalate a rescue that is larger than the caps. Nothing moves until the user approves.
    function proposeRescue(address user, Kind kind, uint256 amount, uint64 hcsSeq) external returns (uint256 id) {
        _guardianCheck(user);
        uint256 usd = usdValue(kind, amount);
        id = proposals.length;
        proposals.push(Proposal(user, kind, false, hcsSeq, amount, usd));
        emit RescueProposed(id, user, kind, amount, usd, hcsSeq);
    }

    // ------------------------------------------------------------ views

    function usdValue(Kind kind, uint256 amount) public view returns (uint256) {
        return kind == Kind.Repay ? amount : (amount * lend.price()) / 1e8;
    }

    function proposalCount() external view returns (uint256) {
        return proposals.length;
    }

    function budgets(address user) external view returns (uint256 debt, uint256 coll) {
        return (debtBudget[user], collateralBudget[user]);
    }

    /// @notice USD the guardian may still spend for `user` in the current 24h window.
    function remainingDailyUsd(address user) external view returns (uint256) {
        Policy memory pol = policyOf[user];
        Window memory w = windowOf[user];
        uint256 spent = block.timestamp >= uint256(w.start) + 1 days ? 0 : w.spentUsd;
        return spent >= pol.dailyCapUsd ? 0 : pol.dailyCapUsd - spent;
    }

    // ------------------------------------------------------------ internals

    function _guardianCheck(address user) internal view returns (Policy memory pol) {
        pol = policyOf[user];
        if (!pol.active || msg.sender != pol.guardian) revert NotGuardian();
        uint256 hf = lend.healthFactor(user);
        if (hf >= pol.triggerHf) revert NotAtRisk(hf, pol.triggerHf);
    }

    function _consumeDailyCap(address user, uint256 usd, uint256 cap) internal {
        Window memory w = windowOf[user];
        if (block.timestamp >= uint256(w.start) + 1 days) {
            w = Window(uint64(block.timestamp), 0);
        }
        uint256 spent = uint256(w.spentUsd) + usd;
        if (spent > cap) revert DailyCapExceeded(spent, cap);
        w.spentUsd = uint192(spent);
        windowOf[user] = w;
    }

    /// @dev The only place budget leaves the vault, and both branches credit `user`'s own position.
    function _execute(address user, Kind kind, uint256 amount) internal returns (uint256) {
        if (kind == Kind.Repay) {
            uint256 available = debtBudget[user];
            if (amount > available) revert InsufficientBudget(amount, available);
            debtAsset.forceApprove(address(lend), amount);
            uint256 paid = lend.repayFor(user, amount);
            debtAsset.forceApprove(address(lend), 0);
            debtBudget[user] = available - paid;
        } else {
            uint256 available = collateralBudget[user];
            if (amount > available) revert InsufficientBudget(amount, available);
            collateralBudget[user] = available - amount;
            collateral.forceApprove(address(lend), amount);
            lend.depositFor(user, amount);
        }
        return lend.healthFactor(user);
    }
}
