// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {BaseTest} from "../BaseTest.sol";
import {ILeashVault} from "../../src/interfaces/ILeashVault.sol";

contract IntentAndRefundTest is BaseTest {
    uint256 internal taskId;

    function setUp() public override {
        super.setUp();
        taskId = _createTask();
    }

    function test_authorizeWithIntent_andAgentLabel() public {
        vm.expectEmit(true, false, false, true, address(vault));
        emit ILeashVault.AgentLabeled(AGENT_ID, "ResearchBot");
        vm.prank(owner);
        vault.setAgentLabel(AGENT_ID, "ResearchBot");

        vm.expectEmit(false, false, false, true, address(vault));
        emit ILeashVault.PaymentIntent(bytes32(0), keccak256("Check Lisbon weather"), "Check Lisbon weather");
        vm.prank(agent);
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

    function test_intent_emptyIsNotLogged_andEscrowIntentIs() public {
        vm.recordLogs();
        vm.prank(agent);
        vault.authorizeWithIntent(taskId, sellerA, PRICE_A, _originHash(sellerA), RESOURCE, block.timestamp + 300, "");
        assertEq(vm.getRecordedLogs().length, 1); // ApprovalRequested only

        vm.prank(owner);
        vault.setCaptureOperator(sellerA, operator);
        ILeashVault.EscrowTerms memory terms = ILeashVault.EscrowTerms({
            operator: operator,
            authorizationExpiry: uint48(block.timestamp + 600),
            refundExpiry: uint48(block.timestamp + 1200),
            receiverAuthorizer: address(0)
        });
        vm.expectEmit(false, false, false, true, address(vault));
        emit ILeashVault.PaymentIntent(bytes32(0), keccak256("Book a stay"), "Book a stay");
        vm.prank(agent);
        vault.authorizeEscrowWithIntent(
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, _originHash(sellerA), RESOURCE, block.timestamp + 300),
            terms,
            "Book a stay"
        );
    }

    // ------------------------------------------------------------- refund

    /// @dev Pays sellerA $1.00 and settles it.
    function _settledPayment() internal returns (bytes32 paymentId) {
        Result memory r = _auth(taskId, sellerA, PRICE_A);
        vm.prank(owner);
        vault.approve(r.requestId);
        paymentId = _auth(taskId, sellerA, PRICE_A).paymentId;
        usdc.transferWithAuthorization(address(vault), sellerA, PRICE_A, 0, block.timestamp + 300, paymentId, hex"01");
        vault.settle(paymentId);
    }

    function _spent() internal view returns (uint256 spent) {
        (,, spent,,,,,,,,) = vault.tasks(taskId);
    }

    function test_refund_restoresTaskBudgetAndDay() public {
        bytes32 paymentId = _settledPayment();
        uint256 day = block.timestamp / 1 days;
        assertEq(_spent(), PRICE_A);

        vm.warp(block.timestamp + 1 days); // a late refund credits the day the payment counted against
        vm.startPrank(sellerA);
        usdc.approve(address(vault), PRICE_A);
        vault.refund(paymentId, 400_000);
        assertEq(_spent(), 600_000);
        vm.expectEmit(address(vault));
        emit ILeashVault.PaymentRefunded(paymentId, 600_000);
        vault.refund(paymentId, 600_000);
        vm.stopPrank();

        assertEq(_spent(), 0);
        assertEq(vault.dayUsed(day), 0);
        assertEq(vault.refunded(paymentId), PRICE_A);
        assertEq(usdc.balanceOf(address(vault)), FUNDED);
    }

    function test_refund_onlySellerOnlySettledNeverMoreThanPaid() public {
        bytes32 paymentId = _settledPayment();
        usdc.mint(sellerA, 10e6);
        vm.prank(stranger);
        vm.expectRevert(ILeashVault.NotPaymentSeller.selector);
        vault.refund(paymentId, 1);

        bytes32 open = _auth(taskId, sellerA, PRICE_A).paymentId;
        vm.startPrank(sellerA);
        usdc.approve(address(vault), 10e6);
        vm.expectRevert(ILeashVault.PaymentNotSettled.selector);
        vault.refund(open, 1);
        vm.expectRevert(ILeashVault.InvalidRefund.selector);
        vault.refund(paymentId, 0);
        vm.expectRevert(ILeashVault.InvalidRefund.selector);
        vault.refund(paymentId, PRICE_A + 1);
        vault.refund(paymentId, PRICE_A);
        vm.expectRevert(ILeashVault.InvalidRefund.selector);
        vault.refund(paymentId, 1);
        vm.stopPrank();
    }
}
