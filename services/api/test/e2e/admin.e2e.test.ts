import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { hashPassword } from '../../src/admin/credentials.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

const ITEM = 10_000_000; // ₦100,000
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });
const PASSWORD = 'correct horse battery';

interface Staff {
  id: string;
  email: string;
  password: string;
}

/** Creates an active staff member directly, with a known password. */
async function createStaff(t: TestApp, email: string, role: 'SUPER_ADMIN' | 'SUPPORT' | 'FINANCE'): Promise<Staff> {
  const admin = await t.prisma.adminUser.create({
    data: {
      name: email,
      email,
      roleKey: role,
      status: 'ACTIVE',
      passwordHash: await hashPassword(PASSWORD),
    },
  });
  return { id: admin.id, email, password: PASSWORD };
}

/** Signs staff in through both steps, the way the dashboard does, and returns the session token. */
async function staffToken(t: TestApp, staff: Staff): Promise<string> {
  const login = await t.http().post('/admin/auth/login').send({ email: staff.email, password: staff.password }).expect(200);
  return login.body.accessToken as string;
}

function address(label: string, name: string) {
  return { label, fullName: name, phone: '08035550142', street: '12 Allen Avenue', lga: 'Ikeja', state: 'Lagos', city: 'Ikeja' };
}

/** A seller with a shop and one live listing. Returns the ids the tests need. */
async function liveListing(t: TestApp, sellerName: string, email: string) {
  const http = t.http;
  const seller = await signIn(t, email, sellerName);
  const pickup = await http().post('/me/addresses').set(bearer(seller.token)).send(address('Shop', sellerName)).expect(201);
  await http()
    .put('/me/seller-profile')
    .set(bearer(seller.token))
    .send({ shopName: `${sellerName} shop`, pickupAddressId: pickup.body.id })
    .expect(200);
  const catalogue = (await http().get('/catalogue').expect(200)).body;
  const category = catalogue.categories.find((c: { name: string }) => c.name === 'Laptops');
  const condition = catalogue.conditions.find((c: { name: string }) => c.name === 'Good');
  const listing = await http()
    .post('/listings')
    .set(bearer(seller.token))
    .send({
      title: `Standing desk from ${sellerName}`,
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
  return { seller, listingId: listing.body.id as string };
}

/** A buyer pays for the seller's listing. The order is PAID, so its money is held for the seller. */
async function paidOrder(t: TestApp, sellerName: string, email: string) {
  const http = t.http;
  const { seller, listingId } = await liveListing(t, sellerName, email);
  const buyer = await signIn(t, `buyer-${email}`, `Buyer of ${sellerName}`);
  await http().patch('/me').set(bearer(buyer.token)).send({ phone: '08035550142' }).expect(200);
  const home = await http().post('/me/addresses').set(bearer(buyer.token)).send(address('Home', 'Buyer')).expect(201);
  const quotes = await http()
    .post('/shipping/quotes')
    .set(bearer(buyer.token))
    .send({ listingId, deliveryAddressId: home.body.id })
    .expect(201);
  const order = await http().post('/orders').set(bearer(buyer.token)).send({ listingId }).expect(201);
  await http()
    .patch(`/orders/${order.body.id}/delivery`)
    .set(bearer(buyer.token))
    .send({ shippingQuoteId: quotes.body[0].quoteId })
    .expect(200);
  const checkout = await http().post(`/orders/${order.body.id}/payment`).set(bearer(buyer.token)).expect(200);
  await http().post(`/dev/payments/${checkout.body.txRef}/complete`).expect(200);
  return { seller, buyer, listingId, orderId: order.body.id as string };
}

describe('Admin dashboard API', () => {
  let t: TestApp;
  let superAdmin: Staff;

  beforeAll(async () => {
    t = await bootTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await seedCatalogue(t.prisma);
    superAdmin = await createStaff(t, 'tunde@sokoni.ng', 'SUPER_ADMIN');
  });

  it('signs staff in with email and password, and keeps customers out', async () => {
    const http = t.http;
    await http().post('/admin/auth/login').send({ email: superAdmin.email, password: 'wrong password here' }).expect(401);
    const login = await http().post('/admin/auth/login').send({ email: superAdmin.email, password: PASSWORD }).expect(200);
    expect(login.body.accessToken).toEqual(expect.any(String));
    expect(login.body.admin).not.toHaveProperty('mfaEnabled');

    const token = await staffToken(t, superAdmin);
    const me = await http().get('/admin/auth/me').set(bearer(token)).expect(200);
    expect(me.body).toMatchObject({ email: superAdmin.email, role: 'SUPER_ADMIN' });
    expect(me.body.permissions).toContain('settings.manage');

    // A customer's session token is not a staff session, even though it is a valid token.
    const customer = await signIn(t, 'buyer@example.com', 'Buyer');
    await http().get('/admin/dashboard').set(bearer(customer.token)).expect(401);
    await http().get('/admin/dashboard').expect(401);
    await http().get('/admin/dashboard').set(bearer(token)).expect(200);
  });

  it('limits each role to its permissions', async () => {
    const http = t.http;
    const support = await createStaff(t, 'grace@sokoni.ng', 'SUPPORT');
    const token = await staffToken(t, support);
    await http().get('/admin/dashboard').set(bearer(token)).expect(200);
    await http().get('/admin/orders').set(bearer(token)).expect(200);
    await http().get('/admin/payouts').set(bearer(token)).expect(403);
    await http().get('/admin/settings').set(bearer(token)).expect(403);
    await http().post('/admin/categories').set(bearer(token)).send({ name: 'Nope' }).expect(403);
    await http().get('/admin/audit').set(bearer(token)).expect(403);
  });

  it('answers the dashboard with the numbers and the chart series', async () => {
    const token = await staffToken(t, superAdmin);
    const res = await t.http().get('/admin/dashboard').set(bearer(token)).expect(200);
    expect(Object.keys(res.body.stats)).toEqual(
      expect.arrayContaining(['salesTodayKobo', 'ordersToday', 'activeListings', 'pendingVerifications', 'openReports', 'openDisputes', 'payoutsWaitingKobo']),
    );
    expect(res.body.revenueLast14Days).toHaveLength(14);
    expect(res.body.orderPipeline.map((step: { label: string }) => step.label)).toEqual([
      'Awaiting payment',
      'Paid, to ship',
      'In transit',
      'Delivered, in escrow',
      'Completed',
    ]);
  });

  it('manages categories, brands, sizes, conditions and custom fields', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);

    const phones = await http().post('/admin/categories').set(auth).send({ name: 'Phones & tablets' }).expect(201);
    expect(phones.body).toMatchObject({ name: 'Phones & tablets', slug: 'phones-and-tablets', active: true });
    await http().post('/admin/categories').set(auth).send({ name: 'Phones & tablets' }).expect(409);
    await http().patch(`/admin/categories/${phones.body.id}`).set(auth).send({ active: false }).expect(200);
    const child = await http().post('/admin/categories').set(auth).send({ name: 'Tablets', parentId: phones.body.id }).expect(201);
    await http().delete(`/admin/categories/${phones.body.id}`).set(auth).expect(409);
    await http().delete(`/admin/categories/${child.body.id}`).set(auth).expect(204);
    await http().delete(`/admin/categories/${phones.body.id}`).set(auth).expect(204);

    const brand = await http().post('/admin/brands').set(auth).send({ name: 'Lenovo' }).expect(201);
    await http().patch(`/admin/brands/${brand.body.id}`).set(auth).send({ active: false }).expect(200);
    await http().delete(`/admin/brands/${brand.body.id}`).set(auth).expect(204);

    const size = await http().post('/admin/sizes').set(auth).send({ group: 'Shoes', label: 'UK 11', position: 9 }).expect(201);
    await http().post('/admin/sizes').set(auth).send({ group: 'Shoes', label: 'UK 11', position: 9 }).expect(409);
    await http().patch(`/admin/sizes/${size.body.id}`).set(auth).send({ position: 10 }).expect(200);
    await http().delete(`/admin/sizes/${size.body.id}`).set(auth).expect(204);

    const condition = await http().post('/admin/conditions').set(auth).send({ name: 'Open box', rank: 6 }).expect(201);
    await http().patch(`/admin/conditions/${condition.body.id}`).set(auth).send({ rank: 5 }).expect(200);
    await http().delete(`/admin/conditions/${condition.body.id}`).set(auth).expect(204);

    const field = await http()
      .post('/admin/custom-fields')
      .set(auth)
      .send({ name: 'Storage', type: 'SELECT', options: ['64GB', '128GB'], categoryIds: [] })
      .expect(201);
    expect(field.body).toMatchObject({ type: 'Select', categoryNames: 'All categories', optionCount: 2 });
    await http().patch(`/admin/custom-fields/${field.body.id}`).set(auth).send({ required: true }).expect(200);
    await http().delete(`/admin/custom-fields/${field.body.id}`).set(auth).expect(204);
  });

  it('builds the location hierarchy and delivery regions', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);

    const nigeria = await http().post('/admin/countries').set(auth).send({ name: 'Nigeria', code: 'ng' }).expect(201);
    expect(nigeria.body.code).toBe('NG');
    await http().post('/admin/countries').set(auth).send({ name: 'Nigeria again', code: 'NG' }).expect(409);

    const lagos = await http().post('/admin/states').set(auth).send({ name: 'Lagos', parentId: nigeria.body.id }).expect(201);
    const ikeja = await http().post('/admin/cities').set(auth).send({ name: 'Ikeja', parentId: lagos.body.id }).expect(201);
    await http().delete(`/admin/states/${lagos.body.id}`).set(auth).expect(409);

    const region = await http()
      .post('/admin/delivery-regions')
      .set(auth)
      .send({ name: 'Lagos metro', states: ['Lagos'], couriers: ['Express courier'], baseFeeKobo: 250_000, etaText: '1 to 2 days' })
      .expect(201);
    const area = await http()
      .post('/admin/areas')
      .set(auth)
      .send({ name: 'Allen Avenue', parentId: ikeja.body.id, deliveryRegionId: region.body.id })
      .expect(201);
    expect(area.body).toMatchObject({ cityName: 'Ikeja', stateName: 'Lagos', deliveryZone: 'Lagos metro', deliverable: true });
    await http().delete(`/admin/delivery-regions/${region.body.id}`).set(auth).expect(409);
    await http().patch(`/admin/areas/${area.body.id}`).set(auth).send({ deliverable: false }).expect(200);

    await http().delete(`/admin/areas/${area.body.id}`).set(auth).expect(204);
    await http().delete(`/admin/cities/${ikeja.body.id}`).set(auth).expect(204);
    await http().delete(`/admin/states/${lagos.body.id}`).set(auth).expect(204);
  });

  it('moderates advertisements, and acts on reports', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const { seller, listingId } = await liveListing(t, 'Ada', 'ada@example.com');
    const reporter = await signIn(t, 'reporter@example.com', 'Reporter');

    await http().post('/reports').set(bearer(seller.token)).send({ listingId, reason: 'My own item' }).expect(400);
    await http().post('/reports').set(bearer(reporter.token)).send({ listingId, reason: 'Looks counterfeit' }).expect(201);

    const listings = await http().get('/admin/listings').set(auth).expect(200);
    expect(listings.body.items.find((l: { id: string }) => l.id === listingId)).toMatchObject({ reportCount: 1, status: 'ACTIVE' });
    await http().post(`/admin/listings/${listingId}/feature`).set(auth).send({ featured: true }).expect(201);
    await http().post(`/admin/listings/${listingId}/hide`).set(auth).expect(201);
    await http().post(`/admin/listings/${listingId}/hide`).set(auth).expect(409);
    await http().post(`/admin/listings/${listingId}/unhide`).set(auth).expect(201);

    const [report] = (await http().get('/admin/reports?status=OPEN').set(auth).expect(200)).body.items;
    expect(report).toMatchObject({ targetType: 'LISTING', targetName: `Standing desk from Ada` });
    await http().post(`/admin/reports/${report.id}/action`).set(auth).send({ action: 'NONE' }).expect(400);
    await http().post(`/admin/reports/${report.id}/action`).set(auth).send({ action: 'REMOVE_LISTING', note: 'Confirmed' }).expect(204);
    expect((await t.prisma.listing.findUniqueOrThrow({ where: { id: listingId } })).status).toBe('REMOVED');
    await http().post(`/admin/reports/${report.id}/action`).set(auth).send({ action: 'REMOVE_LISTING' }).expect(409);

    // A report about an account. Suspending the account takes effect on the next request.
    await http().post('/reports').set(bearer(reporter.token)).send({ targetUserId: seller.userId, reason: 'Spam messages' }).expect(201);
    const accountReport = (await http().get('/admin/reports?status=OPEN').set(auth).expect(200)).body.items[0];
    await http().post(`/admin/reports/${accountReport.id}/action`).set(auth).send({ action: 'SUSPEND_USER' }).expect(204);
    await http().get('/me').set(bearer(seller.token)).expect(403);
  });

  it('verifies sellers from the ID they submit', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const seller = await signIn(t, 'tobi@example.com', 'Tobi Ade');
    await http().post('/me/seller-verification').set(bearer(seller.token)).send({ idType: 'NIN', idNumber: '12345678901', bankAccountName: 'TOBI ADE' }).expect(400);
    const pickup = await http().post('/me/addresses').set(bearer(seller.token)).send(address('Shop', 'Tobi Ade')).expect(201);
    await http().put('/me/seller-profile').set(bearer(seller.token)).send({ shopName: 'Tobi Kicks', pickupAddressId: pickup.body.id }).expect(200);
    const submitted = await http()
      .post('/me/seller-verification')
      .set(bearer(seller.token))
      .send({ idType: 'NIN', idNumber: '1234 5678 901', bankAccountName: 'TOBI ADE' })
      .expect(201);
    expect(submitted.body.status).toBe('PENDING');
    await http().post('/me/seller-verification').set(bearer(seller.token)).send({ idType: 'NIN', idNumber: '12345678901', bankAccountName: 'TOBI ADE' }).expect(409);

    const queue = (await http().get('/admin/verifications?status=PENDING').set(auth).expect(200)).body.items;
    expect(queue).toHaveLength(1);
    expect(JSON.stringify(queue)).not.toContain('12345678901');
    await http().post(`/admin/verifications/${queue[0].id}/approve`).set(auth).expect(204);

    const sellers = (await http().get('/admin/sellers').set(auth).expect(200)).body.items;
    expect(sellers.find((s: { shopName: string }) => s.shopName === 'Tobi Kicks')).toMatchObject({ verified: true });
    await http().post(`/admin/verifications/${queue[0].id}/approve`).set(auth).expect(409);
  });

  it('refunds a paid order, and reverses the seller money', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const ctx = await paidOrder(t, 'Kola', 'kola@example.com');

    const held = await http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
    expect(held.body.heldKobo).toBe(ITEM);

    // Paid but not yet shipped: the order is cancelled and the buyer is refunded.
    await http().post(`/admin/orders/${ctx.orderId}/refund`).set(auth).send({ note: 'Buyer changed mind' }).expect(204);
    const order = await t.prisma.order.findUniqueOrThrow({ where: { id: ctx.orderId } });
    expect(order.status).toBe('CANCELLED');
    expect((await t.prisma.payment.findUniqueOrThrow({ where: { orderId: ctx.orderId } })).status).toBe('REFUNDED');
    const after = await http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
    expect(after.body).toMatchObject({ heldKobo: 0, availableKobo: 0 });

    await http().post(`/admin/orders/${ctx.orderId}/refund`).set(auth).send({}).expect(409);
  });

  it('settles a dispute in the seller’s favour, then pays the seller out after approval', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const ctx = await paidOrder(t, 'Musa', 'musa@example.com');

    // The buyer raised a dispute after delivery. Put the order into that state directly, as delivery is tested elsewhere.
    await t.prisma.order.update({ where: { id: ctx.orderId }, data: { status: 'DISPUTED' } });
    const dispute = await t.prisma.dispute.create({ data: { orderId: ctx.orderId, openedBy: 'BUYER', reason: 'Not as described' } });

    await http().post(`/admin/disputes/${dispute.id}/resolve`).set(auth).send({ resolution: 'SELLER', note: 'Item matches the photos' }).expect(204);
    expect((await t.prisma.order.findUniqueOrThrow({ where: { id: ctx.orderId } })).status).toBe('COMPLETED');
    expect((await t.prisma.dispute.findUniqueOrThrow({ where: { id: dispute.id } })).status).toBe('RESOLVED_SELLER');

    const bank = await http()
      .post('/me/bank-accounts')
      .set(bearer(ctx.seller.token))
      .send({ bankCode: '058', accountNumber: '0123456789' })
      .expect(201);
    const payout = await http().post('/me/payouts').set(bearer(ctx.seller.token)).send({ bankAccountId: bank.body.id, amountKobo: 1_000_000 }).expect(201);
    expect(payout.body.status).toBe('REQUESTED');

    const requested = (await http().get('/admin/payouts?status=REQUESTED').set(auth).expect(200)).body.items;
    expect(requested.find((p: { id: string }) => p.id === payout.body.id)).toBeDefined();
    await http().post(`/admin/payouts/${payout.body.id}/approve`).set(auth).expect(204);
    expect((await t.prisma.payout.findUniqueOrThrow({ where: { id: payout.body.id } })).status).toBe('SETTLED');
  });

  it('rejects a payout, which returns the money to the seller', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const finance = await createStaff(t, 'fatima@sokoni.ng', 'FINANCE');
    const financeToken = await staffToken(t, finance);
    const ctx = await paidOrder(t, 'Sade', 'sade@example.com');
    await t.prisma.order.update({ where: { id: ctx.orderId }, data: { status: 'DISPUTED' } });
    const dispute = await t.prisma.dispute.create({ data: { orderId: ctx.orderId, openedBy: 'BUYER', reason: 'Late' } });
    await http().post(`/admin/disputes/${dispute.id}/resolve`).set(bearer(token)).send({ resolution: 'SELLER', note: 'Delivered on time' }).expect(204);

    const bank = await http().post('/me/bank-accounts').set(bearer(ctx.seller.token)).send({ bankCode: '058', accountNumber: '0123456789' }).expect(201);
    const payout = await http().post('/me/payouts').set(bearer(ctx.seller.token)).send({ bankAccountId: bank.body.id, amountKobo: 2_000_000 }).expect(201);

    await http().post(`/admin/payouts/${payout.body.id}/reject`).set(bearer(financeToken)).send({ reason: 'Account name does not match' }).expect(204);
    const wallet = await http().get('/me/wallet').set(bearer(ctx.seller.token)).expect(200);
    expect(wallet.body).toMatchObject({ pendingPayoutKobo: 0 });
    expect(wallet.body.availableKobo).toBe(ITEM - 300_000);
  });

  it('changes fees, and keeps the history of each change', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const before = (await http().get('/admin/settings').set(auth).expect(200)).body;
    expect(before).toMatchObject({ sellerCommissionPercent: 3, buyerProtectionPercent: 5, autoConfirmDays: 3 });

    const after = (await http().put('/admin/settings').set(auth).send({ buyerProtectionPercent: 4, shipByDays: 3 }).expect(200)).body;
    expect(after).toMatchObject({ buyerProtectionPercent: 4, shipByDays: 3 });

    const history = (await http().get('/admin/settings/history').set(auth).expect(200)).body;
    expect(history[0]).toMatchObject({ protectionPercent: 4, changedBy: 'tunde@sokoni.ng' });
  });

  it('invites staff who choose a password from their link, and keeps a super admin in place', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);

    const invite = (await http().post('/admin/staff').set(auth).send({ name: 'Grace Adeyemi', email: 'grace@sokoni.ng', role: 'SUPPORT' }).expect(201)).body;
    expect(invite.staff).toMatchObject({ status: 'INVITED', role: 'SUPPORT' });
    expect(invite).not.toHaveProperty('otpauthUrl');

    const activated = (await http().post('/admin/auth/activate').send({ setupToken: invite.setupToken, password: 'a long new password 2026' }).expect(200)).body;
    expect(activated.admin).toMatchObject({ email: 'grace@sokoni.ng', role: 'SUPPORT' });
    // The link works once.
    await http().post('/admin/auth/activate').send({ setupToken: invite.setupToken, password: 'a long new password 2026' }).expect(400);

    const login = await http().post('/admin/auth/login').send({ email: 'grace@sokoni.ng', password: 'a long new password 2026' }).expect(200);
    expect(login.body.accessToken).toEqual(expect.any(String));

    await http().patch(`/admin/staff/${superAdmin.id}`).set(auth).send({ status: 'DISABLED' }).expect(400);
  });

  it('bans a customer, sends a notification, and records every change in the audit log', async () => {
    const http = t.http;
    const token = await staffToken(t, superAdmin);
    const auth = bearer(token);
    const customer = await signIn(t, 'halima@example.com', 'Halima Abdu');

    const customerRow = await t.prisma.user.findUniqueOrThrow({ where: { id: customer.userId } });
    await http().patch(`/admin/accounts/${customerRow.id}/status`).set(auth).send({ status: 'BANNED' }).expect(204);
    await http().get('/me').set(bearer(customer.token)).expect(403);

    const notice = await http()
      .post('/admin/notifications')
      .set(auth)
      .send({ title: 'Lagos delivery is same-day', body: 'Shipping in Lagos is now faster.', audience: 'ALL_BUYERS', channel: 'PUSH' })
      .expect(201);
    expect(notice.body).toMatchObject({ status: 'QUEUED', audience: 'All buyers' });

    const audit = (await http().get('/admin/audit').set(auth).expect(200)).body.items;
    expect(audit.map((entry: { action: string }) => entry.action)).toEqual(
      expect.arrayContaining(['Changed account status', 'Sent notification']),
    );
    expect(audit.find((entry: { action: string }) => entry.action === 'Changed account status')).toMatchObject({
      actor: 'tunde@sokoni.ng',
      target: 'Halima Abdu',
    });
  });
});
