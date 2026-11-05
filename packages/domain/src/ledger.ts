import { assertPositiveKobo, type Kobo } from './money.js';
import type { OrderQuote } from './pricing.js';

/**
 * Double-entry ledger for Sokoni's money.
 *
 * Money from buyers lands in Sokoni's Flutterwave balance (`platform:cash`).
 * Each seller's share is tracked here until it is paid out:
 *
 *   payment confirmed  -> seller:held          (item price is held for the seller)
 *   order completed    -> seller:held -> seller:available (minus commission)
 *   payout requested   -> seller:available -> seller:pending_payout
 *   payout settled     -> seller:pending_payout -> platform:cash out
 *   payout failed      -> seller:pending_payout -> seller:available
 *   order refunded     -> seller:held back to buyer (refund from platform:cash)
 *
 * This class is the in-memory reference for the rules. The database-backed
 * ledger must follow the same rules inside a single transaction with row locks.
 */

export const accounts = {
  cash: 'platform:cash',
  revenue: 'platform:revenue',
  deliveryFees: 'platform:delivery_fees',
  held: (sellerId: string) => `seller:${sellerId}:held`,
  available: (sellerId: string) => `seller:${sellerId}:available`,
  pendingPayout: (sellerId: string) => `seller:${sellerId}:pending_payout`,
  /** Completed sales still inside the seller's payout hold. Moves to available when the hold ends. */
  pendingRelease: (sellerId: string) => `seller:${sellerId}:pending_release`,
} as const;

export type LedgerAccount = string;
export type Side = 'debit' | 'credit';

export interface LedgerEntry {
  account: LedgerAccount;
  side: Side;
  amount: Kobo;
}

export interface Journal {
  /** Unique key, used to make posting idempotent. */
  key: string;
  description: string;
  entries: LedgerEntry[];
}

export class UnbalancedJournalError extends Error {
  constructor(readonly key: string) {
    super(`Journal ${key} does not balance: debits must equal credits`);
    this.name = 'UnbalancedJournalError';
  }
}

export class InsufficientBalanceError extends Error {
  constructor(
    readonly account: LedgerAccount,
    readonly balance: Kobo,
    readonly attempted: Kobo,
  ) {
    super(`Account ${account} has ${balance} kobo, cannot move ${attempted} kobo out`);
    this.name = 'InsufficientBalanceError';
  }
}

export class InvalidLedgerOperationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidLedgerOperationError';
  }
}

/** Accounts that hold money the platform owes or has: cash is an asset, the rest are credit-normal. */
function normalSide(account: LedgerAccount): Side {
  return account === accounts.cash ? 'debit' : 'credit';
}

/** Drops zero-amount lines, which would otherwise fail the positive-amount check. */
function nonZero(entries: LedgerEntry[]): LedgerEntry[] {
  return entries.filter((e) => e.amount > 0);
}

/** `0 - net` rather than `-net`, so an empty account reads as 0 and not -0. */
function balanceOf(account: LedgerAccount, net: number): Kobo {
  return normalSide(account) === 'debit' ? 0 - net : net;
}

type OrderSettlement = 'paid' | 'completed' | 'refunded';

interface OrderRecord {
  sellerId: string;
  quote: OrderQuote;
  settlement: OrderSettlement;
}

interface PayoutRecord {
  sellerId: string;
  amount: Kobo;
  state: 'requested' | 'settled' | 'failed';
}

export interface SellerBalances {
  held: Kobo;
  available: Kobo;
  pendingPayout: Kobo;
}

export class Ledger {
  /** Net movement per account: credits minus debits. */
  private readonly net = new Map<LedgerAccount, number>();
  private readonly postedKeys = new Set<string>();
  readonly journals: Journal[] = [];
  private readonly orders = new Map<string, OrderRecord>();
  private readonly payouts = new Map<string, PayoutRecord>();

  /**
   * Validates and posts a journal atomically. Returns false if the key was already posted,
   * so retried webhooks and jobs are harmless.
   */
  post(journal: Journal): boolean {
    if (this.postedKeys.has(journal.key)) {
      return false;
    }

    let debits = 0;
    let credits = 0;
    for (const entry of journal.entries) {
      assertPositiveKobo(entry.amount, `entry on ${entry.account}`);
      if (entry.side === 'debit') {
        debits += entry.amount;
      } else {
        credits += entry.amount;
      }
    }
    if (debits !== credits) {
      throw new UnbalancedJournalError(journal.key);
    }

    // Apply to a scratch copy first so a rejected journal changes nothing.
    const next = new Map<LedgerAccount, number>();
    for (const entry of journal.entries) {
      const current = next.get(entry.account) ?? this.net.get(entry.account) ?? 0;
      const delta = entry.side === 'credit' ? entry.amount : -entry.amount;
      next.set(entry.account, current + delta);
    }

    for (const [account, net] of next) {
      if (balanceOf(account, net) < 0) {
        const outflow = journal.entries
          .filter((e) => e.account === account && e.side !== normalSide(account))
          .reduce((sum, e) => sum + e.amount, 0);
        throw new InsufficientBalanceError(account, this.balance(account), outflow);
      }
    }

    for (const [account, net] of next) {
      this.net.set(account, net);
    }
    this.postedKeys.add(journal.key);
    this.journals.push(journal);
    return true;
  }

  balance(account: LedgerAccount): Kobo {
    return balanceOf(account, this.net.get(account) ?? 0);
  }

  sellerBalances(sellerId: string): SellerBalances {
    return {
      held: this.balance(accounts.held(sellerId)),
      available: this.balance(accounts.available(sellerId)),
      pendingPayout: this.balance(accounts.pendingPayout(sellerId)),
    };
  }

