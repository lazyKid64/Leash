/**
 * What the vault sends as the signature of a payment. It is an ERC-1271 signer: it checks the digest it approved and
 * ignores these bytes. Coinbase's facilitator refuses signatures under 65 bytes, and others read exactly 65 bytes as
 * a plain key's signature, so this is one byte longer.
 */
export const VAULT_SIGNATURE = `0x${"01".repeat(66)}` as const;
