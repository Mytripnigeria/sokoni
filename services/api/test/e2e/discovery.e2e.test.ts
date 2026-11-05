import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

describe('Discovery filters', () => {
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

  it('filters by state, and by featured or boosted promotions', async () => {
    const seller = await signIn(t, 'shop@example.com', 'Shop Owner');
    const auth = { Authorization: `Bearer ${seller.token}` };
    const pickup = await t.http().post('/me/addresses').set(auth).send(address()).expect(201);
    await t.http().put('/me/seller-profile').set(auth).send({ shopName: 'Shop', pickupAddressId: pickup.body.id }).expect(200);
    const catalogue = (await t.http().get('/catalogue').expect(200)).body;
    const category = catalogue.categories[0];
    const condition = catalogue.conditions[0];

    const ids: Record<string, string> = {};
    for (const [key, state] of [['lagos', 'Lagos'], ['abuja', 'FCT'], ['kano', 'Kano']] as const) {
      const listing = await t.http()
        .post('/listings')
        .set(auth)
        .send({
          title: `Item in ${state}`,
          description: 'A tidy item for discovery tests.',
          categoryId: category.id,
          conditionId: condition.id,
          priceKobo: 1_000_000,
          weightGrams: 800,
          parcelSize: 'SMALL',
          state,
        })
        .expect(201);
      await t.http().post(`/listings/${listing.body.id}/images`).set(auth).attach('file', photoBytes(), { filename: 'p.png', contentType: 'image/png' }).expect(201);
      await t.http().post(`/listings/${listing.body.id}/publish`).set(auth).expect(201);
      ids[key] = listing.body.id;
    }

    const byState = await t.http().get('/listings').query({ state: 'Lagos' }).expect(200);
    expect(byState.body.items.map((i: { id: string }) => i.id)).toEqual([ids.lagos]);

    await t.prisma.listing.update({ where: { id: ids.abuja }, data: { featuredAt: new Date() } });
    await t.prisma.listing.update({ where: { id: ids.kano }, data: { boostedUntil: new Date(Date.now() + 86_400_000) } });

    const featured = await t.http().get('/listings').query({ section: 'featured' }).expect(200);
    expect(featured.body.items.map((i: { id: string; featured: boolean }) => [i.id, i.featured])).toEqual([[ids.abuja, true]]);

    const boosted = await t.http().get('/listings').query({ section: 'boosted' }).expect(200);
    expect(boosted.body.items.map((i: { id: string; boosted: boolean }) => [i.id, i.boosted])).toEqual([[ids.kano, true]]);

    await t.prisma.listing.update({ where: { id: ids.kano }, data: { boostedUntil: new Date(Date.now() - 1000) } });
    const expired = await t.http().get('/listings').query({ section: 'boosted' }).expect(200);
    expect(expired.body.items).toEqual([]);
  });
});

function address() {
  return { label: 'Shop', fullName: 'Shop Owner', phone: '08035550100', street: '12 Allen Avenue', lga: 'Ikeja', city: 'Lagos', state: 'Lagos' };
}
