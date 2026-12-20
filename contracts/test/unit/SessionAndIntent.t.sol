// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {BaseTest} from "../BaseTest.sol";
import {ILeashVault} from "../../src/interfaces/ILeashVault.sol";
import {LeashSession} from "../../src/LeashSession.sol";

contract SessionAndIntentTest is BaseTest {
    uint256 internal signerPk = 0xBEEF;
    address internal signerAgent;
    uint256 internal taskId;

    bytes32 private constant SESSION_VOUCHER_TYPEHASH =
        keccak256("SessionVoucher(address session,address seller,uint256 amount,uint256 validBefore,bytes32 nonce)");

    function setUp() public override {
        super.setUp();
        signerAgent = vm.addr(signerPk);
        vm.prank(owner);
        vault.rotateAgent(AGENT_ID, signerAgent);
        taskId = _createTask();
    }

    function _signSessionVoucherWithKey(
        uint256 pk,
        address sessionAddr,
        address seller,
        uint256 amount,
        uint256 validBefore,
        bytes32 nonce
    ) internal view returns (bytes memory) {
        bytes32 domainSep = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256("LeashSession"),
                keccak256("1"),
                block.chainid,
                sessionAddr
            )
        );
        bytes32 structHash =
            keccak256(abi.encode(SESSION_VOUCHER_TYPEHASH, sessionAddr, seller, amount, validBefore, nonce));
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, MessageHashUtils.toTypedDataHash(domainSep, structHash));
        return abi.encode(seller, amount, validBefore, nonce, abi.encodePacked(r, s, v));
    }

    function _signSessionVoucher(address sessionAddr, address seller, uint256 amount, uint256 validBefore, bytes32 nonce)
        internal
        view
        returns (bytes memory)
    {
        return _signSessionVoucherWithKey(signerPk, sessionAddr, seller, amount, validBefore, nonce);
    }

    function test_session_offchainVouchersAndSweep() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        uint256 cap = 2_500_000; // $2.50

        vm.prank(owner);
        (uint256 sessionId, address sessionAddr) = vault.openSession(taskId, cap, validUntil);
        assertEq(usdc.balanceOf(sessionAddr), cap);

        // Two sub-second offchain vouchers ($0.50 + $0.50) settle without calling authorize().
        uint256 validBefore = block.timestamp + 300;
        bytes32 n1 = keccak256("v1");
        bytes memory sig1 = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, n1);
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n1, sig1);

        bytes32 n2 = keccak256("v2");
        bytes memory sig2 = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, n2);
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n2, sig2);

        assertEq(usdc.balanceOf(sellerA), 1_000_000);
        assertEq(usdc.balanceOf(sessionAddr), 1_500_000);

        // Blocked seller or frozen vault must fail ERC-1271 validation.
        bytes32 n3 = keccak256("v3");
        bytes memory badSellerSig = _signSessionVoucher(sessionAddr, stranger, 500_000, validBefore, n3);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, stranger, 500_000, 0, validBefore, n3, badSellerSig);

        // Anyone can sweep after validUntil; unspent $1.50 returns to vault and task.spent.
        vm.warp(validUntil);
        vm.prank(stranger);
        vault.closeSession(sessionId);

        assertEq(usdc.balanceOf(sessionAddr), 0);
        (,, uint256 spent,,,,,,,,) = vault.tasks(taskId);
        assertEq(spent, 1_000_000);
    }

    function test_authorizeWithIntent_andAgentLabel() public {
        vm.expectEmit(true, false, false, true, address(vault));
        emit ILeashVault.AgentLabeled(AGENT_ID, "ResearchBot");
        vm.prank(owner);
        vault.setAgentLabel(AGENT_ID, "ResearchBot");

        vm.expectEmit(false, false, false, true, address(vault));
        emit ILeashVault.PaymentIntent(bytes32(0), keccak256("Check Lisbon weather"), "Check Lisbon weather");
        vm.prank(signerAgent);
        (ILeashVault.Outcome outcome,,, bytes32 reqId) = vault.authorizeWithIntent(
            taskId,
            sellerA,
            PRICE_A,
            keccak256(bytes(ORIGIN_A)),
            RESOURCE,
            block.timestamp + 300,
            "Check Lisbon weather"
        );
        assertEq(uint8(outcome), uint8(ILeashVault.Outcome.NeedsApproval));
        assertTrue(reqId != bytes32(0));
    }

    function test_session_rejectsExpiredVoucherAndExpiredSession() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        vm.prank(owner);
        (, address sessionAddr) = vault.openSession(taskId, 2_000_000, validUntil);

        // Voucher validBefore already expired.
        bytes32 n1 = keccak256("exp-voucher");
        bytes memory expVoucherSig = _signSessionVoucher(sessionAddr, sellerA, 500_000, block.timestamp, n1);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, block.timestamp, n1, expVoucherSig);

        // Session itself expired even though voucher validBefore is in the future.
        vm.warp(validUntil);
        bytes32 n2 = keccak256("exp-session");
        uint256 future = block.timestamp + 300;
        bytes memory expSessionSig = _signSessionVoucher(sessionAddr, sellerA, 500_000, future, n2);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, future, n2, expSessionSig);
    }

    function test_session_rejectsOverThresholdAndOverPriceGuard() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        vm.prank(owner);
        (, address sessionAddr) = vault.openSession(taskId, 5_000_000, validUntil);
        uint256 validBefore = block.timestamp + 300;

        // sellerB price cap is $3.30, but task approvalThreshold is $2.00 — $2.10 must fail.
        bytes32 n1 = keccak256("over-threshold");
        bytes memory overThreshSig = _signSessionVoucher(sessionAddr, sellerB, 2_100_000, validBefore, n1);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerB, 2_100_000, 0, validBefore, n1, overThreshSig);

        // sellerA maxPrice is $1.00 + 10% = $1.10 — $1.20 must fail price guard.
        bytes32 n2 = keccak256("over-price");
        bytes memory overPriceSig = _signSessionVoucher(sessionAddr, sellerA, 1_200_000, validBefore, n2);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 1_200_000, 0, validBefore, n2, overPriceSig);
    }

    function test_session_parentFreezeAndBlockSellerKillVouchers() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        vm.prank(owner);
        (, address sessionAddr) = vault.openSession(taskId, 2_000_000, validUntil);
        uint256 validBefore = block.timestamp + 300;

        // Parent freeze immediately kills session vouchers.
        vm.prank(owner);
        vault.freeze();
        bytes32 n1 = keccak256("frozen");
        bytes memory sig1 = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, n1);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n1, sig1);

        // Unfreezing restores valid session vouchers.
        vm.prank(owner);
        vault.unfreeze();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n1, sig1);
        assertEq(usdc.balanceOf(sellerA), 500_000);

        // Global blockSeller immediately kills vouchers for that seller.
        vm.prank(owner);
        vault.blockSeller(sellerA);
        bytes32 n2 = keccak256("blocked");
        bytes memory sig2 = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, n2);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n2, sig2);
    }

    function test_session_strangerSweepAndReinitRevert() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        vm.prank(owner);
        (, address sessionAddr) = vault.openSession(taskId, 2_000_000, validUntil);
        LeashSession session = LeashSession(sessionAddr);

        vm.prank(stranger);
        vm.expectRevert(LeashSession.OnlyVault.selector);
        session.sweep();

        vm.prank(stranger);
        vm.expectRevert();
        session.initialize(address(vault), taskId, validUntil);
    }

    function test_session_rejectsForgedSignerAndReplayNonce() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        vm.prank(owner);
        (, address sessionAddr) = vault.openSession(taskId, 2_000_000, validUntil);
        uint256 validBefore = block.timestamp + 300;

        // Forged voucher signed by rogue key (0xDEAD) must fail.
        bytes32 nBad = keccak256("forged");
        bytes memory rogueSig = _signSessionVoucherWithKey(0xDEAD, sessionAddr, sellerA, 500_000, validBefore, nBad);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, nBad, rogueSig);

        // Valid voucher succeeds once; replaying the exact nonce must fail.
        bytes32 nGood = keccak256("once");
        bytes memory goodSig = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, nGood);
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, nGood, goodSig);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, nGood, goodSig);
    }

    function test_session_closedSessionRejectsVouchers() public {
        uint64 validUntil = uint64(block.timestamp + 1800);
        uint256 balBefore = usdc.balanceOf(address(vault));
        vm.prank(owner);
        (uint256 sessionId, address sessionAddr) = vault.openSession(taskId, 2_000_000, validUntil);
        assertEq(usdc.balanceOf(sessionAddr), 2_000_000);

        // Owner closes early; all unused USDC sweeps back to the vault.
        vm.prank(owner);
        vault.closeSession(sessionId);
        assertEq(usdc.balanceOf(sessionAddr), 0);
        assertEq(usdc.balanceOf(address(vault)), balBefore);

        bytes32 n1 = keccak256("after-close");
        uint256 validBefore = block.timestamp + 300;
        bytes memory sig1 = _signSessionVoucher(sessionAddr, sellerA, 500_000, validBefore, n1);
        vm.expectRevert();
        usdc.transferWithAuthorization(sessionAddr, sellerA, 500_000, 0, validBefore, n1, sig1);
    }
}