  /** Called when Flutterwave confirms the buyer's payment for an order. */
  recordPayment(orderId: string, sellerId: string, quote: OrderQuote): boolean {
    if (this.orders.has(orderId)) {
      return false;
    }

    this.post({
      key: `order:${orderId}:payment`,
      description: `Payment for order ${orderId}`,
      entries: nonZero([
        { account: accounts.cash, side: 'debit', amount: quote.buyerTotal },
        { account: accounts.held(sellerId), side: 'credit', amount: quote.itemPrice },
        { account: accounts.revenue, side: 'credit', amount: quote.buyerProtectionFee },
        { account: accounts.deliveryFees, side: 'credit', amount: quote.deliveryFee },
      ]),
    });

    this.orders.set(orderId, { sellerId, quote, settlement: 'paid' });
    return true;
  }

  /** Called when the buyer confirms delivery, or the auto-confirm window passes. */
  recordCompletion(orderId: string): boolean {
    const order = this.requireOrder(orderId);
    if (order.settlement === 'completed') {
      return false;
    }
    if (order.settlement !== 'paid') {
      throw new InvalidLedgerOperationError(
        `Order ${orderId} cannot complete from ${order.settlement}`,
      );
    }

    const { sellerId, quote } = order;
    this.post({
      key: `order:${orderId}:completed`,
      description: `Order ${orderId} completed`,
      entries: nonZero([
        { account: accounts.held(sellerId), side: 'debit', amount: quote.itemPrice },
        { account: accounts.available(sellerId), side: 'credit', amount: quote.sellerEarnings },
        { account: accounts.revenue, side: 'credit', amount: quote.sellerCommission },
      ]),
    });

    order.settlement = 'completed';
    return true;
  }

  /** Refunds the buyer in full. Only valid before the order completes. */
  recordRefund(orderId: string): boolean {
    const order = this.requireOrder(orderId);
    if (order.settlement === 'refunded') {
      return false;
    }
    if (order.settlement !== 'paid') {
      throw new InvalidLedgerOperationError(
        `Order ${orderId} cannot be refunded after it is ${order.settlement}`,
      );
    }

    const { sellerId, quote } = order;
    this.post({
      key: `order:${orderId}:refund`,
      description: `Refund for order ${orderId}`,
      entries: nonZero([
        { account: accounts.held(sellerId), side: 'debit', amount: quote.itemPrice },
        { account: accounts.revenue, side: 'debit', amount: quote.buyerProtectionFee },
        { account: accounts.deliveryFees, side: 'debit', amount: quote.deliveryFee },
        { account: accounts.cash, side: 'credit', amount: quote.buyerTotal },
      ]),
    });

    order.settlement = 'refunded';
    return true;
  }

  /** Moves money from available to pending when a seller withdraws. */
  requestPayout(payoutId: string, sellerId: string, amount: Kobo): boolean {
    if (this.payouts.has(payoutId)) {
      return false;
    }

    this.post({
      key: `payout:${payoutId}:requested`,
      description: `Payout ${payoutId} requested`,
      entries: [
        { account: accounts.available(sellerId), side: 'debit', amount },
        { account: accounts.pendingPayout(sellerId), side: 'credit', amount },
      ],
    });

    this.payouts.set(payoutId, { sellerId, amount, state: 'requested' });
    return true;
  }

  /**
   * Called when Flutterwave confirms the transfer reached the seller's bank. Cash leaves for the payout minus the
   * transfer fee, and the fee is kept as platform revenue.
   */
  settlePayout(payoutId: string, feeKobo = 0): boolean {
    const payout = this.requirePayout(payoutId);
    if (payout.state === 'settled') {
      return false;
    }
    if (payout.state !== 'requested') {
      throw new InvalidLedgerOperationError(`Payout ${payoutId} cannot settle from ${payout.state}`);
    }
    if (feeKobo < 0 || feeKobo >= payout.amount) {
      throw new InvalidLedgerOperationError(`Fee ${feeKobo} must be less than payout ${payoutId}`);
    }

    this.post({
      key: `payout:${payoutId}:settled`,
      description: `Payout ${payoutId} settled`,
      entries: nonZero([
        { account: accounts.pendingPayout(payout.sellerId), side: 'debit', amount: payout.amount },
        { account: accounts.cash, side: 'credit', amount: payout.amount - feeKobo },
        { account: accounts.revenue, side: 'credit', amount: feeKobo },
      ]),
    });

    payout.state = 'settled';
    return true;
  }

  /** Called when Flutterwave reports the transfer failed. The money returns to available. */
  failPayout(payoutId: string): boolean {
    const payout = this.requirePayout(payoutId);
    if (payout.state === 'failed') {
      return false;
    }
    if (payout.state !== 'requested') {
      throw new InvalidLedgerOperationError(`Payout ${payoutId} cannot fail from ${payout.state}`);
    }

    this.post({
      key: `payout:${payoutId}:failed`,
      description: `Payout ${payoutId} failed`,
      entries: [
        { account: accounts.pendingPayout(payout.sellerId), side: 'debit', amount: payout.amount },
        { account: accounts.available(payout.sellerId), side: 'credit', amount: payout.amount },
      ],
    });

    payout.state = 'failed';
    return true;
  }

  private requireOrder(orderId: string): OrderRecord {
    const order = this.orders.get(orderId);
    if (!order) {
      throw new InvalidLedgerOperationError(`Order ${orderId} has no recorded payment`);
    }
    return order;
  }

  private requirePayout(payoutId: string): PayoutRecord {
    const payout = this.payouts.get(payoutId);
    if (!payout) {
      throw new InvalidLedgerOperationError(`Payout ${payoutId} was never requested`);
    }
    return payout;
  }
}
