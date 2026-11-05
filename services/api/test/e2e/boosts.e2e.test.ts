import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

const DAY_MS = 24 * 60 * 60 * 1000;

/** A seller with a pickup address, a live advert with one photo. Returns the advert id. */
async function publishAdvert(t: TestApp, token: string): Promise<string> {
  const pickup = await t.http().post('/me/addresses').set(auth(token)).send(addressBody()).expect(201);
  await t
    .http()
    .put('/me/seller-profile')
    .set(auth(token))
    .send({ shopName: 'Ada Thrift', pickupAddressId: pickup.body.id })
    .expect(200);
  const draft = await createDraft(t, token);
  await t
    .http()
    .post(`/listings/${draft}/images`)
    .set(auth(token))
    .attach('file', photoBytes(), { filename: 'cover.png', contentType: 'image/png' })
    .expect(201);
  await t.http().post(`/listings/${draft}/publish`).set(auth(token)).expect(201);
  return draft;
}

async function createDraft(t: TestApp, token: string): Promise<string> {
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
  return draft.body.id;
}

describe('Advert boosts', () => {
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

  it('lists the plans without signing in', async () => {
    const res = await t.http().get('/boost-plans').expect(200);
    expect(res.body.map((p: { id: string }) => p.id)).toEqual(['STANDARD', 'PLUS', 'PREMIUM']);
    expect(res.body[1]).toMatchObject({ id: 'PLUS', days: 7, priceKobo: 500_000 });
  });

  it('sells a boost, lifts the advert once the charge is confirmed, and posts the revenue', async () => {
    const seller = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const buyer = await signIn(t, 'tunde@example.com', 'Tunde Adeyemi');
    const listingId = await publishAdvert(t, seller.token);

    await t.http().post(`/listings/${listingId}/boosts`).set(auth(buyer.token)).send({ plan: 'PLUS' }).expect(403);
    await t.http().post(`/listings/${listingId}/boosts`).set(auth(seller.token)).send({ plan: 'GOLD' }).expect(400);

    const checkout = (
      await t.http().post(`/listings/${listingId}/boosts`).set(auth(seller.token)).send({ plan: 'PLUS' }).expect(201)
    ).body;
    expect(checkout).toMatchObject({ amountKobo: 500_000, mode: 'mock' });
    expect(checkout.txRef).toMatch(/^SKN-BST-/);

    const pending = await t.http().get(`/boosts/${checkout.boostId}`).set(auth(seller.token)).expect(200);
    expect(pending.body).toMatchObject({ status: 'PENDING', plan: 'PLUS', days: 7 });
    expect((await t.http().get(`/listings/${listingId}`).expect(200)).body.boosted).toBe(false);

    const confirmed = await t.http().post(`/dev/payments/${checkout.txRef}/complete`).expect(200);
    expect(confirmed.body).toMatchObject({ boostId: checkout.boostId, listingId, alreadyProcessed: false });

    expect((await t.http().get(`/listings/${listingId}`).expect(200)).body.boosted).toBe(true);
    const boosted = await t.http().get('/listings').query({ section: 'boosted' }).expect(200);
    expect(boosted.body.items.map((l: { id: string }) => l.id)).toContain(listingId);

    const done = await t.http().get(`/boosts/${checkout.boostId}`).set(auth(seller.token)).expect(200);
    expect(done.body.status).toBe('SUCCESSFUL');
    const days = (new Date(done.body.endsAt).getTime() - new Date(done.body.startsAt).getTime()) / DAY_MS;
    expect(days).toBeCloseTo(7, 5);

    const journal = await t.prisma.ledgerJournal.findUnique({ where: { key: `boost:${checkout.boostId}:payment` } });
    expect(journal).not.toBeNull();

    // Confirming the same charge again does nothing.
    const again = await t.http().post(`/dev/payments/${checkout.txRef}/complete`).expect(200);
    expect(again.body.alreadyProcessed).toBe(true);
    const journals = await t.prisma.ledgerJournal.count({ where: { key: `boost:${checkout.boostId}:payment` } });
    expect(journals).toBe(1);
  });

  it('stacks a second boost after the first one ends, and hides the boost from other sellers', async () => {
    const seller = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const stranger = await signIn(t, 'eve@example.com', 'Eve Stranger');
    const listingId = await publishAdvert(t, seller.token);

    const first = await buy(t, seller.token, listingId, 'PLUS');
    const firstEnds = new Date(first.endsAt).getTime();
    const second = await buy(t, seller.token, listingId, 'STANDARD');

    const secondEnds = new Date(second.endsAt).getTime();
    expect((secondEnds - firstEnds) / DAY_MS).toBeCloseTo(3, 5);

    await t.http().get(`/boosts/${second.boostId}`).set(auth(stranger.token)).expect(403);
  });

  it('refuses to boost an advert that is not live', async () => {
    const seller = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const pickup = await t.http().post('/me/addresses').set(auth(seller.token)).send(addressBody()).expect(201);
    await t
      .http()
      .put('/me/seller-profile')
      .set(auth(seller.token))
      .send({ shopName: 'Ada Thrift', pickupAddressId: pickup.body.id })
      .expect(200);
    const draft = await createDraft(t, seller.token);

    await t.http().post(`/listings/${draft}/boosts`).set(auth(seller.token)).send({ plan: 'STANDARD' }).expect(409);
  });
});

/** Buys a boost, completes the mock charge, and returns the confirmed boost. */
async function buy(
  t: TestApp,
  token: string,
  listingId: string,
  plan: string,
): Promise<{ boostId: string; endsAt: string }> {
  const checkout = (await t.http().post(`/listings/${listingId}/boosts`).set(auth(token)).send({ plan }).expect(201)).body;
  await t.http().post(`/dev/payments/${checkout.txRef}/complete`).expect(200);
  const boost = (await t.http().get(`/boosts/${checkout.boostId}`).set(auth(token)).expect(200)).body;
  return { boostId: checkout.boostId, endsAt: boost.endsAt };
}

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}

function addressBody() {
  return {
    label: 'Warehouse',
    fullName: 'Ada Nwosu',
    phone: '08035550100',
    street: '12 Allen Avenue',
    lga: 'Ikeja',
    city: 'Lagos',
    state: 'Lagos',
  };
}
