import { timingSafeEqual } from 'node:crypto';

import { Inject, Injectable, Logger } from '@nestjs/common';

import { APP_CONFIG } from '../config/config.module.js';
import type { AppConfig } from '../config/config.js';
import { PaymentsService } from '../payments/payments.service.js';
import { PayoutsService } from '../payouts/payouts.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

interface FlutterwaveEvent {
  event?: string;
  data?: {
    id?: number | string;
    tx_ref?: string;
    reference?: string;
    status?: string;
  };
}

const PROVIDER = 'FLUTTERWAVE';

@Injectable()
export class WebhooksService {
  private readonly logger = new Logger(WebhooksService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly payments: PaymentsService,
    private readonly payouts: PayoutsService,
    @Inject(APP_CONFIG) private readonly config: AppConfig,
  ) {}

  signatureValid(signature: string | undefined): boolean {
    const secret = this.config.flutterwave.webhookSecret;
    if (!secret || !signature) return false;
    const expected = Buffer.from(secret);
    const given = Buffer.from(signature);
    return expected.length === given.length && timingSafeEqual(expected, given);
  }

  async handleFlutterwave(body: unknown): Promise<void> {
    const event = body as FlutterwaveEvent;
    const data = event.data;
    if (!data?.id) return;

    if (event.event === 'charge.completed') {
      await this.handleCharge(event, String(data.id), data.tx_ref);
    } else if (event.event === 'transfer.completed') {
      await this.handleTransfer(event, String(data.id), data.reference, data.status);
    } else {
      this.logger.debug(`Ignoring Flutterwave event ${event.event}`);
    }
  }

  /**
   * The webhook is only a prompt. We ask Flutterwave to verify the charge before we mark the order paid, so a forged
   * or replayed body cannot create a payment.
   */
  private async handleCharge(event: FlutterwaveEvent, providerTxId: string, txRef: string | undefined): Promise<void> {
    if (!txRef) return;
    const eventId = `charge:${providerTxId}`;
    if (!(await this.beginEvent(eventId, 'charge.completed', event))) return;

    const verified = await this.payments.verifyWithProvider(providerTxId, txRef);
    if (verified) {
      await this.payments.confirmProviderCharge(verified, event);
    } else {
      this.logger.warn(`Charge ${providerTxId} for ${txRef} did not verify as successful`);
    }
    await this.finishEvent(eventId);
  }

  private async handleTransfer(
    event: FlutterwaveEvent,
    providerTransferId: string,
    reference: string | undefined,
    status: string | undefined,
  ): Promise<void> {
    if (!reference) return;
    const eventId = `transfer:${providerTransferId}:${status}`;
    if (!(await this.beginEvent(eventId, 'transfer.completed', event))) return;

    if (status === 'SUCCESSFUL') {
      await this.payouts.applyTransferOutcome(reference, providerTransferId, 'SUCCESSFUL');
    } else if (status === 'FAILED') {
      await this.payouts.applyTransferOutcome(reference, providerTransferId, 'FAILED', 'Bank rejected the transfer');
    }
    await this.finishEvent(eventId);
  }

  /**
   * Stores each webhook once. Returns false when it was already processed. A row that was stored but never marked
   * processed (the first attempt crashed) is handled again, which is safe because every money step is idempotent.
   */
  private async beginEvent(eventId: string, type: string, payload: unknown): Promise<boolean> {
    const existing = await this.prisma.webhookEvent.findUnique({
      where: { provider_eventId: { provider: PROVIDER, eventId } },
    });
    if (existing?.processedAt) return false;
    if (!existing) {
      await this.prisma.webhookEvent.create({
        data: { provider: PROVIDER, eventId, type, payload: payload as object },
      });
    }
    return true;
  }

  private async finishEvent(eventId: string): Promise<void> {
    await this.prisma.webhookEvent.update({
      where: { provider_eventId: { provider: PROVIDER, eventId } },
      data: { processedAt: new Date() },
    });
  }
}
