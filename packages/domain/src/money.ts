/**
 * All money in Sokoni is an integer number of kobo (1 naira = 100 kobo).
 * Floats never touch money.
 */
export type Kobo = number;

export function assertKobo(value: number, label = 'amount'): Kobo {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError(`${label} must be a safe integer number of kobo, got ${value}`);
  }
  return value;
}

export function assertPositiveKobo(value: number, label = 'amount'): Kobo {
  assertKobo(value, label);
  if (value <= 0) {
    throw new RangeError(`${label} must be greater than zero, got ${value}`);
  }
  return value;
}

/** Percentage of an amount in basis points (1 bps = 0.01%), rounded down. */
export function applyBps(amount: Kobo, bps: number): Kobo {
  assertKobo(amount, 'amount');
  if (!Number.isInteger(bps) || bps < 0 || bps > 10_000) {
    throw new RangeError(`bps must be an integer between 0 and 10000, got ${bps}`);
  }
  return Math.floor((amount * bps) / 10_000);
}
