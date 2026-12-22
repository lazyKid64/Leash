// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MessageHashUtils} from "@openzeppelin/contracts/utils/cryptography/MessageHashUtils.sol";
import {BaseTest} from "../BaseTest.sol";
import {ILeashVault} from "../../src/interfaces/ILeashVault.sol";

contract GaslessAndGovernanceTest is BaseTest {
    uint256 internal signerPk = 0xA11CE;
    address internal signerAgent;
    uint256 internal taskId;

    bytes32 private constant AUTHORIZE_TYPEHASH = keccak256(
        "Authorize(uint256 taskId,address seller,uint256 amount,bytes32 originHash,bytes32 resourceHash,uint256 validBefore,string intent,uint256 nonce,uint256 deadline)"
    );
    bytes32 private constant ESCROW_TERMS_TYPEHASH = keccak256(
        "EscrowTerms(address operator,uint48 authorizationExpiry,uint48 refundExpiry,address receiverAuthorizer)"
    );
    bytes32 private constant AUTHORIZE_ESCROW_TYPEHASH = keccak256(
        "AuthorizeEscrow(uint256 taskId,address seller,uint256 amount,bytes32 originHash,bytes32 resourceHash,uint256 validBefore,EscrowTerms terms,string intent,uint256 nonce,uint256 deadline)EscrowTerms(address operator,uint48 authorizationExpiry,uint48 refundExpiry,address receiverAuthorizer)"
    );
    bytes32 private constant FLAG_DISPUTE_TYPEHASH =
        keccak256("FlagDispute(bytes32 paymentId,bytes32 evidenceHash,uint256 nonce,uint256 deadline)");

    string private constant INTENT = "Check Lisbon weather";
    bytes32 private constant INTENT_HASH = keccak256("Check Lisbon weather");

    function setUp() public override {
        super.setUp();
        signerAgent = vm.addr(signerPk);
        vm.prank(owner);
        vault.rotateAgent(AGENT_ID, signerAgent);
        taskId = _createTask();
        // Mark sellerA as seen so payments under threshold authorize immediately.
        vm.prank(signerAgent);
        (, , , bytes32 req) = vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);
        vm.prank(owner);
        vault.approve(req);
        vm.prank(signerAgent);
        vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);
    }

    function _signDigest(bytes32 structHash, uint256 pk) internal view returns (bytes memory) {
        bytes32 digest = MessageHashUtils.toTypedDataHash(vault.domainSeparator(), structHash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_authorizeBySig_relayedAndReplayProtected() public {
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp + 60;
        uint256 nonce = vault.agentNonces(AGENT_ID);
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes32 structHash = keccak256(
            abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, INTENT_HASH, nonce, deadline)
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        (ILeashVault.Outcome outcome, , bytes32 paymentId, ) = vault.authorizeBySig(p, INTENT, deadline, sig);

        assertEq(uint8(outcome), uint8(ILeashVault.Outcome.Authorized));
        assertTrue(paymentId != bytes32(0));
        assertEq(vault.agentNonces(AGENT_ID), nonce + 1);

        // Replaying the same signature must fail because nonce incremented.
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, INTENT, deadline, sig);
    }

    function test_authorizeBySig_expiredAndBadSignerRevert() public {
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp - 1;
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes32 structHash = keccak256(
            abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, INTENT_HASH, 0, deadline)
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.SignatureExpired.selector);
        vault.authorizeBySig(p, INTENT, deadline, sig);

        uint256 goodDeadline = block.timestamp + 60;
        bytes memory wrongSig = _signDigest(
            keccak256(
                abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, INTENT_HASH, 0, goodDeadline)
            ),
            0xB0B
        );
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, INTENT, goodDeadline, wrongSig);
    }

    function test_authorizeEscrowBySig_relayed() public {
        vm.prank(owner);
        vault.setCaptureOperator(sellerA, operator);

        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp + 60;
        ILeashVault.EscrowTerms memory terms = ILeashVault.EscrowTerms({
            operator: operator,
            authorizationExpiry: uint48(block.timestamp + 600),
            refundExpiry: uint48(block.timestamp + 1200),
            receiverAuthorizer: address(0)
        });
        bytes32 termsHash = keccak256(
            abi.encode(
                ESCROW_TERMS_TYPEHASH,
                terms.operator,
                terms.authorizationExpiry,
                terms.refundExpiry,
                terms.receiverAuthorizer
            )
        );
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes32 structHash = keccak256(
            abi.encode(
                AUTHORIZE_ESCROW_TYPEHASH,
                taskId,
                sellerA,
                PRICE_A,
                originHash,
                RESOURCE,
                validBefore,
                termsHash,
                INTENT_HASH,
                vault.agentNonces(AGENT_ID),
                deadline
            )
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        vm.prank(relayer);
        (ILeashVault.Outcome outcome, , bytes32 paymentId, ) = vault.authorizeEscrowBySig(
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore),
            terms,
            INTENT,
            deadline,
            sig
        );
        assertEq(uint8(outcome), uint8(ILeashVault.Outcome.Authorized));
        assertTrue(paymentId != bytes32(0));
    }

    function test_flagDisputeBySig_andAutoBlockOnThreshold() public {
        vm.prank(owner);
        vault.setMaxConfirmedDisputes(1);

        vm.prank(signerAgent);
        (, , bytes32 paymentId, ) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);

        bytes32 evidence = keccak256("bad data");
        uint256 deadline = block.timestamp + 60;
        bytes32 structHash =
            keccak256(abi.encode(FLAG_DISPUTE_TYPEHASH, paymentId, evidence, vault.agentNonces(AGENT_ID), deadline));
        bytes memory sig = _signDigest(structHash, signerPk);

        vm.prank(relayer);
        vault.flagDisputeBySig(paymentId, evidence, deadline, sig);
        assertTrue(vault.flagged(paymentId));

        vm.prank(owner);
        vault.confirmDispute(paymentId);
        assertEq(vault.confirmedDisputes(sellerA), 1);
        assertTrue(vault.blocked(sellerA));
    }

    function test_proposeAndExecuteAddTaskSeller() public {
        address sellerD = makeAddr("sellerD");
        string memory originD = "https://d.example";
        bytes32 originHashD = keccak256(bytes(originD));

        vm.prank(owner);
        uint256 proposalId = vault.proposeAddTaskSeller(taskId, sellerD, originHashD, originD, 1e6, 500);

        vm.expectRevert(ILeashVault.ChangeNotDue.selector);
        vault.executeAddTaskSeller(proposalId, originD);

        vm.warp(block.timestamp + vault.DELAY());
        vm.prank(stranger);
        vault.executeAddTaskSeller(proposalId, originD);

        ILeashVault.TaskSeller memory ts = vault.taskSeller(taskId, sellerD);
        assertTrue(ts.allowed);
        assertEq(ts.originHash, originHashD);
        assertEq(ts.maxPrice, 1e6);
        assertEq(ts.tolBps, 500);
    }

    function test_cancelAddTaskSeller() public {
        address sellerD = makeAddr("sellerD");
        string memory originD = "https://d.example";
        vm.prank(owner);
        uint256 proposalId = vault.proposeAddTaskSeller(taskId, sellerD, keccak256(bytes(originD)), originD, 1e6, 500);

        vm.prank(owner);
        vault.cancelAddTaskSeller(proposalId);

        vm.warp(block.timestamp + vault.DELAY());
        vm.expectRevert(ILeashVault.ChangeNotPending.selector);
        vault.executeAddTaskSeller(proposalId, originD);
    }

    function test_hourlyApprovalCap_catchesSmurfing() public {
        vm.prank(owner);
        vault.setHourlyApprovalCap(2_500_000); // $2.50/hr (setUp already spent $1.00 in this hour)

        // First $1.00 succeeds (under $2.00 threshold and under $1.50/hr).
        vm.prank(signerAgent);
        (ILeashVault.Outcome o1, , , ) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);
        assertEq(uint8(o1), uint8(ILeashVault.Outcome.Authorized));

        // Second $1.00 within the same hour triggers ESCALATE_HOURLY_CAP (bit 8).
        vm.prank(signerAgent);
        (ILeashVault.Outcome o2, uint8 code2, , ) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);
        assertEq(uint8(o2), uint8(ILeashVault.Outcome.NeedsApproval));
        assertEq(code2 & 8, 8);
    }

    function test_perTaskSellerIsolation_andBumpAgentNonce() public {
        vm.prank(owner);
        vault.enablePerTaskSellerIsolation();

        // Create a second task; sellerA was paid in task 1, but task 2 must still treat sellerA as new.
        uint256 task2 = _createTask();
        vm.prank(signerAgent);
        (ILeashVault.Outcome outcome, uint8 code, , ) =
            vault.authorize(task2, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, block.timestamp + 300);
        assertEq(uint8(outcome), uint8(ILeashVault.Outcome.NeedsApproval));
        assertEq(code & 2, 2);

        // Sign a gasless payload with nonce 0, then bumpAgentNonce to void it.
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp + 60;
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes memory sig = _signDigest(
            keccak256(
                abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, INTENT_HASH, 0, deadline)
            ),
            signerPk
        );
        vm.prank(signerAgent);
        vault.bumpAgentNonce(AGENT_ID);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, INTENT, deadline, sig);
    }

    function test_bySig_relayerCannotChangeIntent() public {
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp + 60;
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes memory sig = _signDigest(
            keccak256(
                abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, INTENT_HASH, 0, deadline)
            ),
            signerPk
        );
        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, "Something else", deadline, sig);

        vm.expectEmit(false, false, false, true, address(vault));
        emit ILeashVault.PaymentIntent(bytes32(0), INTENT_HASH, INTENT);
        vm.prank(relayer);
        vault.authorizeBySig(p, INTENT, deadline, sig);
    }

    function test_hourlyApprovalCap_isRolling() public {
        // setUp spent $1.00. Move to one minute before the old fixed window would have reset.
        vm.prank(owner);
        vault.setHourlyApprovalCap(2_500_000);
        vm.warp(vm.getBlockTimestamp() + 59 minutes);
        vm.prank(signerAgent);
        (ILeashVault.Outcome o1,,,) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, vm.getBlockTimestamp() + 300);
        assertEq(uint8(o1), uint8(ILeashVault.Outcome.Authorized));

        // 12 minutes later setUp's payment has aged out but the last one has not: $1 passes, the next $1 asks.
        vm.warp(vm.getBlockTimestamp() + 12 minutes);
        vm.prank(signerAgent);
        (ILeashVault.Outcome o2,,,) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, vm.getBlockTimestamp() + 300);
        assertEq(uint8(o2), uint8(ILeashVault.Outcome.Authorized));
        vm.prank(signerAgent);
        (ILeashVault.Outcome o3, uint8 code,,) =
            vault.authorize(taskId, sellerA, PRICE_A, keccak256(bytes(ORIGIN_A)), RESOURCE, vm.getBlockTimestamp() + 300);
        assertEq(uint8(o3), uint8(ILeashVault.Outcome.NeedsApproval));
        assertEq(code, 8);
    }

    /// @dev Random payments over a few hours, checked against a plain sum of the last 60 minutes. A payment may be
    ///      stopped a little early (10-minute buckets), never let through late, and never stopped without cause.
    function testFuzz_hourlyApprovalCap_matchesRollingSum(uint256 seed) public {
        uint256 cap = 2_500_000;
        vm.prank(owner);
        vault.setHourlyApprovalCap(cap);
        ILeashVault.TaskParams memory params = _params();
        params.expiry = uint64(block.timestamp + 1 days);
        uint256 longTask = _createTask(params);
        uint256[16] memory paidAt;
        uint256[16] memory paid;
        uint256 t = vm.getBlockTimestamp() + 71 minutes; // setUp's payment has aged out
        for (uint256 i; i < 16; ++i) {
            seed = uint256(keccak256(abi.encode(seed)));
            t += seed % 25 minutes;
            uint256 amount = 100_000 + (seed >> 128) % 900_001;
            vm.warp(t);
            uint256 hour = amount;
            uint256 seventyMinutes = amount;
            for (uint256 j; j < i; ++j) {
                if (paidAt[j] + 1 hours >= t) hour += paid[j];
                if (paidAt[j] + 70 minutes >= t) seventyMinutes += paid[j];
            }
            vm.prank(signerAgent);
            (ILeashVault.Outcome outcome,,,) =
                vault.authorize(longTask, sellerA, amount, keccak256(bytes(ORIGIN_A)), RESOURCE, t + 300);
            if (outcome == ILeashVault.Outcome.Authorized) {
                assertLe(hour, cap);
                (paidAt[i], paid[i]) = (t, amount);
            } else {
                assertEq(uint8(outcome), uint8(ILeashVault.Outcome.NeedsApproval));
                assertGt(seventyMinutes, cap);
            }
        }
    }

    function test_optionalGuards_tightenInstantlyLoosenAfterDelay() public {
        vm.startPrank(owner);
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setHourlyApprovalCap(0);
        vault.setHourlyApprovalCap(5e6);
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setHourlyApprovalCap(5e6);
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setHourlyApprovalCap(6e6);
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setHourlyApprovalCap(0);
        vault.setHourlyApprovalCap(4e6);

        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setMaxConfirmedDisputes(0);
        vault.setMaxConfirmedDisputes(3);
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.setMaxConfirmedDisputes(4);
        vault.setMaxConfirmedDisputes(2);

        vault.enablePerTaskSellerIsolation();
        vm.expectRevert(ILeashVault.LoosensRule.selector);
        vault.enablePerTaskSellerIsolation();

        uint256 a = vault.proposeChange(ILeashVault.ChangeKey.HOURLY_APPROVAL_CAP, 0);
        uint256 b = vault.proposeChange(ILeashVault.ChangeKey.PER_TASK_SELLER_ISOLATION, 0);
        uint256 c = vault.proposeChange(ILeashVault.ChangeKey.MAX_CONFIRMED_DISPUTES, 5);
        vm.expectRevert(ILeashVault.ChangeNotDue.selector);
        vault.executeChange(a);
        vm.stopPrank();
        assertEq(vault.hourlyApprovalCap(), 4e6);

        vm.warp(block.timestamp + vault.DELAY());
        vault.executeChange(a);
        vault.executeChange(b);
        vault.executeChange(c);
        assertEq(vault.hourlyApprovalCap(), 0);
        assertFalse(vault.perTaskSellerIsolation());
        assertEq(vault.maxConfirmedDisputes(), 5);
    }
}
