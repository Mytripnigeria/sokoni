import { randomUUID } from 'node:crypto';

import {
  PaymentGateway,
  PaymentProviderRejectedError,
  type Bank,
  type InitializeChargeInput,
  type RefundInput,
  type RefundResult,
  type TransferInput,
  type TransferResult,
  type VerifiedCharge,
} from './payment.gateway.js';

const BANKS: Bank[] = [
  { code: '058', name: 'Guaranty Trust Bank' },
  { code: '044', name: 'Access Bank' },
  { code: '057', name: 'Zenith Bank' },
  { code: '011', name: 'First Bank of Nigeria' },
  { code: '033', name: 'United Bank For Africa' },
  { code: '999992', name: 'OPay' },
];

const MOCK_CHARGE_PREFIX = 'mock-charge-';

/**
 * DEV_MOCKS payment gateway. A mock charge id is `mock-charge-<txRef>`. Verification succeeds for any charge this
 * process started, so the real webhook path can be exercised. Transfers succeed at once. Nothing leaves the process.
 */
export class MockPaymentGateway extends PaymentGateway {
  private readonly charges = new Map<string, number>();

  override async initializeCharge(input: InitializeChargeInput): Promise<{ link: string }> {
    this.charges.set(input.txRef, input.amountKobo);
    return { link: `${input.redirectUrl}?mock=true&tx_ref=${encodeURIComponent(input.txRef)}` };
  }

  override async verifyCharge(providerTxId: string): Promise<VerifiedCharge> {
    const txRef = providerTxId.startsWith(MOCK_CHARGE_PREFIX) ? providerTxId.slice(MOCK_CHARGE_PREFIX.length) : '';
    const amountKobo = this.charges.get(txRef);
    if (amountKobo === undefined) throw new PaymentProviderRejectedError(`Unknown mock charge ${providerTxId}`);
    return { providerTxId, txRef, status: 'successful', amountKobo, currency: 'NGN' };
  }

  override async listBanks(): Promise<Bank[]> {
    return BANKS;
  }

  override async resolveAccount(accountNumber: string): Promise<string> {
    return `MOCK ACCOUNT ${accountNumber.slice(-4)}`;
  }

  override async createTransfer(_input: TransferInput): Promise<TransferResult> {
    return { providerTransferId: `mock-transfer-${randomUUID()}`, status: 'SUCCESSFUL' };
  }

  override async refundCharge(input: RefundInput): Promise<RefundResult> {
    if (!input.providerTxId.startsWith(MOCK_CHARGE_PREFIX)) {
      throw new PaymentProviderRejectedError(`Unknown mock charge ${input.providerTxId}`);
    }
    return { providerRefundId: `mock-refund-${randomUUID()}`, status: 'SUCCESSFUL' };
  }
}
