// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Clones} from "@openzeppelin/contracts/proxy/Clones.sol";
import {ILeashVault} from "./interfaces/ILeashVault.sol";
import {LeashVault} from "./LeashVault.sol";

/// @title LeashVaultFactory
/// @notice Deploys LeashVault clones. The caller (the owner's Base Account) always becomes the vault owner.
contract LeashVaultFactory {
    address public immutable usdc;
    address public immutable implementation;
    mapping(address owner => uint256) public nonce;

    event VaultCreated(address indexed owner, address indexed vault);

    error InvalidAddress();

    constructor(address usdc_, address implementation_) {
        if (usdc_ == address(0) || implementation_ == address(0)) revert InvalidAddress();
        usdc = usdc_;
        implementation = implementation_;
    }

    function createVault(address firstAgent, ILeashVault.Config calldata cfg) external returns (address vault) {
        bytes32 salt = keccak256(abi.encode(msg.sender, nonce[msg.sender]++));
        vault = Clones.cloneDeterministic(implementation, salt);
        LeashVault(vault).initialize(msg.sender, usdc, firstAgent, cfg);
        // The only external calls are the CREATE2 deploy and initialize of our own fresh clone.
        // forge-lint: disable-next-line(reentrancy-events)
        emit VaultCreated(msg.sender, vault);
    }
}
