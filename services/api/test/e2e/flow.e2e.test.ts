import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { PayoutsService } from '../../src/payouts/payouts.service.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

/**
 * The whole marketplace in one run: sign in, sell, buy, pay, ship, deliver, release money, withdraw.
 * Runs against DEV_MOCKS so Flutterwave, Shipbubble and Google are in-process fakes.
 */
describe('Sokoni end-to-end flow', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await bootTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await seedCatalogue(t.prisma);
  });

  it('runs sell, buy, pay, ship, deliver, release and withdraw', async () => {
    const http = t.http;

    // 1. Auth. Google (or the dev identity in mock mode) signs in here. Email sign-up is covered in email-auth.e2e.test.ts.
    const seller = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const buyer = await signIn(t, 'tunde@example.com', 'Tunde Adeyemi');
    await http().get('/me').expect(401);
    const me = await http().get('/me').set(auth(seller.token)).expect(200);
    expect(me.body).toMatchObject({ email: 'ada@example.com', fullName: 'Ada Nwosu', hasPhone: false });

    // Google users have no phone yet. Checkout asks for one.
    await http().patch('/me').set(auth(seller.token)).send({ phone: '0803 555 0100' }).expect(200);
    await http().patch('/me').set(auth(buyer.token)).send({ phone: '+2348035550142' }).expect(200);

    // 2. Seller sets up a shop with a pickup address.
    const pickup = await http()
      .post('/me/addresses')
      .set(auth(seller.token))
      .send(addressBody('Warehouse', 'Ada Nwosu', '12 Allen Avenue', 'Ikeja'))
      .expect(201);
    await http()
      .put('/me/seller-profile')
      .set(auth(seller.token))
      .send({ shopName: 'Ada Thrift', pickupAddressId: pickup.body.id })
      .expect(200);

    // 3. Seller posts an item: draft, photo, publish.
    const catalogue = (await http().get('/catalogue').expect(200)).body;
    const laptops = catalogue.categories.find((c: { name: string }) => c.name === 'Laptops');
    const like = catalogue.conditions.find((c: { name: string }) => c.name === 'Like new');
    const draft = await http()
      .post('/listings')
      .set(auth(seller.token))
      .send({
        title: 'Apple MacBook Air 2025 M4',
        description: 'Used for about 1 year and 8 months. Charger and box included.',
        categoryId: laptops.id,
        conditionId: like.id,
        priceKobo: 185_000_000,
        weightGrams: 1600,
        parcelSize: 'SMALL',
        state: 'Lagos',
      })
      .expect(201);
    expect(draft.body.status).toBe('DRAFT');
    expect(draft.body.priceKobo).toBe(185_000_000);

    await http().post(`/listings/${draft.body.id}/publish`).set(auth(seller.token)).expect(422);
    await http()
      .post(`/listings/${draft.body.id}/images`)
      .set(auth(seller.token))
      .attach('file', photoBytes(), { filename: 'cover.png', contentType: 'image/png' })
      .expect(201);
    const live = await http().post(`/listings/${draft.body.id}/publish`).set(auth(seller.token)).expect(201);
    expect(live.body).toMatchObject({ status: 'ACTIVE', isOwner: true });
    expect(live.body.images[0].url).toMatch(/^http:\/\/localhost:3999\/uploads\/.+\.png$/);

    // 4. Buyer browses, searches and favourites.
    const search = await http().get('/listings').query({ q: 'macbook', sort: 'price_asc' }).expect(200);
    expect(search.body.items.map((i: { id: string }) => i.id)).toEqual([draft.body.id]);
    await http().put(`/listings/${draft.body.id}/favourite`).set(auth(buyer.token)).expect(204);
    const favourites = await http().get('/me/favourites').set(auth(buyer.token)).expect(200);
    expect(favourites.body[0]).toMatchObject({ id: draft.body.id, favourited: true });

    // 5. Buyer makes an offer. Seller accepts it.
    const offer = await http()
      .post(`/listings/${draft.body.id}/offers`)
      .set(auth(buyer.token))
      .send({ amountKobo: 178_000_000 })
      .expect(201);
    expect(offer.body.status).toBe('PENDING');
    await http().post(`/listings/${draft.body.id}/offers`).set(auth(buyer.token)).send({ amountKobo: 999_000_000 }).expect(400);
    const accepted = await http().post(`/offers/${offer.body.id}/accept`).set(auth(seller.token)).expect(201);
    expect(accepted.body.status).toBe('ACCEPTED');

    // 6. Buyer adds a delivery address and asks for courier prices.
    const home = await http()
      .post('/me/addresses')
      .set(auth(buyer.token))
      .send(addressBody('Home', 'Tunde Adeyemi', '14 Adeola Odeku Street', 'Victoria Island'))
      .expect(201);
    const quotes = await http()
      .post('/shipping/quotes')
      .set(auth(buyer.token))
      .send({ listingId: draft.body.id, deliveryAddressId: home.body.id })
      .expect(201);
    expect(quotes.body.map((q: { courierName: string }) => q.courierName)).toEqual([
      'GIG Logistics',
      'Topship',
      'DHL Express',
    ]);
    const gig = quotes.body[0];

    // 7. Checkout at the accepted price. The order reserves the item.
    const order = await http()
      .post('/orders')
      .set(auth(buyer.token))
      .send({ listingId: draft.body.id, offerId: offer.body.id })
      .expect(201);
    expect(order.body).toMatchObject({ status: 'PENDING_PAYMENT', itemPriceKobo: 178_000_000, deliveryFeeKobo: 0 });
    expect((await http().get(`/listings/${draft.body.id}`).expect(200)).body.status).toBe('RESERVED');
    await http().post(`/orders/${order.body.id}/payment`).set(auth(buyer.token)).expect(422);

    // 8. Delivery priced in. Totals include 5% buyer protection and the courier fee.
    const priced = await http()
      .patch(`/orders/${order.body.id}/delivery`)
      .set(auth(buyer.token))
      .send({ shippingQuoteId: gig.quoteId })
      .expect(200);
    expect(priced.body.deliveryFeeKobo).toBe(450_000);
    expect(priced.body.buyerProtectionFeeKobo).toBe(8_900_000);
    expect(priced.body.buyerTotalKobo).toBe(178_000_000 + 8_900_000 + 450_000);
    expect(priced.body.sellerEarningsKobo).toBe(178_000_000 - 5_340_000);

    // 9. Pay. Mock mode completes the charge through the dev endpoint, which runs the same code as the webhook.
    const checkout = await http().post(`/orders/${order.body.id}/payment`).set(auth(buyer.token)).expect(200);
    expect(checkout.body).toMatchObject({ mode: 'mock', amountKobo: priced.body.buyerTotalKobo });
    await http().post(`/dev/payments/${checkout.body.txRef}/complete`).expect(200);

    const paid = await http().get(`/orders/${order.body.id}`).set(auth(seller.token)).expect(200);
    expect(paid.body).toMatchObject({ status: 'AWAITING_SHIPMENT', paymentStatus: 'SUCCESSFUL', role: 'seller' });
    const sellerWallet = await http().get('/me/wallet').set(auth(seller.token)).expect(200);
    expect(sellerWallet.body).toMatchObject({ availableKobo: 0, heldKobo: 178_000_000, pendingPayoutKobo: 0 });

    // A second payment for a paid order is refused.
    await http().post(`/orders/${order.body.id}/payment`).set(auth(buyer.token)).expect(409);

    // 10. Seller books the courier. Only the seller can.
    await http().post(`/shipping/orders/${order.body.id}/send`).set(auth(buyer.token)).expect(403);
    const sent = await http().post(`/shipping/orders/${order.body.id}/send`).set(auth(seller.token)).expect(201);
    expect(sent.body.providerShipmentId).toMatch(/^FAKE-/);
    expect((await http().get(`/orders/${order.body.id}`).set(auth(buyer.token)).expect(200)).body.status).toBe('LABEL_CREATED');

    // 11. The courier moves the parcel. Tracking syncs the order along.
    await http().post(`/dev/shipments/${sent.body.providerShipmentId}/status`).send({ status: 'in-transit' }).expect(200);
    await http().get(`/shipping/orders/${order.body.id}/tracking`).set(auth(buyer.token)).expect(200);
    expect((await http().get(`/orders/${order.body.id}`).set(auth(buyer.token))).body.status).toBe('IN_TRANSIT');

    await http().post(`/dev/shipments/${sent.body.providerShipmentId}/status`).send({ status: 'delivered' }).expect(200);
    const tracking = await http().get(`/shipping/orders/${order.body.id}/tracking`).set(auth(buyer.token)).expect(200);
    expect(tracking.body.trackingCode).toMatch(/^TRK-FAKE-/);
    const delivered = await http().get(`/orders/${order.body.id}`).set(auth(buyer.token)).expect(200);
    expect(delivered.body.status).toBe('DELIVERED');
    expect(delivered.body.autoConfirmAt).not.toBeNull();

    // Only the buyer can confirm, and money stays held until they do.
    await http().post(`/orders/${order.body.id}/confirm-delivery`).set(auth(seller.token)).expect(403);

    // 12. Buyer confirms. The seller's earnings become available.
    const completed = await http().post(`/orders/${order.body.id}/confirm-delivery`).set(auth(buyer.token)).expect(200);
    expect(completed.body.status).toBe('COMPLETED');
    expect((await http().get(`/listings/${draft.body.id}`).expect(200)).body.status).toBe('SOLD');
    const released = await http().get('/me/wallet').set(auth(seller.token)).expect(200);
    expect(released.body).toMatchObject({ availableKobo: 178_000_000 - 5_340_000, heldKobo: 0 });

    await http()
      .post(`/orders/${order.body.id}/review`)
      .set(auth(buyer.token))
      .send({ rating: 5, comment: 'Exactly as described' })
      .expect(201);

    // 13. Seller saves a bank account and withdraws. The transfer settles, net of the fee.
    const bank = await http()
      .post('/me/bank-accounts')
      .set(auth(seller.token))
      .send({ bankCode: '058', accountNumber: '0123456789' })
      .expect(201);
    expect(bank.body).toMatchObject({ bankName: 'Guaranty Trust Bank', accountLast4: '6789' });
    expect(JSON.stringify(bank.body)).not.toContain('0123456789');

    await http()
      .post('/me/payouts')
      .set(auth(seller.token))
      .send({ bankAccountId: bank.body.id, amountKobo: 50_000 })
      .expect(400);
    const payout = await http()
      .post('/me/payouts')
      .set(auth(seller.token))
      .send({ bankAccountId: bank.body.id, amountKobo: 1_000_000 })
      .expect(201);
    // Staff approve the withdrawal. Only then is the bank transfer sent, and it settles.
    expect(payout.body.status).toBe('REQUESTED');
    const settledPayout = await t.app.get(PayoutsService).approve(payout.body.id);
    expect(settledPayout.status).toBe('SETTLED');

    const afterWithdraw = await http().get('/me/wallet').set(auth(seller.token)).expect(200);
    expect(afterWithdraw.body.availableKobo).toBe(178_000_000 - 5_340_000 - 1_000_000);
    expect(afterWithdraw.body.pendingPayoutKobo).toBe(0);

    await http()
      .post('/me/payouts')
      .set(auth(seller.token))
      .send({ bankAccountId: bank.body.id, amountKobo: 50_000_000_000 })
      .expect(422);

    // 14. Messages: the buyer opens a chat about the item, and both sides can read it.
    const conversation = await http().post(`/listings/${draft.body.id}/conversation`).set(auth(buyer.token)).expect(201);
    await http()
      .post(`/conversations/${conversation.body.id}/messages`)
      .set(auth(buyer.token))
      .send({ body: 'Thanks, got it!' })
      .expect(201);
    const thread = await http().get(`/conversations/${conversation.body.id}/messages`).set(auth(seller.token)).expect(200);
    expect(thread.body.map((m: { body: string }) => m.body)).toEqual(['Thanks, got it!']);
    expect(thread.body[0].fromMe).toBe(false);
    const stranger = await signIn(t, 'eve@example.com', 'Eve Stranger');
    await http().get(`/conversations/${conversation.body.id}/messages`).set(auth(stranger.token)).expect(403);
  });
});

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function addressBody(label: string, fullName: string, street: string, lga: string) {
  return {
    label,
    fullName,
    phone: '08035550100',
    street,
    lga,
    city: 'Lagos',
    state: 'Lagos',
  };
}
