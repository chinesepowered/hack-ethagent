// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "@openzeppelin/contracts/token/ERC20/IERC20.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";

interface IAavePool {
    function supply(address asset, uint256 amount, address onBehalfOf, uint16 referralCode) external;
    function repay(address asset, uint256 amount, uint256 interestRateMode, address onBehalfOf)
        external
        returns (uint256);
}

/// @title AaveRescueAdapter (Sepolia)
/// @notice Closes the one gap a selector allowlist cannot: Aave's `onBehalfOf` argument.
///         A Bloxchain governed account allowlists *this* adapter instead of the Aave Pool, so the
///         CapyGuard agent can only ever repay or supply for the account that called it.
///         `onBehalfOf` is hard-wired to `msg.sender`; there is no parameter to point it elsewhere.
contract AaveRescueAdapter {
    using SafeERC20 for IERC20;

    uint256 private constant VARIABLE_RATE = 2;

    IAavePool public immutable pool;

    event RescueRepay(address indexed account, address indexed asset, uint256 amount, uint256 repaid);
    event RescueSupply(address indexed account, address indexed asset, uint256 amount);

    constructor(IAavePool pool_) {
        pool = pool_;
    }

    /// @notice Repay the caller's own variable-rate Aave debt from the caller's own balance.
    function rescueRepay(address asset, uint256 amount) external returns (uint256 repaid) {
        IERC20(asset).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(asset).forceApprove(address(pool), amount);
        repaid = pool.repay(asset, amount, VARIABLE_RATE, msg.sender);
        if (repaid < amount) IERC20(asset).safeTransfer(msg.sender, amount - repaid);
        IERC20(asset).forceApprove(address(pool), 0);
        emit RescueRepay(msg.sender, asset, amount, repaid);
    }

    /// @notice Supply more collateral to the caller's own Aave position.
    function rescueSupply(address asset, uint256 amount) external {
        IERC20(asset).safeTransferFrom(msg.sender, address(this), amount);
        IERC20(asset).forceApprove(address(pool), amount);
        pool.supply(asset, amount, msg.sender, 0);
        emit RescueSupply(msg.sender, asset, amount);
    }
}
