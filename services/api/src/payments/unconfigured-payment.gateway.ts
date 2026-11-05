import { PaymentGateway, PaymentProviderRejectedError } from './payment.gateway.js';

const NOT_CONFIGURED = 'Payments are not set up yet: add FLW_SECRET_KEY to the API environment to enable them.';

/**
 * Used when no Flutterwave key is set, so the API still boots. Every call is refused before it reaches a provider,
 * so no money moves and the caller sees why.
 */
export class UnconfiguredPaymentGateway extends PaymentGateway {
  override async initializeCharge(): Promise<{ link: string }> {
    throw refuse();
  }

  override async verifyCharge(): Promise<never> {
    throw refuse();
  }

  override async listBanks(): Promise<never> {
    throw refuse();
  }

  override async resolveAccount(): Promise<never> {
    throw refuse();
  }

  override async createTransfer(): Promise<never> {
    throw refuse();
  }

  override async refundCharge(): Promise<never> {
    throw refuse();
  }
}

function refuse(): PaymentProviderRejectedError {
  return new PaymentProviderRejectedError(NOT_CONFIGURED);
}
