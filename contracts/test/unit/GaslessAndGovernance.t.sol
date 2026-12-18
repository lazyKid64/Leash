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
        "Authorize(uint256 taskId,address seller,uint256 amount,bytes32 originHash,bytes32 resourceHash,uint256 validBefore,uint256 nonce,uint256 deadline)"
    );
    bytes32 private constant ESCROW_TERMS_TYPEHASH = keccak256(
        "EscrowTerms(address operator,uint48 authorizationExpiry,uint48 refundExpiry,address receiverAuthorizer)"
    );
    bytes32 private constant AUTHORIZE_ESCROW_TYPEHASH = keccak256(
        "AuthorizeEscrow(uint256 taskId,address seller,uint256 amount,bytes32 originHash,bytes32 resourceHash,uint256 validBefore,EscrowTerms terms,uint256 nonce,uint256 deadline)EscrowTerms(address operator,uint48 authorizationExpiry,uint48 refundExpiry,address receiverAuthorizer)"
    );
    bytes32 private constant FLAG_DISPUTE_TYPEHASH =
        keccak256("FlagDispute(bytes32 paymentId,bytes32 evidenceHash,uint256 nonce,uint256 deadline)");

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
        (, string memory name, string memory version, uint256 chainId, address verifyingContract,,) =
            vault.eip712Domain();
        bytes32 domainSep = keccak256(
            abi.encode(
                keccak256("EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)"),
                keccak256(bytes(name)),
                keccak256(bytes(version)),
                chainId,
                verifyingContract
            )
        );
        bytes32 digest = MessageHashUtils.toTypedDataHash(domainSep, structHash);
        (uint8 v, bytes32 r, bytes32 s) = vm.sign(pk, digest);
        return abi.encodePacked(r, s, v);
    }

    function test_authorizeBySig_relayedAndReplayProtected() public {
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp + 60;
        uint256 nonce = vault.agentNonces(AGENT_ID);
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes32 structHash = keccak256(
            abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, nonce, deadline)
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        (ILeashVault.Outcome outcome, , bytes32 paymentId, ) = vault.authorizeBySig(p, deadline, sig);

        assertEq(uint8(outcome), uint8(ILeashVault.Outcome.Authorized));
        assertTrue(paymentId != bytes32(0));
        assertEq(vault.agentNonces(AGENT_ID), nonce + 1);

        // Replaying the same signature must fail because nonce incremented.
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, deadline, sig);
    }

    function test_authorizeBySig_expiredAndBadSignerRevert() public {
        uint256 validBefore = block.timestamp + 300;
        uint256 deadline = block.timestamp - 1;
        bytes32 originHash = keccak256(bytes(ORIGIN_A));
        bytes32 structHash = keccak256(
            abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, 0, deadline)
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.SignatureExpired.selector);
        vault.authorizeBySig(p, deadline, sig);

        uint256 goodDeadline = block.timestamp + 60;
        bytes memory wrongSig = _signDigest(
            keccak256(
                abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, 0, goodDeadline)
            ),
            0xB0B
        );
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, goodDeadline, wrongSig);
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
                vault.agentNonces(AGENT_ID),
                deadline
            )
        );
        bytes memory sig = _signDigest(structHash, signerPk);

        vm.prank(relayer);
        (ILeashVault.Outcome outcome, , bytes32 paymentId, ) = vault.authorizeEscrowBySig(
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore),
            terms,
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
        vault.executeAddTaskSeller(proposalId);

        vm.warp(block.timestamp + vault.DELAY());
        vm.prank(stranger);
        vault.executeAddTaskSeller(proposalId);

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
        vault.executeAddTaskSeller(proposalId);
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
        vault.setPerTaskSellerIsolation(true);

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
                abi.encode(AUTHORIZE_TYPEHASH, taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore, 0, deadline)
            ),
            signerPk
        );
        vm.prank(signerAgent);
        vault.bumpAgentNonce(AGENT_ID);

        ILeashVault.AuthorizeParams memory p =
            ILeashVault.AuthorizeParams(taskId, sellerA, PRICE_A, originHash, RESOURCE, validBefore);
        vm.prank(relayer);
        vm.expectRevert(ILeashVault.InvalidAgentSignature.selector);
        vault.authorizeBySig(p, deadline, sig);
    }
}
