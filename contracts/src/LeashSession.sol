// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {Initializable} from "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import {SafeERC20} from "@openzeppelin/contracts/token/ERC20/utils/SafeERC20.sol";
import {SignatureChecker} from "@openzeppelin/contracts/utils/cryptography/SignatureChecker.sol";
import {Math} from "@openzeppelin/contracts/utils/math/Math.sol";
import {IUSDC} from "./interfaces/IUSDC.sol";
import {ILeashVault} from "./interfaces/ILeashVault.sol";

interface ILeashVaultSessionView {
    function usdc() external view returns (IUSDC);
    function frozen() external view returns (bool);
    function blocked(address seller) external view returns (bool);
    function agentKeyOf(uint256 agentId) external view returns (address);
    function tasks(uint256 taskId)
        external
        view
        returns (
            uint256 agentId,
            uint256 budget,
            uint256 spent,
            uint256 reserved,
            uint64 expiry,
            uint256 approvalThreshold,
            uint256 maxPerMinute,
            bool paused,
            bool closed,
            uint64 minuteStart,
            uint256 minuteCount
        );
    function taskSeller(uint256 taskId, address seller) external view returns (ILeashVault.TaskSeller memory);
}

/// @title LeashSession
/// @notice Isolated sub-vault clone funded with an exact USDC session cap for sub-second offchain x402 vouchers.
///         Because this contract only holds `cap` USDC, a leaked agent key can never spend more than `cap`.
contract LeashSession is Initializable {
    using SafeERC20 for IUSDC;

    uint256 private constant BPS = 10_000;
    bytes4 private constant ERC1271_MAGIC = 0x1626ba7e;
    bytes4 private constant ERC1271_INVALID = 0xffffffff;

    bytes32 public constant SESSION_VOUCHER_TYPEHASH = keccak256(
        "SessionVoucher(address session,address seller,uint256 amount,uint256 validBefore,bytes32 nonce)"
    );

    address public vault;
    uint256 public taskId;
    uint64 public validUntil;
    bool public closed;

    error OnlyVault();
    error InvalidAddress();

    constructor() {
        _disableInitializers();
    }

    function initialize(address vault_, uint256 taskId_, uint64 validUntil_) external initializer {
        if (vault_ == address(0)) revert InvalidAddress();
        vault = vault_;
        taskId = taskId_;
        validUntil = validUntil_;
    }

    /// @notice ERC-1271 validator for offchain agent-signed x402 micro-vouchers.
    ///         Signature layout: abi.encode(address seller, uint256 amount, uint256 validBefore, bytes32 nonce, bytes agentSig)
    function isValidSignature(bytes32 hash, bytes calldata signature) external view returns (bytes4) {
        if (closed || block.timestamp >= validUntil || signature.length < 160) return ERC1271_INVALID;

        (address seller, uint256 amount, uint256 validBefore, bytes32 nonce, bytes memory agentSig) =
            abi.decode(signature, (address, uint256, uint256, bytes32, bytes));
        if (block.timestamp >= validBefore) return ERC1271_INVALID;

        (address agentKey, IUSDC usdc) = _policyAndAgent(seller, amount);
        if (agentKey == address(0)) return ERC1271_INVALID;
        if (hash != _transferDigest(usdc, seller, amount, validBefore, nonce)) return ERC1271_INVALID;
        if (!SignatureChecker.isValidSignatureNow(agentKey, _voucherDigest(seller, amount, validBefore, nonce), agentSig)) {
            return ERC1271_INVALID;
        }
        return ERC1271_MAGIC;
    }

    function _policyAndAgent(address seller, uint256 amount) private view returns (address agentKey, IUSDC usdc) {
        ILeashVaultSessionView v = ILeashVaultSessionView(vault);
        if (v.frozen() || v.blocked(seller)) return (address(0), usdc);

        (uint256 agentId,,,, uint64 expiry, uint256 approvalThreshold,, bool paused, bool taskClosed,,) = v.tasks(taskId);
        if (paused || taskClosed || block.timestamp >= expiry || amount > approvalThreshold) {
            return (address(0), usdc);
        }

        ILeashVault.TaskSeller memory ts = v.taskSeller(taskId, seller);
        if (!ts.allowed || amount > Math.mulDiv(ts.maxPrice, BPS + ts.tolBps, BPS)) return (address(0), usdc);

        return (v.agentKeyOf(agentId), v.usdc());
    }

    /// @notice Sweeps all remaining USDC back to the parent LeashVault and marks the session closed.
    function sweep() external returns (uint256 returned) {
        if (msg.sender != vault) revert OnlyVault();
        closed = true;
        IUSDC usdc = ILeashVaultSessionView(vault).usdc();
        returned = usdc.balanceOf(address(this));
        if (returned > 0) usdc.safeTransfer(vault, returned);
    }

    function _transferDigest(IUSDC usdc, address seller, uint256 amount, uint256 validBefore, bytes32 nonce)
        private
        view
        returns (bytes32)
    {
        bytes32 structHash = keccak256(
            abi.encode(
                usdc.TRANSFER_WITH_AUTHORIZATION_TYPEHASH(),
                address(this),
                seller,
                amount,
                0,
                validBefore,
                nonce
            )
        );
        return keccak256(abi.encodePacked("\x19\x01", usdc.DOMAIN_SEPARATOR(), structHash));
    }

    function _voucherDigest(address seller, uint256 amount, uint256 validBefore, bytes32 nonce)
        private
        view
        returns (bytes32)
    {
        bytes32 domainSeparator = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("LeashSession"),
                keccak256("1"),
                block.chainid,
                address(this)
            )
        );
        bytes32 structHash =
            keccak256(abi.encode(SESSION_VOUCHER_TYPEHASH, address(this), seller, amount, validBefore, nonce));
        return keccak256(abi.encodePacked("\x19\x01", domainSeparator, structHash));
    }
}
