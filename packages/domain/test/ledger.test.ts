import { describe, expect, it } from 'vitest';
import {
  InsufficientBalanceError,
  InvalidLedgerOperationError,
  Ledger,
  UnbalancedJournalError,
  accounts,
  quoteOrder,
  type FeeRules,
} from '../src/index.js';

const rules: FeeRules = { buyerProtectionBps: 500, sellerCommissionBps: 1000 };
const seller = 'seller_1';

// Item 1,000,000 kobo, delivery 300,000 kobo.
// Buyer pays 1,350,000 total: 1,000,000 item + 50,000 protection + 300,000 delivery.
// Seller commission 100,000, seller earns 900,000.
const quote = quoteOrder(1_000_000, 300_000, rules);

function paidLedger(orderId = 'order_1') {
  const ledger = new Ledger();
  ledger.recordPayment(orderId, seller, quote);
  return ledger;
}

describe('Ledger payment', () => {
  it('holds the seller share and records fees when payment is confirmed', () => {
    const ledger = paidLedger();

    expect(ledger.balance(accounts.cash)).toBe(quote.buyerTotal);
    expect(ledger.sellerBalances(seller)).toEqual({
      held: 1_000_000,
      available: 0,
      pendingPayout: 0,
    });
    expect(ledger.balance(accounts.revenue)).toBe(50_000);
    expect(ledger.balance(accounts.deliveryFees)).toBe(300_000);
  });

  it('ignores a repeated payment confirmation', () => {
    const ledger = paidLedger();
    expect(ledger.recordPayment('order_1', seller, quote)).toBe(false);
    expect(ledger.balance(accounts.cash)).toBe(quote.buyerTotal);
  });

  it('does not post zero-amount entries', () => {
    const free = quoteOrder(500_000, 0, rules);
    const ledger = new Ledger();
    ledger.recordPayment('order_free_delivery', seller, free);

    expect(ledger.journals[0].entries.every((e) => e.amount > 0)).toBe(true);
  });
});

describe('Ledger completion', () => {
  it('releases the seller earnings and takes commission on completion', () => {
    const ledger = paidLedger();
    ledger.recordCompletion('order_1');

    expect(ledger.sellerBalances(seller)).toEqual({
      held: 0,
      available: 900_000,
      pendingPayout: 0,
    });
    expect(ledger.balance(accounts.revenue)).toBe(50_000 + 100_000);
  });

  it('is idempotent', () => {
    const ledger = paidLedger();
    expect(ledger.recordCompletion('order_1')).toBe(true);
    expect(ledger.recordCompletion('order_1')).toBe(false);
    expect(ledger.sellerBalances(seller).available).toBe(900_000);
  });

  it('rejects completion for an order that was never paid', () => {
    const ledger = new Ledger();
    expect(() => ledger.recordCompletion('ghost')).toThrow(InvalidLedgerOperationError);
  });
});

describe('Ledger refund', () => {
  it('returns the full buyer total and clears the seller hold', () => {
    const ledger = paidLedger();
    ledger.recordRefund('order_1');

    expect(ledger.balance(accounts.cash)).toBe(0);
    expect(ledger.sellerBalances(seller).held).toBe(0);
    expect(ledger.balance(accounts.revenue)).toBe(0);
    expect(ledger.balance(accounts.deliveryFees)).toBe(0);
  });

  it('cannot refund after completion, which would double-count the seller money', () => {
    const ledger = paidLedger();
    ledger.recordCompletion('order_1');

    expect(() => ledger.recordRefund('order_1')).toThrow(InvalidLedgerOperationError);
    expect(ledger.sellerBalances(seller).available).toBe(900_000);
  });

  it('cannot complete after refund', () => {
    const ledger = paidLedger();
    ledger.recordRefund('order_1');

    expect(() => ledger.recordCompletion('order_1')).toThrow(InvalidLedgerOperationError);
  });
});

