import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Payout, SellerBankAccount } from '@prisma/client';

import { FIELD_CIPHER } from '../crypto/crypto.module.js';
import type { FieldCipher } from '../crypto/field-cipher.js';
import { LedgerService } from '../ledger/ledger.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { lockUser } from '../orders/order-transitions.js';
import { currentPlatformRules } from '../orders/fee-rules.js';
import {
  PaymentGateway,
  PaymentProviderRejectedError,
  PaymentProviderUnavailableError,
  type Bank,
} from '../payments/payment.gateway.js';
import type { AddBankAccountDto, RequestPayoutDto } from './payouts.dto.js';

/** Smallest withdrawal, in kobo (₦1,000). */
export const MINIMUM_PAYOUT_KOBO = 100_000;
/** Taken from every withdrawal, in kobo (₦50). */
export const TRANSFER_FEE_KOBO = 5_000;
const MAX_BANK_ACCOUNTS = 5;
const BANK_LIST_TTL_MS = 24 * 60 * 60 * 1000;

export interface BankAccountView {
  id: string;
  bankCode: string;
  bankName: string;
  accountLast4: string;
  accountName: string;
}

export interface WalletView {
  availableKobo: number;
  heldKobo: number;
  pendingPayoutKobo: number;
  minimumPayoutKobo: number;
  transferFeeKobo: number;
}

export interface PayoutView {
  id: string;
  amountKobo: number;
  status: string;
  bankName: string;
  accountLast4: string;
  failureReason: string | null;
  createdAt: string;
}

