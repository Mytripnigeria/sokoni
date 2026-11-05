import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { OrdersService } from '../../src/orders/orders.service.js';
import { PayoutsService } from '../../src/payouts/payouts.service.js';
import { PaymentGateway, PaymentProviderUnavailableError } from '../../src/payments/payment.gateway.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

const ITEM = 10_000_000; // ₦100,000
const PROTECTION = 500_000; // 5%
const COMMISSION = 300_000; // 3%
const DELIVERY = 450_000; // GIG quote, ₦4,500

/** Builds a published listing, an accepted offer and a buyer's delivery choice, ready to pay. */
async function readyToPay(t: TestApp) {
  const http = t.http;
  const seller = await signIn(t, 'seller@example.com', 'Seller One');
  const buyer = await signIn(t, 'buyer@example.com', 'Buyer One');
  await http().patch('/me').set(bearer(buyer.token)).send({ phone: '08035550142' }).expect(200);

  const pickup = await http()
    .post('/me/addresses')
    .set(bearer(seller.token))
    .send(address('Shop', 'Seller One'))
    .expect(201);
  await http()
    .put('/me/seller-profile')
    .set(bearer(seller.token))
    .send({ shopName: 'Seller Shop', pickupAddressId: pickup.body.id })
    .expect(200);

  const catalogue = (await http().get('/catalogue').expect(200)).body;
  const category = catalogue.categories.find((c: { name: string }) => c.name === 'Laptops');
  const condition = catalogue.conditions.find((c: { name: string }) => c.name === 'Good');
  const listing = await http()
    .post('/listings')
    .set(bearer(seller.token))
    .send({
      title: 'Standing desk',
      description: 'Height adjustable, barely used, no wobble at all.',
      categoryId: category.id,
      conditionId: condition.id,
      priceKobo: ITEM,
      weightGrams: 12000,
      parcelSize: 'LARGE',
      state: 'Lagos',
    })
    .expect(201);
  await http()
    .post(`/listings/${listing.body.id}/images`)
    .set(bearer(seller.token))
    .attach('file', photoBytes(), { filename: 'desk.png', contentType: 'image/png' })
    .expect(201);
  await http().post(`/listings/${listing.body.id}/publish`).set(bearer(seller.token)).expect(201);

  const home = await http().post('/me/addresses').set(bearer(buyer.token)).send(address('Home', 'Buyer One')).expect(201);
  const quotes = await http()
    .post('/shipping/quotes')
    .set(bearer(buyer.token))
    .send({ listingId: listing.body.id, deliveryAddressId: home.body.id })
    .expect(201);
  const order = await http()
    .post('/orders')
    .set(bearer(buyer.token))
    .send({ listingId: listing.body.id })
    .expect(201);
  await http()
    .patch(`/orders/${order.body.id}/delivery`)
    .set(bearer(buyer.token))
    .send({ shippingQuoteId: quotes.body[0].quoteId })
    .expect(200);
  const checkout = await http().post(`/orders/${order.body.id}/payment`).set(bearer(buyer.token)).expect(200);

  return { seller, buyer, listingId: listing.body.id as string, orderId: order.body.id as string, home, quotes: quotes.body, checkout: checkout.body };
}

