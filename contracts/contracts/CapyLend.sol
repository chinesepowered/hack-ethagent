// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface ICapyOracle {
    function latest() external view returns (int256 price, uint64 updatedAt, bytes32 source, uint64 round);
}

/// @title CapyLend
/// @notice A deliberately small, Aave-style isolated lending market on Hedera:
///         deposit tHBAR as collateral, borrow cUSD against it, get liquidated below HF 1.0.
/// @dev Health factor (HF) uses 1e18 fixed point:
///      HF = collateralValueUSD * liquidationThreshold / debtUSD.
///      Anyone may add collateral or repay debt *for* a user (`depositFor` / `repayFor`):
///      that is the hook the CapyGuard vault uses to rescue positions without ever holding them.
contract CapyLend {
    using SafeERC20 for IERC20;

    error ZeroAmount();
    error ExceedsBorrowLimit();
    error InsufficientCollateral();
    error NotLiquidatable(uint256 healthFactor);
    error NoDebt();
    error StalePrice();

    uint256 public constant LTV_BPS = 7_000; // borrow up to 70% of collateral value
    uint256 public constant LIQ_THRESHOLD_BPS = 8_000; // liquidatable once debt > 80% of value
    uint256 public constant LIQ_BONUS_BPS = 800; // liquidators earn an 8% bonus
    uint256 public constant CLOSE_FACTOR_BPS = 5_000; // at most 50% of debt per liquidation
    uint256 public constant MAX_PRICE_AGE = 1 days; // state changes refuse stale prices

    IERC20 public immutable collateral; // tHBAR, 18 decimals
    IERC20 public immutable debtAsset; // cUSD, 18 decimals
    ICapyOracle public immutable oracle; // HBAR/USD, 8 decimals

    mapping(address => uint256) public collateralOf;
    mapping(address => uint256) public debtOf;

    event Deposited(address indexed payer, address indexed user, uint256 amount);
    event Withdrawn(address indexed user, uint256 amount);
    event Borrowed(address indexed user, uint256 amount);
    event Repaid(address indexed payer, address indexed user, uint256 amount);
    event Liquidated(
        address indexed liquidator,
        address indexed user,
        uint256 repaid,
        uint256 collateralSeized,
        uint256 healthFactorBefore
    );

    constructor(IERC20 collateral_, IERC20 debtAsset_, ICapyOracle oracle_) {
        collateral = collateral_;
        debtAsset = debtAsset_;
        oracle = oracle_;
    }

    // ---------------------------------------------------------------- views

    /// @notice Latest oracle price (8 decimals). Views never revert on staleness so dashboards
    ///         keep working; state-changing paths use `_freshPrice()`.
    function price() public view returns (uint256) {
        (int256 p,,,) = oracle.latest();
        return p > 0 ? uint256(p) : 0;
    }

    function collateralValue(address user) public view returns (uint256) {
        return (collateralOf[user] * price()) / 1e8;
    }

    function healthFactor(address user) public view returns (uint256) {
        uint256 debt = debtOf[user];
        if (debt == 0) return type(uint256).max;
        return (collateralValue(user) * LIQ_THRESHOLD_BPS * 1e18) / (10_000 * debt);
    }

    function borrowLimit(address user) public view returns (uint256) {
        return (collateralValue(user) * LTV_BPS) / 10_000;
    }

    /// @notice Everything a dashboard or agent needs in one call.
    function position(address user)
        external
        view
        returns (uint256 coll, uint256 debt, uint256 collUsd, uint256 hf, uint256 px)
    {
        return (collateralOf[user], debtOf[user], collateralValue(user), healthFactor(user), price());
    }

    // ---------------------------------------------------------------- collateral

    function deposit(uint256 amount) external {
        depositFor(msg.sender, amount);
    }

    /// @notice Add collateral to `user`'s position, paid by the caller.
    function depositFor(address user, uint256 amount) public {
        if (amount == 0) revert ZeroAmount();
        collateral.safeTransferFrom(msg.sender, address(this), amount);
        collateralOf[user] += amount;
        emit Deposited(msg.sender, user, amount);
    }

    function withdraw(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        if (amount > collateralOf[msg.sender]) revert InsufficientCollateral();
        collateralOf[msg.sender] -= amount;
        if (debtOf[msg.sender] > 0) {
            _freshPrice();
            if (debtOf[msg.sender] > borrowLimit(msg.sender)) revert ExceedsBorrowLimit();
        }
        collateral.safeTransfer(msg.sender, amount);
        emit Withdrawn(msg.sender, amount);
    }

    // ---------------------------------------------------------------- debt

    function borrow(uint256 amount) external {
        if (amount == 0) revert ZeroAmount();
        _freshPrice();
        debtOf[msg.sender] += amount;
        if (debtOf[msg.sender] > borrowLimit(msg.sender)) revert ExceedsBorrowLimit();
        debtAsset.safeTransfer(msg.sender, amount);
        emit Borrowed(msg.sender, amount);
    }

    function repay(uint256 amount) external returns (uint256) {
        return repayFor(msg.sender, amount);
    }

    /// @notice Repay `user`'s debt, paid by the caller. Repays at most the outstanding debt.
    function repayFor(address user, uint256 amount) public returns (uint256 paid) {
        if (amount == 0) revert ZeroAmount();
        uint256 debt = debtOf[user];
        if (debt == 0) revert NoDebt();
        paid = amount > debt ? debt : amount;
        debtAsset.safeTransferFrom(msg.sender, address(this), paid);
        debtOf[user] = debt - paid;
        emit Repaid(msg.sender, user, paid);
    }

    // ---------------------------------------------------------------- liquidation

    /// @notice Repay up to 50% of an unhealthy position's debt and seize collateral + 8% bonus.
    function liquidate(address user, uint256 repayAmount) external returns (uint256 seized) {
        uint256 px = _freshPrice();
        uint256 hf = healthFactor(user);
        if (hf >= 1e18) revert NotLiquidatable(hf);
        uint256 maxRepay = (debtOf[user] * CLOSE_FACTOR_BPS) / 10_000;
        if (repayAmount > maxRepay) repayAmount = maxRepay;
        if (repayAmount == 0) revert ZeroAmount();

        seized = (repayAmount * (10_000 + LIQ_BONUS_BPS) * 1e8) / (10_000 * px);
        if (seized > collateralOf[user]) seized = collateralOf[user];

        debtAsset.safeTransferFrom(msg.sender, address(this), repayAmount);
        debtOf[user] -= repayAmount;
        collateralOf[user] -= seized;
        collateral.safeTransfer(msg.sender, seized);
        emit Liquidated(msg.sender, user, repayAmount, seized, hf);
    }

    function _freshPrice() internal view returns (uint256 px) {
        (int256 p, uint64 at,,) = oracle.latest();
        if (p <= 0 || block.timestamp > uint256(at) + MAX_PRICE_AGE) revert StalePrice();
        px = uint256(p);
    }
}
