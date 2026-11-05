import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  InsufficientBalanceError,
  UnbalancedJournalError,
  accounts,
  assertPositiveKobo,
  type Journal,
  type OrderQuote,
} from '@sokoni/domain';

/**
 * Database-backed double-entry ledger. It follows the same rules as the in-memory `Ledger` in packages/domain:
 * each journal is balanced, posted at most once (keyed), and cannot overdraw an account.
 *
 * Every method takes the caller's transaction. The caller locks the row that serialises the money movement
 * (the order for payments and completion, the seller for payouts) before calling in.
 */
@Injectable()
export class LedgerService {
  /** Returns false if a journal with this key was already posted. */
  async post(tx: Prisma.TransactionClient, journal: Journal): Promise<boolean> {
    const existing = await tx.ledgerJournal.findUnique({ where: { key: journal.key }, select: { id: true } });
    if (existing) return false;

    const entries = journal.entries.filter((entry) => entry.amount > 0);
    let debits = 0;
    let credits = 0;
    for (const entry of entries) {
      assertPositiveKobo(entry.amount, `entry on ${entry.account}`);
      if (entry.side === 'debit') debits += entry.amount;
      else credits += entry.amount;
    }
    if (debits !== credits) throw new UnbalancedJournalError(journal.key);

    const touched = [...new Set(entries.map((entry) => entry.account))];
    const before = await this.netByAccount(tx, touched);
    const after = new Map(before);
    for (const entry of entries) {
      after.set(entry.account, (after.get(entry.account) ?? 0) + (entry.side === 'credit' ? entry.amount : -entry.amount));
    }
    for (const account of touched) {
      const balance = balanceOf(account, after.get(account) ?? 0);
      if (balance < 0) {
        const outflow = entries
          .filter((e) => e.account === account && e.side !== normalSide(account))
          .reduce((sum, e) => sum + e.amount, 0);
        throw new InsufficientBalanceError(account, balanceOf(account, before.get(account) ?? 0), outflow);
      }
    }

    await tx.ledgerJournal.create({
      data: {
        key: journal.key,
        description: journal.description,
        entries: {
          create: entries.map((entry) => ({
            account: entry.account,
            side: entry.side === 'debit' ? 'DEBIT' : 'CREDIT',
            amountKobo: BigInt(entry.amount),
          })),
        },
      },
    });
    return true;
  }

  async sellerBalances(tx: Prisma.TransactionClient, sellerId: string) {
    const names = [accounts.held(sellerId), accounts.available(sellerId), accounts.pendingPayout(sellerId), accounts.pendingRelease(sellerId)];
    const net = await this.netByAccount(tx, names);
    return {
      // Money still in its payout hold counts as held, same as money for an order that has not completed.
      held: balanceOf(names[0]!, net.get(names[0]!) ?? 0) + balanceOf(names[3]!, net.get(names[3]!) ?? 0),
      available: balanceOf(names[1]!, net.get(names[1]!) ?? 0),
      pendingPayout: balanceOf(names[2]!, net.get(names[2]!) ?? 0),
    };
  }

  /** Buyer money lands in platform cash. The item price is held for the seller until the order completes. */
  recordPayment(tx: Prisma.TransactionClient, orderId: string, sellerId: string, quote: OrderQuote) {
    return this.post(tx, {
      key: `order:${orderId}:payment`,
      description: `Payment for order ${orderId}`,
      entries: [
        { account: accounts.cash, side: 'debit', amount: quote.buyerTotal },
        { account: accounts.held(sellerId), side: 'credit', amount: quote.itemPrice },
        { account: accounts.revenue, side: 'credit', amount: quote.buyerProtectionFee },
        { account: accounts.deliveryFees, side: 'credit', amount: quote.deliveryFee },
      ],
    });
  }

  /**
   * The order is complete. The item price leaves the seller's held balance. Their earnings wait in pending release
   * until the payout hold has passed, then `releaseEarnings` makes them available. Commission goes to revenue now.
   */
  recordCompletion(tx: Prisma.TransactionClient, orderId: string, sellerId: string, quote: OrderQuote) {
    return this.post(tx, {
      key: `order:${orderId}:completed`,
      description: `Order ${orderId} completed`,
      entries: [
        { account: accounts.held(sellerId), side: 'debit', amount: quote.itemPrice },
        { account: accounts.pendingRelease(sellerId), side: 'credit', amount: quote.sellerEarnings },
        { account: accounts.revenue, side: 'credit', amount: quote.sellerCommission },
      ],
    });
  }