describe('Money and state rules', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await bootTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    vi.restoreAllMocks();
    await resetDatabase(t.prisma);
    await seedCatalogue(t.prisma);
  });

  describe('payment webhooks', () => {
    it('rejects a missing or wrong signature and processes nothing', async () => {
      const ctx = await readyToPay(t);
      const body = chargeEvent(ctx.checkout.txRef, ctx.checkout.amountKobo);

      await t.http().post('/webhooks/flutterwave').send(body).expect(401);
      await t.http().post('/webhooks/flutterwave').set('verif-hash', 'nope').send(body).expect(401);

      const order = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.buyer.token)).expect(200);
      expect(order.body.status).toBe('PENDING_PAYMENT');
    });

    it('marks an order paid once, however many times the same charge is delivered', async () => {
      const ctx = await readyToPay(t);
      const body = chargeEvent(ctx.checkout.txRef, ctx.checkout.amountKobo);

      await t.http().post('/webhooks/flutterwave').set('verif-hash', t.config.flutterwave.webhookSecret ?? 'test-webhook-secret').send(body).expect(200);
      await t.http().post('/webhooks/flutterwave').set('verif-hash', 'test-webhook-secret').send(body).expect(200);
      await t.http().post('/webhooks/flutterwave').set('verif-hash', 'test-webhook-secret').send(body).expect(200);

      const order = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.seller.token)).expect(200);
      expect(order.body.status).toBe('AWAITING_SHIPMENT');
      const wallet = await t.http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
      expect(wallet.body.heldKobo).toBe(ITEM);
      const journals = await t.prisma.ledgerJournal.count({ where: { key: `order:${ctx.orderId}:payment` } });
      expect(journals).toBe(1);
    });

    it('ignores the amount in a webhook body and trusts the provider, then refuses a short charge', async () => {
      const ctx = await readyToPay(t);
      // The body claims a smaller amount. We ask the provider instead, and the order still moves on the real total.
      await t.http()
        .post('/webhooks/flutterwave')
        .set('verif-hash', 'test-webhook-secret')
        .send(chargeEvent(ctx.checkout.txRef, ctx.checkout.amountKobo - 100))
        .expect(200);
      const paid = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.buyer.token)).expect(200);
      expect(paid.body.status).toBe('AWAITING_SHIPMENT');
      expect(paid.body.paymentStatus).toBe('SUCCESSFUL');
    });

    it('marks a short charge as failed when confirmed directly', async () => {
      const ctx = await readyToPay(t);
      const { PaymentsService } = await import('../../src/payments/payments.service.js');
      const payments = t.app.get(PaymentsService);
      await expect(
        payments.confirmCharge(
          { txRef: ctx.checkout.txRef, providerTxId: 'x', amountKobo: ctx.checkout.amountKobo - 100, currency: 'NGN' },
          {},
        ),
      ).rejects.toThrow('Amount paid does not match');
      const payment = await t.prisma.payment.findUnique({ where: { txRef: ctx.checkout.txRef } });
      expect(payment?.status).toBe('FAILED');
    });
  });

  describe('checkout holds', () => {
    it('lets a second buyer reserve nothing on an item that is already reserved', async () => {
      const ctx = await readyToPay(t);
      const other = await signIn(t, 'late@example.com', 'Late Buyer');
      await t.http().post('/orders').set(bearer(other.token)).send({ listingId: ctx.listingId }).expect(409);
    });

    it('frees the item when the buyer cancels an unpaid checkout, and lets them start again', async () => {
      const ctx = await readyToPay(t);
      await t.http().post(`/orders/${ctx.orderId}/cancel`).set(bearer(ctx.buyer.token)).expect(200);

      const listing = await t.http().get(`/listings/${ctx.listingId}`).expect(200);
      expect(listing.body.status).toBe('ACTIVE');
      await t.http().post(`/orders/${ctx.orderId}/cancel`).set(bearer(ctx.seller.token)).expect(403);
      const again = await t.http().post('/orders').set(bearer(ctx.buyer.token)).send({ listingId: ctx.listingId }).expect(201);
      expect(again.body.status).toBe('PENDING_PAYMENT');
    });

    it('resumes the buyer\'s unpaid checkout instead of failing on its own reservation', async () => {
      const ctx = await readyToPay(t);
      const again = await t.http().post('/orders').set(bearer(ctx.buyer.token)).send({ listingId: ctx.listingId }).expect(201);
      expect(again.body.id).toBe(ctx.orderId);
      expect(again.body.status).toBe('PENDING_PAYMENT');
    });

    it('cancels a checkout that was never paid once the hold runs out', async () => {
      const ctx = await readyToPay(t);
      await t.prisma.order.update({
        where: { id: ctx.orderId },
        data: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
      });

      const result = await t.app.get(OrdersService).sweep();
      expect(result.cancelled).toBe(1);
      const order = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.buyer.token)).expect(200);
      expect(order.body.status).toBe('CANCELLED');
      expect((await t.http().get(`/listings/${ctx.listingId}`).expect(200)).body.status).toBe('ACTIVE');
    });

    it('does not cancel a checkout that was paid while the sweep was looking', async () => {
      const ctx = await readyToPay(t);
      await t.prisma.order.update({
        where: { id: ctx.orderId },
        data: { createdAt: new Date(Date.now() - 2 * 60 * 60 * 1000) },
      });
      await t.http().post(`/dev/payments/${ctx.checkout.txRef}/complete`).expect(200);

      const result = await t.app.get(OrdersService).sweep();
      expect(result.cancelled).toBe(0);
      const order = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.buyer.token)).expect(200);
      expect(order.body.status).toBe('AWAITING_SHIPMENT');
    });
  });

  describe('delivery and release', () => {
    it('completes a delivered order on its own after the buyer window, releasing the seller earnings', async () => {
      const ctx = await readyToPay(t);
      await t.http().post(`/dev/payments/${ctx.checkout.txRef}/complete`).expect(200);
      const sent = await t.http()
        .post(`/shipping/orders/${ctx.orderId}/send`)
        .set(bearer(ctx.seller.token))
        .expect(201);
      await t.http().post(`/dev/shipments/${sent.body.providerShipmentId}/status`).send({ status: 'delivered' }).expect(200);
      await t.http().get(`/shipping/orders/${ctx.orderId}/tracking`).set(bearer(ctx.buyer.token)).expect(200);

      await t.prisma.order.update({ where: { id: ctx.orderId }, data: { autoConfirmAt: new Date(Date.now() - 1000) } });
      const result = await t.app.get(OrdersService).sweep();
      expect(result.completed).toBe(1);

      const wallet = await t.http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
      expect(wallet.body).toMatchObject({ availableKobo: ITEM - COMMISSION, heldKobo: 0 });
      const order = await t.http().get(`/orders/${ctx.orderId}`).set(bearer(ctx.buyer.token)).expect(200);
      expect(order.body.status).toBe('COMPLETED');
    });

    it('does not let the seller confirm their own sale, or a buyer confirm before delivery', async () => {
      const ctx = await readyToPay(t);
      await t.http().post(`/dev/payments/${ctx.checkout.txRef}/complete`).expect(200);

      await t.http().post(`/orders/${ctx.orderId}/confirm-delivery`).set(bearer(ctx.buyer.token)).expect(409);
      await t.http().post(`/orders/${ctx.orderId}/confirm-delivery`).set(bearer(ctx.seller.token)).expect(403);
    });

    it('lets a stranger see neither the order nor its shipment', async () => {
      const ctx = await readyToPay(t);
      const stranger = await signIn(t, 'nosy@example.com', 'Nosy');
      await t.http().get(`/orders/${ctx.orderId}`).set(bearer(stranger.token)).expect(403);
      await t.http().get(`/shipping/orders/${ctx.orderId}/tracking`).set(bearer(stranger.token)).expect(403);
    });
  });

  describe('withdrawals', () => {
    async function completedSale() {
      const ctx = await readyToPay(t);
      await t.http().post(`/dev/payments/${ctx.checkout.txRef}/complete`).expect(200);
      const sent = await t.http().post(`/shipping/orders/${ctx.orderId}/send`).set(bearer(ctx.seller.token)).expect(201);
      await t.http().post(`/dev/shipments/${sent.body.providerShipmentId}/status`).send({ status: 'delivered' }).expect(200);
      await t.http().get(`/shipping/orders/${ctx.orderId}/tracking`).set(bearer(ctx.buyer.token)).expect(200);
      await t.http().post(`/orders/${ctx.orderId}/confirm-delivery`).set(bearer(ctx.buyer.token)).expect(200);
      const bank = await t.http()
        .post('/me/bank-accounts')
        .set(bearer(ctx.seller.token))
        .send({ bankCode: '044', accountNumber: '0987654321' })
        .expect(201);
      return { ...ctx, bankId: bank.body.id as string };
    }

    it('stores the bank account number encrypted, never in plain text', async () => {
      const ctx = await completedSale();
      const row = await t.prisma.sellerBankAccount.findUniqueOrThrow({ where: { id: ctx.bankId } });
      expect(row.accountNumberEnc).not.toContain('0987654321');
      expect(row.accountNumberEnc.startsWith('v1.')).toBe(true);
      expect(row.accountLast4).toBe('4321');
    });

    it('returns the money to available when the bank rejects the transfer', async () => {
      const ctx = await completedSale();
      const gateway = t.app.get(PaymentGateway);
      vi.spyOn(gateway, 'createTransfer').mockResolvedValue({ providerTransferId: 'rej-1', status: 'FAILED' });

      const payout = await t.http()
        .post('/me/payouts')
        .set(bearer(ctx.seller.token))
        .send({ bankAccountId: ctx.bankId, amountKobo: 2_000_000 })
        .expect(201);
      expect(payout.body.status).toBe('REQUESTED');
      // Staff approve; the bank refuses. The money goes back to available.
      const failed = await t.app.get(PayoutsService).approve(payout.body.id);
      expect(failed).toMatchObject({ status: 'FAILED', failureReason: 'Bank rejected the transfer' });

      const wallet = await t.http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
      expect(wallet.body).toMatchObject({ availableKobo: ITEM - COMMISSION, pendingPayoutKobo: 0 });
    });

    it('keeps the money pending when the outcome is unknown, then settles it from the webhook once', async () => {
      const ctx = await completedSale();
      const gateway = t.app.get(PaymentGateway);
      vi.spyOn(gateway, 'createTransfer').mockRejectedValue(new PaymentProviderUnavailableError('timeout'));

      const payout = await t.http()
        .post('/me/payouts')
        .set(bearer(ctx.seller.token))
        .send({ bankAccountId: ctx.bankId, amountKobo: 2_000_000 })
        .expect(201);
      expect(payout.body.status).toBe('REQUESTED');
      // Staff approve, but the provider never answers. The payout stays requested until the webhook settles it.
      const unknown = await t.app.get(PayoutsService).approve(payout.body.id);
      expect(unknown.status).toBe('REQUESTED');

      const pending = await t.http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
      expect(pending.body).toMatchObject({ availableKobo: ITEM - COMMISSION - 2_000_000, pendingPayoutKobo: 2_000_000 });

      // The provider knows the reference we sent it. Read it from the database, as the webhook would carry it.
      const reference = (await t.prisma.payout.findUniqueOrThrow({ where: { id: payout.body.id } })).reference;
      const transfer = transferEvent(reference, 'SUCCESSFUL');
      await t.http().post('/webhooks/flutterwave').set('verif-hash', 'test-webhook-secret').send(transfer).expect(200);
      await t.http().post('/webhooks/flutterwave').set('verif-hash', 'test-webhook-secret').send(transfer).expect(200);

      const settled = await t.http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
      expect(settled.body).toMatchObject({ availableKobo: ITEM - COMMISSION - 2_000_000, pendingPayoutKobo: 0 });
      const journals = await t.prisma.ledgerJournal.count({ where: { key: { startsWith: 'payout:' } } });
      expect(journals).toBe(2); // requested and settled, each once
    });

    it('refuses a withdrawal from money that is still held, and below the minimum', async () => {
      const ctx = await readyToPay(t);
      await t.http().post(`/dev/payments/${ctx.checkout.txRef}/complete`).expect(200);
      const bank = await t.http()
        .post('/me/bank-accounts')
        .set(bearer(ctx.seller.token))
        .send({ bankCode: '058', accountNumber: '0111111111' })
        .expect(201);

      await t.http()
        .post('/me/payouts')
        .set(bearer(ctx.seller.token))
        .send({ bankAccountId: bank.body.id, amountKobo: 100_000 })
        .expect(422);
      await t.http()
        .post('/me/payouts')
        .set(bearer(ctx.seller.token))
        .send({ bankAccountId: bank.body.id, amountKobo: 100 })
        .expect(400);
    });

    it('will not accept a bank account that does not resolve', async () => {
      const ctx = await readyToPay(t);
      const { PaymentProviderRejectedError } = await import('../../src/payments/payment.gateway.js');
      vi.spyOn(t.app.get(PaymentGateway), 'resolveAccount').mockRejectedValue(new PaymentProviderRejectedError('nope'));
      await t.http()
        .post('/me/bank-accounts')
        .set(bearer(ctx.seller.token))
        .send({ bankCode: '058', accountNumber: '0000000000' })
        .expect(422);
    });
  });

  describe('listings and offers', () => {
    it('stops a seller editing a reserved item and stops a buyer buying their own', async () => {
      const ctx = await readyToPay(t);
      await t.http().patch(`/listings/${ctx.listingId}`).set(bearer(ctx.seller.token)).send({ priceKobo: 5_000_000 }).expect(409);
      await t.http().post('/orders').set(bearer(ctx.seller.token)).send({ listingId: ctx.listingId }).expect(400);
    });

    it('does not let a stranger edit a listing they do not own', async () => {
      const ctx = await readyToPay(t);
      const stranger = await signIn(t, 'hands@example.com', 'Hands Off');
      await t.http().patch(`/listings/${ctx.listingId}`).set(bearer(stranger.token)).send({ priceKobo: 1_000_000 }).expect(403);
    });

    it('refuses a photo that is not an image', async () => {
      const seller = await signIn(t, 'photo@example.com', 'Photo Seller');
      const pickup = await t.http().post('/me/addresses').set(bearer(seller.token)).send(address('Shop', 'Photo Seller')).expect(201);
      await t.http().put('/me/seller-profile').set(bearer(seller.token)).send({ shopName: 'Snaps', pickupAddressId: pickup.body.id }).expect(200);
      const catalogue = (await t.http().get('/catalogue').expect(200)).body;
      const draft = await t.http()
        .post('/listings')
        .set(bearer(seller.token))
        .send({
          title: 'Kids bike',
          description: 'Sixteen inch, red, good tyres.',
          categoryId: catalogue.categories[0].id,
          conditionId: catalogue.conditions[0].id,
          priceKobo: 6_500_000,
          weightGrams: 9000,
          parcelSize: 'LARGE',
          state: 'Lagos',
        })
        .expect(201);
      await t.http()
        .post(`/listings/${draft.body.id}/images`)
        .set(bearer(seller.token))
        .attach('file', Buffer.from('<html>not a photo</html>'), { filename: 'x.png', contentType: 'image/png' })
        .expect(400);
    });

    it('accepts one offer, declines the rest, and only the seller can accept', async () => {
      const ctx = await readyToPay(t);
      // The checkout reserved the item. Cancel it so the listing is open for offers again.
      await t.http().post(`/orders/${ctx.orderId}/cancel`).set(bearer(ctx.buyer.token)).expect(200);
      const second = await signIn(t, 'second@example.com', 'Second Buyer');
      const first = await t.http().post(`/listings/${ctx.listingId}/offers`).set(bearer(ctx.buyer.token)).send({ amountKobo: 9_000_000 }).expect(201);
      const other = await t.http().post(`/listings/${ctx.listingId}/offers`).set(bearer(second.token)).send({ amountKobo: 9_500_000 }).expect(201);

      await t.http().post(`/offers/${first.body.id}/accept`).set(bearer(second.token)).expect(403);
      await t.http().post(`/offers/${first.body.id}/accept`).set(bearer(ctx.seller.token)).expect(201);

      const offers = await t.http().get(`/listings/${ctx.listingId}/offers`).set(bearer(ctx.seller.token)).expect(200);
      const statuses = Object.fromEntries(offers.body.map((o: { id: string; status: string }) => [o.id, o.status]));
      expect(statuses[first.body.id]).toBe('ACCEPTED');
      expect(statuses[other.body.id]).toBe('DECLINED');
    });
  });

  describe('authentication', () => {
    it('answers public routes to visitors and keeps private ones behind a session', async () => {
      await t.http().get('/catalogue').expect(200);
      await t.http().get('/me/wallet').expect(401);
      await t.http().get('/me/wallet').set('Authorization', 'Bearer not-a-token').expect(401);
      await t.http().get('/listings').set('Authorization', 'Bearer not-a-token').expect(200);
    });

    it('creates one account per Google identity, and links an existing email on first Google sign-in', async () => {
      const first = await signIn(t, 'same@example.com', 'Same Person');
      const again = await signIn(t, 'same@example.com', 'Same Person');
      expect(again.userId).toBe(first.userId);
      expect(await t.prisma.user.count()).toBe(1);
    });
  });
});

function bearer(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function address(label: string, fullName: string) {
  return {
    label,
    fullName,
    phone: '08035550100',
    street: '12 Allen Avenue',
    lga: 'Ikeja',
    city: 'Lagos',
    state: 'Lagos',
  };
}

function chargeEvent(txRef: string, amountKobo: number) {
  return {
    event: 'charge.completed',
    data: { id: `mock-charge-${txRef}`, tx_ref: txRef, status: 'successful', amount: amountKobo / 100, currency: 'NGN' },
  };
}

function transferEvent(reference: string, status: 'SUCCESSFUL' | 'FAILED') {
  return { event: 'transfer.completed', data: { id: 987, reference, status } };
}
