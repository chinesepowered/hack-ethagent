import hardhatToolboxViemPlugin from "@nomicfoundation/hardhat-toolbox-viem";
import { defineConfig } from "hardhat/config";

// Hedera's EVM and Sepolia both run Shanghai+ semantics; we pin `shanghai` so the same
// bytecode is portable to every chain CapyGuard touches.
export default defineConfig({
  plugins: [hardhatToolboxViemPlugin],
  solidity: {
    profiles: {
      default: {
        version: "0.8.28",
        settings: { optimizer: { enabled: true, runs: 200 }, evmVersion: "shanghai" },
      },
    },
  },
});
