# Security results

Real numbers from runs on 2026-12-23 (Foundry 1.10.1, solc 0.8.28, Slither 0.11.6). Nothing here is estimated.

## Tests

`forge test --no-match-path "test/fork/*"`:

- **190 tests passed, 0 failed, 0 skipped**, across 16 suites.
- Unit: 173 tests in 14 files (tasks, authorize checks, approvals, breaker, settle and release, owner tighten, delayed changes, agents, withdrawals, disputes, factory, auth-capture, gasless calls and guards, intent and refunds). The auth-capture tests run against the real commerce-payments `AuthCaptureEscrow` and `ERC3009PaymentCollector` source.
- Attacks: 16 of 16 passed, including a redirected escrow receiver, a wrong operator, fee injection and an over-long hold.
- Invariants: 1 suite (Forge reports the 13 `invariant_` functions as one test in the total).
- Fork: 2 passed (`test/fork/Settlement.t.sol`, real USDC and the real escrow on a Base Sepolia fork, with `BASE_SEPOLIA_RPC` set).
- MCP: 19 passed, 0 failed (`pnpm test`, `packages/mcp/test/security.test.mjs`): host filter, redirects, slow and oversized sellers, unlisted sellers, seller risk, request binding, delivery check, no false disputes on large or unpaid responses, repeat purchases, purchases per seller, and private reasons.

## Invariants

All 13 invariants from SPEC section 4 passed, with 11 and 12 extended to auth-capture (`test/invariant/LeashVault.invariants.t.sol`):

| | Invariant function |
|---|---|
| 1 | `invariant_1_spentPlusReservedWithinBudget` |
| 2 | `invariant_2_dayUsedWithinCapAtAuthorisation` |
| 3 | `invariant_3_balanceCoversReserved` |
| 4 | `invariant_4_singleAuthorisationAndSignatureWindow` |
| 5 | `invariant_5_noPaymentToDisallowedSeller` |
| 6 | `invariant_6_nothingAuthorisedWhileFrozenOrPaused` |
| 7 | `invariant_7_onlyOwnerChangesRules` |
| 8 | `invariant_8_approvalUsedOnceAndInTime` |
| 9 | `invariant_9_noAmountAboveQuote` |
| 10 | `invariant_10_noEarlyLoosening` |
| 11 | `invariant_11_approvedDigestsAreVaultTransfers` |
| 12 | `invariant_12_outflowsOnlyAuthorisedOrToOwner` |
| 13 | `invariant_13_hourlyCapIsRollingAndRefundsBounded` |

- **Runs: 256. Depth: 500. Calls: 128,000, 0 reverts.**
- Pay on delivery in the handler: authorise into escrow, operator pulls (sometimes less than the maximum), captures, voids, the vault reclaims, and a hostile operator tries to pull with a changed receiver, operator, fee, amount or deadline. Invariant 11 checks every approved digest is either an `exact` transfer to an allowed seller or a `ReceiveWithAuthorization` to the official collector for the PaymentInfo the vault built; invariant 12 counts escrow returns as inflows.
- The handler calls every agent, owner and anyone function with bounded inputs and moves time 1 to 120 s per warp.
- Checked by breaking the vault on purpose: with the hourly cap ignored, or refunds unbounded, invariant 13 fails. With a cap that resets on the clock hour, `testFuzz_hourlyApprovalCap_matchesRollingSum` fails.
- Limitation: a run moves time by at most two minutes a step, so it rarely crosses an hour. The fuzz test above covers the hour edge instead.
- Limitation: the breaker, freezes and approvals that the handler triggers often stop new payments for the rest of a run. setUp seeds three paid sellers, and the handler biases toward honest payments, but some runs still authorize only a few new payments. The unit and attack tests cover those paths directly.

## Coverage

`forge coverage --ir-minimum --report summary --no-match-path "test/{invariant,fork}/*"` (unit and attack tests only):

| File | Lines | Statements | Branches | Functions |
|---|---|---|---|---|
| `src/LeashVault.sol` | 98.78% (487/493) | 97.28% (643/661) | 90.37% (122/135) | 100.00% (75/75) |
| `src/LeashVaultFactory.sol` | 100.00% (9/9) | 100.00% (11/11) | 100.00% (1/1) | 100.00% (2/2) |

## Slither

`slither . --filter-paths "lib/|test/|script/|spike/"` in `contracts/`:

| Severity | Count | Detail |
|---|---|---|
| High | 0 | |
| Medium | 5 | 1 `incorrect-equality` in `_runBreaker`: `b[0].timestamp == 0` checks for an empty ring-buffer slot, not a balance. False positive. 3 `unused-return` in `reclaim` and `_collected`: each reads only the `paymentState` fields it needs, on purpose. 1 `reentrancy-no-eth` in `reclaim`: status is written after `escrow.reclaim`; `reclaim` is `nonReentrant`, and the escrow is the immutable official contract, which only sends USDC back to the vault. Reviewed, not exploitable. |
| Low | 19 | 17 `timestamp` (expiry, approval, breaker and capture windows use `block.timestamp` by design); 1 `reentrancy-benign` in `reclaim` (same call as above); 1 `reentrancy-events` in the factory (event after the `initialize` call on its own fresh clone). |
| Informational | 4 | 3 `naming-convention`; 1 `assembly` (splitting a signature) |

One high-severity detector is switched off for one line: `weak-prng` on the hourly cap's bucket index (`block.timestamp / 10 minutes % 7`). It picks a storage slot; nothing depends on it being random.

CI (`.github/workflows/contracts.yml`) fails on any high-severity finding.

## Contract change found by the tests

- `requestId` is now `keccak256(abi.encode(address(this), "approval", taskId, ++approvalCounter))`. Before, the first approval's `requestId` equalled the first payment's `paymentId` (same encoding, both counters at 1). A regression test (`test_requestIdNeverEqualsPaymentId`) covers it.