describe('Ledger payouts', () => {
  function completedLedger() {
    const ledger = paidLedger();
    ledger.recordCompletion('order_1');
    return ledger;
  }

  it('moves money from available to pending, then to cash out when settled', () => {
    const ledger = completedLedger();
    ledger.requestPayout('payout_1', seller, 500_000);

    expect(ledger.sellerBalances(seller)).toEqual({
      held: 0,
      available: 400_000,
      pendingPayout: 500_000,
    });

    ledger.settlePayout('payout_1');

    expect(ledger.sellerBalances(seller).pendingPayout).toBe(0);
    expect(ledger.balance(accounts.cash)).toBe(quote.buyerTotal - 500_000);
  });

  it('keeps the transfer fee as platform revenue when a payout settles', () => {
    const ledger = completedLedger();
    const revenueBefore = ledger.balance(accounts.revenue);
    ledger.requestPayout('payout_fee', seller, 500_000);
    ledger.settlePayout('payout_fee', 5_000);

    expect(ledger.balance(accounts.cash)).toBe(quote.buyerTotal - 495_000);
    expect(ledger.balance(accounts.revenue)).toBe(revenueBefore + 5_000);
    expect(ledger.sellerBalances(seller).pendingPayout).toBe(0);
  });

  it('refuses a transfer fee that is not smaller than the payout', () => {
    const ledger = completedLedger();
    ledger.requestPayout('payout_bad_fee', seller, 100_000);

    expect(() => ledger.settlePayout('payout_bad_fee', 100_000)).toThrow(InvalidLedgerOperationError);
  });

  it('returns money to available when a transfer fails', () => {
    const ledger = completedLedger();
    ledger.requestPayout('payout_1', seller, 500_000);
    ledger.failPayout('payout_1');

    expect(ledger.sellerBalances(seller)).toEqual({
      held: 0,
      available: 900_000,
      pendingPayout: 0,
    });
    expect(ledger.balance(accounts.cash)).toBe(quote.buyerTotal);
  });

  it('refuses a payout larger than the available balance, and changes nothing', () => {
    const ledger = completedLedger();
    const before = ledger.journals.length;

    expect(() => ledger.requestPayout('payout_big', seller, 900_001)).toThrow(
      InsufficientBalanceError,
    );
    expect(ledger.journals.length).toBe(before);
    expect(ledger.sellerBalances(seller).available).toBe(900_000);
  });

  it('refuses to pay out money that is still held for an unfinished order', () => {
    const ledger = paidLedger();

    expect(() => ledger.requestPayout('payout_early', seller, 1)).toThrow(
      InsufficientBalanceError,
    );
  });

  it('cannot settle a payout that failed, or fail a payout that settled', () => {
    const ledger = completedLedger();
    ledger.requestPayout('payout_1', seller, 100_000);
    ledger.settlePayout('payout_1');

    expect(() => ledger.failPayout('payout_1')).toThrow(InvalidLedgerOperationError);
  });

  it('ignores a duplicate payout request', () => {
    const ledger = completedLedger();
    ledger.requestPayout('payout_1', seller, 100_000);

    expect(ledger.requestPayout('payout_1', seller, 100_000)).toBe(false);
    expect(ledger.sellerBalances(seller).pendingPayout).toBe(100_000);
  });
});

describe('Ledger integrity', () => {
  it('rejects an unbalanced journal', () => {
    const ledger = new Ledger();

    expect(() =>
      ledger.post({
        key: 'bad',
        description: 'unbalanced',
        entries: [
          { account: accounts.cash, side: 'debit', amount: 100 },
          { account: accounts.revenue, side: 'credit', amount: 99 },
        ],
      }),
    ).toThrow(UnbalancedJournalError);
  });

  it('keeps total cash equal to the sum of everything it has funded', () => {
    const ledger = new Ledger();
    const a = quoteOrder(1_000_000, 300_000, rules);
    const b = quoteOrder(250_000, 80_000, rules);

    ledger.recordPayment('a', 'seller_x', a);
    ledger.recordPayment('b', 'seller_y', b);
    ledger.recordCompletion('a');
    ledger.recordRefund('b');
    ledger.requestPayout('p1', 'seller_x', 200_000);
    ledger.settlePayout('p1');

    // Cash = a's buyer total + (b refunded to zero) - the settled payout
    expect(ledger.balance(accounts.cash)).toBe(a.buyerTotal - 200_000);

    // Every journal balanced on its own, so the sum of all account nets is zero.
    const totalNet = [...ledger.journals.flatMap((j) => j.entries)].reduce(
      (sum, e) => sum + (e.side === 'credit' ? e.amount : -e.amount),
      0,
    );
    expect(totalNet).toBe(0);
  });
});
