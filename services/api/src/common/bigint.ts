// Prisma returns BigInt columns (money in kobo) as `bigint`. JSON cannot encode bigint, so send them as numbers.
// Kobo amounts stay far below Number.MAX_SAFE_INTEGER, so the conversion is exact.
Object.defineProperty(BigInt.prototype, 'toJSON', {
  value(this: bigint) {
    return Number(this);
  },
  configurable: true,
  writable: true,
});
