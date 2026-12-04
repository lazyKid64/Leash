// SPDX-License-Identifier: MIT
pragma solidity 0.8.24;

import {Script, console} from "forge-std/Script.sol";
import {LeashVault} from "../src/LeashVault.sol";
import {LeashVaultFactory} from "../src/LeashVaultFactory.sol";

/// Deploys the LeashVault implementation, then the factory that clones it.
/// forge script script/Deploy.s.sol --rpc-url base_sepolia --broadcast
contract Deploy is Script {
    function run() external {
        address usdc = vm.envAddress("USDC_ADDRESS");
        uint256 key = vm.envUint("DEPLOYER_PRIVATE_KEY");

        vm.startBroadcast(key);
        LeashVault implementation = new LeashVault();
        LeashVaultFactory factory = new LeashVaultFactory(usdc, address(implementation));
        vm.stopBroadcast();

        console.log("implementation", address(implementation));
        console.log("factory", address(factory));
        console.log("block", block.number);
    }
}