@Injectable()
export class PayoutsService {
  private readonly logger = new Logger(PayoutsService.name);
  private bankCache: { at: number; banks: Bank[] } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: PaymentGateway,
    private readonly ledger: LedgerService,
    @Inject(FIELD_CIPHER) private readonly cipher: FieldCipher,
  ) {}

  async listBanks(): Promise<Bank[]> {
    if (this.bankCache && Date.now() - this.bankCache.at < BANK_LIST_TTL_MS) return this.bankCache.banks;
    const banks = await this.gateway.listBanks();
    this.bankCache = { at: Date.now(), banks };
    return banks;
  }

  async addBankAccount(userId: string, input: AddBankAccountDto): Promise<BankAccountView> {
    const count = await this.prisma.sellerBankAccount.count({ where: { userId } });
    if (count >= MAX_BANK_ACCOUNTS) throw new ConflictException(`You can save up to ${MAX_BANK_ACCOUNTS} bank accounts`);

    const bank = (await this.listBanks()).find((b) => b.code === input.bankCode);
    if (!bank) throw new UnprocessableEntityException('Choose a bank from the list');

    const accountName = await this.resolveAccount(input.accountNumber, input.bankCode);
    const account = await this.prisma.sellerBankAccount.create({
      data: {
        userId,
        bankCode: bank.code,
        bankName: bank.name,
        accountNumberEnc: this.cipher.encrypt(input.accountNumber),
        accountLast4: input.accountNumber.slice(-4),
        accountName,
      },
    });
    return toBankAccountView(account);
  }

  async listBankAccounts(userId: string): Promise<BankAccountView[]> {
    const accounts = await this.prisma.sellerBankAccount.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
    });
    return accounts.map(toBankAccountView);
  }

  async removeBankAccount(userId: string, accountId: string): Promise<void> {
    const account = await this.prisma.sellerBankAccount.findUnique({ where: { id: accountId } });
    if (!account || account.userId !== userId) throw new NotFoundException('Bank account not found');
    await this.prisma.sellerBankAccount.delete({ where: { id: accountId } });
  }

  async wallet(userId: string): Promise<WalletView> {
    const balances = await this.prisma.$transaction((tx) => this.ledger.sellerBalances(tx, userId));
    return {
      availableKobo: balances.available,
      heldKobo: balances.held,
      pendingPayoutKobo: balances.pendingPayout,
      minimumPayoutKobo: (await currentPlatformRules(this.prisma)).minimumPayoutKobo,
      transferFeeKobo: TRANSFER_FEE_KOBO,
    };
  }

  /**
   * Withdraws to a saved bank account. Money leaves available balance straight away, so a second request cannot
   * spend it twice. The transfer then settles the payout, or fails it and returns the money.
   */
  async requestPayout(userId: string, input: RequestPayoutDto): Promise<PayoutView> {
    const rules = await currentPlatformRules(this.prisma);
    if (input.amountKobo < rules.minimumPayoutKobo) {
      throw new BadRequestException(`The minimum withdrawal is ₦${Math.round(rules.minimumPayoutKobo / 100).toLocaleString('en-NG')}`);
    }
    const account = await this.prisma.sellerBankAccount.findUnique({ where: { id: input.bankAccountId } });
    if (!account || account.userId !== userId) throw new NotFoundException('Bank account not found');

    const payout = await this.prisma.$transaction(async (tx) => {
      await lockUser(tx, userId);
      const balances = await this.ledger.sellerBalances(tx, userId);
      if (input.amountKobo > balances.available) {
        throw new UnprocessableEntityException('That is more than your available balance');
      }

      const created = await tx.payout.create({
        data: {
          sellerId: userId,
          bankAccountId: account.id,
          reference: `PO-${randomUUID()}`,
          amountKobo: BigInt(input.amountKobo),
          bankCode: account.bankCode,
          bankName: account.bankName,
          accountNumberEnc: account.accountNumberEnc,
          accountLast4: account.accountLast4,
          accountName: account.accountName,
        },
      });
      await this.ledger.requestPayout(tx, created.id, userId, input.amountKobo);
      return created;
    });

    // The bank transfer is sent when staff approve the payout. See approve().
    return toPayoutView(payout);
  }

  /** Staff approve a requested withdrawal. Only now is the bank transfer sent. The outcome comes from the provider. */
  async approve(payoutId: string): Promise<PayoutView> {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Payout not found');
    if (payout.status !== 'REQUESTED') throw new ConflictException('Only a requested payout can be approved');
    if (payout.providerTransferId) {
      throw new ConflictException('This transfer has already been sent. Wait for the bank to confirm it.');
    }
    await this.sendTransfer(payout);
    return toPayoutView(await this.prisma.payout.findUniqueOrThrow({ where: { id: payoutId } }));
  }

  /** Staff refuse a requested withdrawal before it is sent. The money goes back to the seller's available balance. */
  async reject(payoutId: string, reason: string): Promise<void> {
    const payout = await this.prisma.payout.findUnique({ where: { id: payoutId } });
    if (!payout) throw new NotFoundException('Payout not found');
    if (payout.status !== 'REQUESTED' || payout.providerTransferId) {
      throw new ConflictException('This payout can no longer be rejected');
    }
    await this.fail(payout.id, reason);
  }

  async listPayouts(userId: string): Promise<PayoutView[]> {
    const payouts = await this.prisma.payout.findMany({ where: { sellerId: userId }, orderBy: { createdAt: 'desc' } });
    return payouts.map(toPayoutView);
  }

  /** Called by the webhook when Flutterwave reports a transfer outcome. Idempotent per payout. */
  async applyTransferOutcome(reference: string, providerTransferId: string, status: 'SUCCESSFUL' | 'FAILED', reason?: string) {
    const payout = await this.prisma.payout.findUnique({ where: { reference } });
    if (!payout) {
      this.logger.warn(`Transfer webhook for unknown payout reference ${reference}`);
      return;
    }
    if (status === 'SUCCESSFUL') await this.settle(payout.id, providerTransferId);
    else await this.fail(payout.id, reason ?? 'Transfer failed');
  }

  private async sendTransfer(payout: Payout): Promise<void> {
    const amountKobo = Number(payout.amountKobo);
    try {
      const result = await this.gateway.createTransfer({
        reference: payout.reference,
        amountKobo: amountKobo - TRANSFER_FEE_KOBO,
        bankCode: payout.bankCode,
        accountNumber: this.cipher.decrypt(payout.accountNumberEnc),
        accountName: payout.accountName,
        narration: 'Sokoni payout',
      });
      await this.prisma.payout.update({
        where: { id: payout.id },
        data: { providerTransferId: result.providerTransferId },
      });
      if (result.status === 'SUCCESSFUL') await this.settle(payout.id, result.providerTransferId);
      else if (result.status === 'FAILED') await this.fail(payout.id, 'Bank rejected the transfer');
      // NEW or PENDING: the webhook settles or fails it later.
    } catch (error) {
      if (error instanceof PaymentProviderRejectedError) {
        await this.fail(payout.id, error.message);
        return;
      }
      // Unknown outcome. Leave the payout REQUESTED so the webhook can settle it. Retrying could send money twice.
      if (error instanceof PaymentProviderUnavailableError) {
        this.logger.error(`Transfer ${payout.reference} outcome unknown: ${error.message}`);
        return;
      }
      throw error;
    }
  }

  private async settle(payoutId: string, providerTransferId: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const payout = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });
      await lockUser(tx, payout.sellerId);
      // Webhooks can repeat, and a payout that already ended must not be settled or failed again.
      if (payout.status !== 'REQUESTED') return;
      await this.ledger.settlePayout(tx, payout.id, payout.sellerId, Number(payout.amountKobo), TRANSFER_FEE_KOBO);
      await tx.payout.update({
        where: { id: payout.id },
        data: { status: 'SETTLED', providerTransferId },
      });
    });
  }

  private async fail(payoutId: string, reason: string): Promise<void> {
    await this.prisma.$transaction(async (tx) => {
      const payout = await tx.payout.findUniqueOrThrow({ where: { id: payoutId } });
      await lockUser(tx, payout.sellerId);
      if (payout.status !== 'REQUESTED') return;
      await this.ledger.failPayout(tx, payout.id, payout.sellerId, Number(payout.amountKobo));
      await tx.payout.update({
        where: { id: payout.id },
        data: { status: 'FAILED', failureReason: reason },
      });
    });
  }

  private async resolveAccount(accountNumber: string, bankCode: string): Promise<string> {
    try {
      return await this.gateway.resolveAccount(accountNumber, bankCode);
    } catch (error) {
      if (error instanceof PaymentProviderRejectedError) {
        throw new UnprocessableEntityException('We could not find that account. Check the number and bank.');
      }
      throw error;
    }
  }
}

export function toBankAccountView(account: SellerBankAccount): BankAccountView {
  return {
    id: account.id,
    bankCode: account.bankCode,
    bankName: account.bankName,
    accountLast4: account.accountLast4,
    accountName: account.accountName,
  };
}

export function toPayoutView(payout: Payout): PayoutView {
  return {
    id: payout.id,
    amountKobo: Number(payout.amountKobo),
    status: payout.status,
    bankName: payout.bankName,
    accountLast4: payout.accountLast4,
    failureReason: payout.failureReason,
    createdAt: payout.createdAt.toISOString(),
  };
}