  /** The payout hold has passed. Seller earnings become available to withdraw. Posted once per order. */
  releaseEarnings(tx: Prisma.TransactionClient, orderId: string, sellerId: string, amountKobo: number) {
    return this.post(tx, {
      key: `order:${orderId}:released`,
      description: `Earnings for order ${orderId} released`,
      entries: [
        { account: accounts.pendingRelease(sellerId), side: 'debit', amount: amountKobo },
        { account: accounts.available(sellerId), side: 'credit', amount: amountKobo },
      ],
    });
  }

  /**
   * A full refund before completion. Money goes back from the platform's cash to the buyer. The seller's held item
   * price and the fees Sokoni collected are reversed.
   */
  recordRefund(tx: Prisma.TransactionClient, orderId: string, sellerId: string, quote: OrderQuote) {
    return this.post(tx, {
      key: `order:${orderId}:refunded`,
      description: `Order ${orderId} refunded`,
      entries: [
        { account: accounts.held(sellerId), side: 'debit', amount: quote.itemPrice },
        { account: accounts.revenue, side: 'debit', amount: quote.buyerProtectionFee },
        { account: accounts.deliveryFees, side: 'debit', amount: quote.deliveryFee },
        { account: accounts.cash, side: 'credit', amount: quote.buyerTotal },
      ],
    });
  }

  /** A partial refund after a dispute ruled for the buyer. It comes out of the seller's available earnings. */
  recordSellerRefund(tx: Prisma.TransactionClient, disputeId: string, sellerId: string, amountKobo: number) {
    return this.post(tx, {
      key: `dispute:${disputeId}:seller_refund`,
      description: `Partial refund for dispute ${disputeId}`,
      entries: [
        { account: accounts.available(sellerId), side: 'debit', amount: amountKobo },
        { account: accounts.cash, side: 'credit', amount: amountKobo },
      ],
    });
  }

  /** A withdrawal moves money from available to pending. The bank transfer then settles or fails it. */
  requestPayout(tx: Prisma.TransactionClient, payoutId: string, sellerId: string, amountKobo: number) {
    return this.post(tx, {
      key: `payout:${payoutId}:requested`,
      description: `Payout ${payoutId} requested`,
      entries: [
        { account: accounts.available(sellerId), side: 'debit', amount: amountKobo },
        { account: accounts.pendingPayout(sellerId), side: 'credit', amount: amountKobo },
      ],
    });
  }

  /**
   * The transfer reached the seller's bank. Cash leaves for the net amount. The transfer fee stays with Sokoni.
   */
  settlePayout(tx: Prisma.TransactionClient, payoutId: string, sellerId: string, amountKobo: number, feeKobo: number) {
    if (feeKobo < 0 || feeKobo >= amountKobo) throw new RangeError(`Fee ${feeKobo} must be less than the payout`);
    return this.post(tx, {
      key: `payout:${payoutId}:settled`,
      description: `Payout ${payoutId} settled`,
      entries: [
        { account: accounts.pendingPayout(sellerId), side: 'debit', amount: amountKobo },
        { account: accounts.cash, side: 'credit', amount: amountKobo - feeKobo },
        { account: accounts.revenue, side: 'credit', amount: feeKobo },
      ],
    });
  }

  /** The transfer failed. The money goes back to the seller's available balance. */
  failPayout(tx: Prisma.TransactionClient, payoutId: string, sellerId: string, amountKobo: number) {
    return this.post(tx, {
      key: `payout:${payoutId}:failed`,
      description: `Payout ${payoutId} failed`,
      entries: [
        { account: accounts.pendingPayout(sellerId), side: 'debit', amount: amountKobo },
        { account: accounts.available(sellerId), side: 'credit', amount: amountKobo },
      ],
    });
  }

  /** Net movement per account: credits minus debits. Accounts with no entries are absent from the map. */
  private async netByAccount(tx: Prisma.TransactionClient, names: string[]): Promise<Map<string, number>> {
    const net = new Map<string, number>();
    if (names.length === 0) return net;
    const rows = await tx.ledgerEntry.groupBy({
      by: ['account', 'side'],
      where: { account: { in: names } },
      _sum: { amountKobo: true },
    });
    for (const row of rows) {
      const amount = Number(row._sum.amountKobo ?? 0n);
      const delta = row.side === 'CREDIT' ? amount : -amount;
      net.set(row.account, (net.get(row.account) ?? 0) + delta);
    }
    return net;
  }
}

/** Cash is an asset, so it is debit-normal. Every other account here is a balance we owe, so it is credit-normal. */
function normalSide(account: string): 'debit' | 'credit' {
  return account === accounts.cash ? 'debit' : 'credit';
}

/** `0 - net` rather than `-net`, so an empty account reads as 0 and not -0. */
function balanceOf(account: string, net: number): number {
  return normalSide(account) === 'debit' ? 0 - net : net;
}
