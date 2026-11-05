import {
  PaymentGateway,
  PaymentProviderRejectedError,
  PaymentProviderUnavailableError,
  type Bank,
  type InitializeChargeInput,
  type RefundInput,
  type RefundResult,
  type TransferInput,
  type TransferResult,
  type VerifiedCharge,
} from './payment.gateway.js';

export interface FlutterwaveOptions {
  secretKey: string;
  baseUrl: string;
}

const REQUEST_TIMEOUT_MS = 15_000;

/** Flutterwave v3 REST API. Amounts go to Flutterwave in naira (decimal), so kobo is divided by 100 here and nowhere else. */
export class FlutterwaveClient extends PaymentGateway {
  constructor(private readonly options: FlutterwaveOptions) {
    super();
  }

  override async initializeCharge(input: InitializeChargeInput): Promise<{ link: string }> {
    const data = await this.call<{ link: string }>('POST', '/payments', {
      tx_ref: input.txRef,
      amount: kobaToNaira(input.amountKobo),
      currency: 'NGN',
      redirect_url: input.redirectUrl,
      customer: { email: input.email, name: input.name, phonenumber: input.phone ?? undefined },
      customizations: { title: 'Sokoni', description: input.description },
    });
    return { link: data.link };
  }

  override async verifyCharge(providerTxId: string): Promise<VerifiedCharge> {
    const data = await this.call<{ id: number; tx_ref: string; status: string; amount: number; currency: string }>(
      'GET',
      `/transactions/${encodeURIComponent(providerTxId)}/verify`,
    );
    return {
      providerTxId: String(data.id),
      txRef: data.tx_ref,
      status: data.status,
      amountKobo: nairaToKobo(data.amount),
      currency: data.currency,
    };
  }

  override async listBanks(): Promise<Bank[]> {
    const data = await this.call<{ code: string; name: string }[]>('GET', '/banks/NG');
    return data.map((bank) => ({ code: bank.code, name: bank.name }));
  }

  override async resolveAccount(accountNumber: string, bankCode: string): Promise<string> {
    const data = await this.call<{ account_name: string }>('POST', '/accounts/resolve', {
      account_number: accountNumber,
      account_bank: bankCode,
    });
    return data.account_name;
  }

  override async createTransfer(input: TransferInput): Promise<TransferResult> {
    const data = await this.call<{ id: number; status: TransferResult['status'] }>('POST', '/transfers', {
      account_bank: input.bankCode,
      account_number: input.accountNumber,
      amount: kobaToNaira(input.amountKobo),
      narration: input.narration,
      currency: 'NGN',
      reference: input.reference,
      debit_currency: 'NGN',
    });
    return { providerTransferId: String(data.id), status: data.status };
  }

  override async refundCharge(input: RefundInput): Promise<RefundResult> {
    const data = await this.call<{ id: number; status: string }>(
      'POST',
      `/transactions/${input.providerTxId}/refund`,
      { amount: kobaToNaira(input.amountKobo) },
    );
    const done = data.status === 'completed' || data.status === 'successful';
    return { providerRefundId: String(data.id), status: done ? 'SUCCESSFUL' : 'PENDING' };
  }

  private async call<T>(method: 'GET' | 'POST', path: string, body?: unknown): Promise<T> {
    let response: Response;
    try {
      response = await fetch(`${this.options.baseUrl}${path}`, {
        method,
        headers: {
          Authorization: `Bearer ${this.options.secretKey}`,
          Accept: 'application/json',
          ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new PaymentProviderUnavailableError(`Flutterwave could not be reached: ${String(error)}`);
    }

    const envelope = (await response.json().catch(() => null)) as { status?: string; message?: string; data?: T } | null;
    if (!response.ok || envelope?.status !== 'success') {
      const message = envelope?.message ?? `Flutterwave responded with HTTP ${response.status}`;
      if (response.status >= 400 && response.status < 500) throw new PaymentProviderRejectedError(message);
      throw new PaymentProviderUnavailableError(message);
    }
    return envelope.data as T;
  }
}

export function kobaToNaira(kobo: number): number {
  return Number((kobo / 100).toFixed(2));
}

export function nairaToKobo(naira: number): number {
  return Math.round(naira * 100);
}
