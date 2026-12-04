# Security results

Real numbers from runs on 2026-12-04 (Foundry 1.10.1, solc 0.8.24, Slither 0.11.6). Nothing here is estimated.

## Tests

`forge test` (with `BASE_SEPOLIA_RPC` set, so the fork test ran):

- **150 tests passed, 0 failed, 0 skipped**, across 14 suites.
- Unit: 136 tests in 11 files (tasks, authorize checks, approvals, breaker, settle and release, owner tighten, delayed changes, agents, withdrawals, disputes, factory).
- Attacks: 12 of 12 passed.
- Fork (`test/fork/Settlement.t.sol`, real Base Sepolia USDC): 1 passed.
- Invariants: 1 suite (Forge reports the 12 `invariant_` functions as one test in the total).

## Invariants

All 12 invariants from SPEC section 4 passed (`test/invariant/LeashVault.invariants.t.sol`):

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

- **Runs: 256. Depth: 500. Calls: 128,000** (3,695 reverts, all from `rotateAgent` to an already-used key, which the handler allows on purpose).
- The handler calls every agent, owner and anyone function with bounded inputs and moves time 1 to 120 s per warp.
- Limitation: the breaker, freezes and approvals that the handler triggers often stop new payments for the rest of a run. setUp seeds three paid sellers, and the handler biases toward honest payments, but some runs still authorize only a few new payments. The unit and attack tests cover those paths directly.

## Coverage

`forge coverage --report summary --no-match-path "test/fork/*"`:

| File | Lines | Statements | Branches | Functions |
|---|---|---|---|---|
| `src/LeashVault.sol` | 100.00% (303/303) | 99.75% (395/396) | 98.77% (80/81) | 100.00% (44/44) |
| `src/LeashVaultFactory.sol` | 100.00% (9/9) | 100.00% (11/11) | 100.00% (1/1) | 100.00% (2/2) |

## Slither

`slither . --filter-paths "lib/|test/|script/|spike/"` in `contracts/`:

| Severity | Count | Detail |
|---|---|---|
| High | 0 | |
| Medium | 1 | `incorrect-equality` in `_runBreaker`: `b[0].timestamp == 0` checks for an empty ring-buffer slot, not a balance. False positive. |
| Low | 13 | 12 `timestamp` (expiry, approval and breaker windows use `block.timestamp` by design); 1 `reentrancy-events` in the factory (event after the `initialize` call on its own fresh clone). |
| Informational | 2 | `naming-convention` |

CI (`.github/workflows/contracts.yml`) fails on any high-severity finding.

## Contract change found by the tests

- `requestId` is now `keccak256(abi.encode(address(this), "approval", taskId, ++approvalCounter))`. Before, the first approval's `requestId` equalled the first payment's `paymentId` (same encoding, both counters at 1). A regression test (`test_requestIdNeverEqualsPaymentId`) covers it.
