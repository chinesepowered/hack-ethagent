// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/// @title CapyOracle
/// @notice HBAR/USD price feed for the CapyGuard market (8 decimals).
/// @dev Mochi, the sentinel agent, is the reporter: it pushes the live HBAR/USD price it reads
///      off-chain. Every update is tagged with its `source`, so a "stress-test" price is always
///      distinguishable from a live one, on-chain and in the HCS crew log.
contract CapyOracle is Ownable {
    error NotReporter();
    error BadPrice();

    uint8 public constant DECIMALS = 8;

    int256 public price;
    uint64 public updatedAt;
    uint64 public round;
    bytes32 public source;

    mapping(address => bool) public isReporter;

    event ReporterSet(address indexed reporter, bool allowed);
    event PriceUpdated(
        uint64 indexed round, int256 price, uint64 updatedAt, bytes32 source, address indexed reporter
    );

    constructor(address owner_) Ownable(owner_) {}

    function setReporter(address reporter, bool allowed) external onlyOwner {
        isReporter[reporter] = allowed;
        emit ReporterSet(reporter, allowed);
    }

    /// @param newPrice USD price with 8 decimals.
    /// @param newSource e.g. bytes32("coingecko") or bytes32("stress-test").
    function push(int256 newPrice, bytes32 newSource) external {
        if (!isReporter[msg.sender]) revert NotReporter();
        if (newPrice <= 0) revert BadPrice();
        price = newPrice;
        updatedAt = uint64(block.timestamp);
        source = newSource;
        unchecked {
            round++;
        }
        emit PriceUpdated(round, newPrice, updatedAt, newSource, msg.sender);
    }

    function latest() external view returns (int256, uint64, bytes32, uint64) {
        return (price, updatedAt, source, round);
    }
}
