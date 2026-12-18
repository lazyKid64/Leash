// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BaseTest} from "../BaseTest.sol";
import {ILeashVault} from "../../src/interfaces/ILeashVault.sol";

contract SettleReleaseTest is BaseTest {
    uint256 internal taskId;
    bytes32 internal paymentId;
    uint256 internal day;

    function setUp() public override {
        super.setUp();
        taskId = _createTask();
        day = block.timestamp / 1 days;
        paymentId = _authFirst(taskId, sellerA, 1e6);
    }

    function test_settle_afterCollection() public {
        _collect(paymentId);
        vm.expectEmit(true, false, false, false, address(vault));
        emit ILeashVault.PaymentSettled(paymentId);
        vm.prank(stranger);
        vault.settle(paymentId);

        (,,,,, ILeashVault.PaymentStatus status) = vault.payments(paymentId);
        assertEq(uint8(status), uint8(ILeashVault.PaymentStatus.Settled));
        (, uint256 spent, uint256 reserved,,) = _task(taskId);
        assertEq(spent, 1e6);
        assertEq(reserved, 0);
        assertEq(vault.totalReserved(), 0);
        assertEq(vault.dayUsed(day), 1e6, "settled spend still counts for the day");
    }

    function test_settle_revertsWhenNonceUnused() public {
        vm.expectRevert(ILeashVault.NonceNotUsed.selector);
        vault.settle(paymentId);
    }

    function test_settle_revertsWhenNotOpen() public {
        vm.expectRevert(ILeashVault.PaymentNotOpen.selector);
        vault.settle(keccak256("unknown"));

        _collect(paymentId);
        vault.settle(paymentId);
        vm.expectRevert(ILeashVault.PaymentNotOpen.selector);
        vault.settle(paymentId);
    }

    function test_release_afterValidBefore() public {
        (,,, uint64 validBefore,,) = vault.payments(paymentId);
        vm.warp(validBefore);
        vm.expectEmit(true, false, false, false, address(vault));
        emit ILeashVault.PaymentReleased(paymentId);
        vm.prank(stranger);
        vault.release(paymentId);

        (,,,,, ILeashVault.PaymentStatus status) = vault.payments(paymentId);
        assertEq(uint8(status), uint8(ILeashVault.PaymentStatus.Released));
        (, uint256 spent, uint256 reserved,,) = _task(taskId);
        assertEq(spent, 0);
        assertEq(reserved, 0);
        assertEq(vault.totalReserved(), 0);
        assertEq(vault.dayUsed(day), 0, "budget and day returned");

        bytes32 digest = _expectedDigest(sellerA, 1e6, validBefore, paymentId);
        assertEq(vault.isValidSignature(digest, hex"01"), bytes4(0xffffffff));
    }

    function test_release_revertsBeforeValidBefore() public {
        vm.expectRevert(ILeashVault.NotExpiredYet.selector);
        vault.release(paymentId);
    }

    function test_release_revertsWhenNonceUsed() public {
        _collect(paymentId);
        (,,, uint64 validBefore,,) = vault.payments(paymentId);
        vm.warp(validBefore);
        vm.expectRevert(ILeashVault.NonceAlreadyUsed.selector);
        vault.release(paymentId);
        vault.settle(paymentId); // the right path still works
    }

    function test_release_revertsWhenNotOpen() public {
        vm.expectRevert(ILeashVault.PaymentNotOpen.selector);
        vault.release(keccak256("unknown"));
    }

    function test_releasedPaymentCannotBeCollected() public {
        (,,, uint64 validBefore,,) = vault.payments(paymentId);
        vm.warp(validBefore);
        vault.release(paymentId);
        _collectExpectRevert(paymentId);
    }
}
