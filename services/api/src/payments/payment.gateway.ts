export interface InitializeChargeInput {
  txRef: string;
  amountKobo: number;
  email: string;
  name: string;
  phone: string | null;
  redirectUrl: string;
  description: string;
}

export interface VerifiedCharge {
  providerTxId: string;
  txRef: string;
  status: 'successful' | 'failed' | 'pending' | string;
  amountKobo: number;
  currency: string;
}

export interface Bank {
  code: string;
  name: string;
}

export interface TransferInput {
  reference: string;
  amountKobo: number;
  bankCode: string;
  accountNumber: string;
  accountName: string;
  narration: string;
}

export interface RefundInput {
  providerTxId: string;
  /** Our reference. The provider uses it to show the same refund twice without paying twice. */
  reference: string;
  amountKobo: number;
}

export interface RefundResult {
  providerRefundId: string;
  status: 'SUCCESSFUL' | 'PENDING';
}

export interface TransferResult {
  providerTransferId: string;
  status: 'SUCCESSFUL' | 'PENDING' | 'FAILED' | 'NEW';
}

/** Money movement with a payment provider. Flutterwave is the real one; a mock covers DEV_MOCKS. */
export abstract class PaymentGateway {
  /** Creates a hosted checkout and returns the link the buyer pays on. */
  abstract initializeCharge(input: InitializeChargeInput): Promise<{ link: string }>;
  /** Asks the provider for the truth about a charge. Never trust a webhook body without this. */
  abstract verifyCharge(providerTxId: string): Promise<VerifiedCharge>;
  abstract listBanks(): Promise<Bank[]>;
  abstract resolveAccount(accountNumber: string, bankCode: string): Promise<string>;
  abstract createTransfer(input: TransferInput): Promise<TransferResult>;
  /** Sends money back to the buyer's card or account for a successful charge. Partial amounts are allowed. */
  abstract refundCharge(input: RefundInput): Promise<RefundResult>;
}

/** The provider rejected the request (4xx). Retrying the same request will not help. */
export class PaymentProviderRejectedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentProviderRejectedError';
  }
}

/** The provider could not be reached, or failed on its side (5xx or timeout). The outcome may be unknown. */
export class PaymentProviderUnavailableError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'PaymentProviderUnavailableError';
  }
}
