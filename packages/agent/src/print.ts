const colour = (code: number) => (s: string) => (process.stdout.isTTY ? `\x1b[${code}m${s}\x1b[0m` : s);
export const bold = colour(1);
export const dim = colour(2);
export const red = colour(31);
export const green = colour(32);
export const yellow = colour(33);
export const blue = colour(36);

/** Text from sellers and the model: drop control characters, so it can't move the cursor or fake our own lines. */
export const clean = (s: string) => s.replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f]/g, "");

export const usd = (units: bigint | number | string) => {
  const n = Number(units) / 1e6;
  return `$${n.toFixed(Number.isInteger(Math.round(n * 1e6) / 1e4) ? 2 : 4)}`;
};

export const txLink = (hash: string) => `https://sepolia.basescan.org/tx/${hash}`;
