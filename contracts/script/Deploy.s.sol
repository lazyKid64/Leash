// SPDX-License-Identifier: MIT
pragma solidity 0.8.28;

import {Script, console} from "forge-std/Script.sol";
import {LeashSession} from "../src/LeashSession.sol";
import {LeashVault} from "../src/LeashVault.sol";
import {LeashVaultFactory} from "../src/LeashVaultFactory.sol";

/// Deploys the LeashVault implementation (with the commerce-payments escrow and ERC-3009 collector it trusts,
/// see docs/AUTH_CAPTURE.md), then the factory that clones it.
/// forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
contract Deploy is Script {
    function run() external {
        address usdc = vm.envAddress("USDC_ADDRESS");
        address escrow = vm.envAddress("AUTH_CAPTURE_ESCROW");
        address collector = vm.envAddress("ERC3009_COLLECTOR");
        uint256 key = vm.envUint("DEPLOYER_PRIVATE_KEY");

        vm.startBroadcast(key);
        LeashSession sessionImpl = new LeashSession();
        LeashVault implementation = new LeashVault(escrow, collector, address(sessionImpl));
        LeashVaultFactory factory = new LeashVaultFactory(usdc, address(implementation));
        vm.stopBroadcast();

        console.log("sessionImpl", address(sessionImpl));

        console.log("implementation", address(implementation));
        console.log("factory", address(factory));
        console.log("block", block.number);
    }
}
