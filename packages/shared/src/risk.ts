/** Bad signs about a seller, counted from vault events. */
export interface SellerSignals {
  confirmedDisputes: number;
  autoBlocks: number;
  vaultBlocks: number;
}

const NETWORK_MAX = 40;

const score = (s: SellerSignals) => s.confirmedDisputes * 40 + s.autoBlocks * 20 + s.vaultBlocks * 25;

/**
 * Risk score (0 to 100) for a seller. Anyone can create vaults and report a seller from them, so signals from
 * other vaults only ever warn ("caution"). "high", which stops a payment, takes signals from your own vault.
 */
export function sellerRisk(own: SellerSignals, everyVault: SellerSignals) {
  const riskScore = Math.min(100, Math.max(score(own), Math.min(NETWORK_MAX, score(everyVault))));
  const riskLevel: "clean" | "caution" | "high" = riskScore >= 60 ? "high" : riskScore >= 20 ? "caution" : "clean";
  return { riskScore, riskLevel };
}
