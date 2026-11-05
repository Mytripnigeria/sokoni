import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

/**
 * A checkout reserves the item. The buyer who holds it can come back and finish. Anyone else is told why it is not
 * available.
 */
describe('Checkout holds', () => {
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

  it('lets the holding buyer re-price and resume, and explains the hold to anyone else', async () => {
    const seller = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const buyer = await signIn(t, 'tunde@example.com', 'Tunde Adeyemi');
    const stranger = await signIn(t, 'eve@example.com', 'Eve Stranger');
    const listingId = await publishAdvert(t, seller.token);

    const address = await t
      .http()
      .post('/me/addresses')
      .set(auth(buyer.token))
      .send(addressBody())
      .expect(201);
    const quote = () =>
      t.http().post('/shipping/quotes').set(auth(buyer.token)).send({ listingId, deliveryAddressId: address.body.id });

    await quote().expect(201);
    const order = await t.http().post('/orders').set(auth(buyer.token)).send({ listingId }).expect(201);
    expect(order.body.status).toBe('PENDING_PAYMENT');

    // The buyer's own hold does not block prices or resuming the order.
    await quote().expect(201);
    const resumed = await t.http().post('/orders').set(auth(buyer.token)).send({ listingId }).expect(201);
    expect(resumed.body.id).toBe(order.body.id);

    const blocked = await t
      .http()
      .post('/shipping/quotes')
      .set(auth(stranger.token))
      .send({ listingId, deliveryAddressId: address.body.id })
      .expect(409);
    expect(blocked.body.message).toMatch(/Another buyer is completing checkout/);
  });
});

async function publishAdvert(t: TestApp, token: string): Promise<string> {
  const pickup = await t.http().post('/me/addresses').set(auth(token)).send(addressBody()).expect(201);
  await t
    .http()
    .put('/me/seller-profile')
    .set(auth(token))
    .send({ shopName: 'Ada Thrift', pickupAddressId: pickup.body.id })
    .expect(200);
  const catalogue = (await t.http().get('/catalogue').expect(200)).body;
  const laptops = catalogue.categories.find((c: { name: string }) => c.name === 'Laptops');
  const like = catalogue.conditions.find((c: { name: string }) => c.name === 'Like new');
  const draft = await t
    .http()
    .post('/listings')
    .set(auth(token))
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
  await t
    .http()
    .post(`/listings/${draft.body.id}/images`)
    .set(auth(token))
    .attach('file', photoBytes(), { filename: 'cover.png', contentType: 'image/png' })
    .expect(201);
  await t.http().post(`/listings/${draft.body.id}/publish`).set(auth(token)).expect(201);
  return draft.body.id;
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function addressBody() {
  return {
    label: 'Home',
    fullName: 'Tunde Adeyemi',
    phone: '08035550100',
    street: '14 Adeola Odeku Street',
    lga: 'Victoria Island',
    city: 'Lagos',
    state: 'Lagos',
  };
}
