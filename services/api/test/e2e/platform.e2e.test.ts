import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { hashPassword } from '../../src/admin/credentials.js';
import { DevNotificationSender } from '../../src/notifications/senders.js';
import { NOTIFICATION_SENDER, NotificationsDispatcher } from '../../src/notifications/dispatcher.js';
import { bootTestApp, photoBytes, resetDatabase, signIn, type TestApp } from './harness.js';

const ITEM = 10_000_000;
const PASSWORD = 'correct horse battery';
const bearer = (token: string) => ({ Authorization: `Bearer ${token}` });

interface Staff {
  id: string;
  email: string;
}

async function createStaff(t: TestApp, email: string, roleKey: string, password = PASSWORD): Promise<Staff> {
  const admin = await t.prisma.adminUser.create({
    data: {
      name: email,
      email,
      roleKey,
      status: 'ACTIVE',
      passwordHash: await hashPassword(password),
    },
  });
  return { id: admin.id, email };
}

async function staffToken(t: TestApp, staff: Staff): Promise<string> {
  const login = await t.http().post('/admin/auth/login').send({ email: staff.email, password: PASSWORD }).expect(200);
  return login.body.accessToken as string;
}

function address(label: string, name: string, state = 'Lagos', city = 'Ikeja') {
  return { label, fullName: name, phone: '08035550142', street: '12 Allen Avenue', lga: city, state, city };
}

/** A seller with a live listing in Lagos, and a buyer. Enough to ask for delivery prices. */
async function liveListingAndBuyer(t: TestApp) {
  const http = t.http;
  const seller = await signIn(t, 'seller@example.com', 'Seller One');
  const pickup = await http().post('/me/addresses').set(bearer(seller.token)).send(address('Shop', 'Seller One')).expect(201);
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
  const buyer = await signIn(t, 'buyer@example.com', 'Buyer One');
  return { seller, buyer, listingId: listing.body.id as string };
}

describe('Platform: staff hardening, roles, lists, exports, notifications, delivery regions', () => {
  let t: TestApp;
  let owner: Staff;

  beforeAll(async () => {
    t = await bootTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
    await seedCatalogue(t.prisma);
    owner = await createStaff(t, 'tunde@sokoni.ng', 'SUPER_ADMIN');
  });

  it('locks a staff account after five wrong passwords, even for the right one', async () => {
    const locked = await createStaff(t, 'chioma@sokoni.ng', 'OPERATIONS');
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await t.http().post('/admin/auth/login').send({ email: locked.email, password: 'wrong password here' }).expect(401);
    }
    const res = await t.http().post('/admin/auth/login').send({ email: locked.email, password: PASSWORD }).expect(429);
    expect(res.body.message).toMatch(/Try again in 15 minutes/);

    // Another account is not affected, and the lock ends on its own.
    const other = await createStaff(t, 'emeka@sokoni.ng', 'TRUST_AND_SAFETY');
    await t.http().post('/admin/auth/login').send({ email: other.email, password: PASSWORD }).expect(200);
    await t.prisma.adminUser.update({ where: { id: locked.id }, data: { lockedUntil: new Date(Date.now() - 1000) } });
    await t.http().post('/admin/auth/login').send({ email: locked.email, password: PASSWORD }).expect(200);
  });

  it('lets an owner create a role, and refuses grants the owner does not hold', async () => {
    const token = await staffToken(t, owner);
    const created = await t
      .http()
      .post('/admin/roles')
      .set(bearer(token))
      .send({ name: 'Customer care', description: 'Answers buyers', permissions: ['orders.manage', 'notifications.send'] })
      .expect(201);
    expect(created.body).toMatchObject({ key: 'CUSTOMER_CARE', system: false, memberCount: 0 });

    // A manager of staff who does not hold the settings permission cannot grant it to a role.
    await t.http().post('/admin/roles').set(bearer(token)).send({ name: 'HR', permissions: ['staff.manage'] }).expect(201);
    const hr = await createStaff(t, 'hr@sokoni.ng', 'HR');
    const hrToken = await staffToken(t, hr);
    await t.http().post('/admin/roles').set(bearer(hrToken)).send({ name: 'Nope', permissions: ['settings.manage'] }).expect(409);
    await t.http().post('/admin/roles').set(bearer(hrToken)).send({ name: 'Fine', permissions: ['staff.manage'] }).expect(201);
    await t.http().patch('/admin/roles/SUPER_ADMIN').set(bearer(token)).send({ permissions: ['audit.view'] }).expect(409);
    // Without staff.manage the role screens are closed entirely.
    const finance = await createStaff(t, 'fatima@sokoni.ng', 'FINANCE');
    await t.http().post('/admin/roles').set(bearer(await staffToken(t, finance))).send({ name: 'Nope' }).expect(403);
  });

  it('changes what a member can do the moment their role changes', async () => {
    const token = await staffToken(t, owner);
    const support = await createStaff(t, 'grace@sokoni.ng', 'SUPPORT');
    const supportToken = await staffToken(t, support);
    await t.http().get('/admin/notifications').set(bearer(supportToken)).expect(200);
    await t.http().get('/admin/audit').set(bearer(supportToken)).expect(403);

    await t.http().patch('/admin/roles/SUPPORT').set(bearer(token)).send({ permissions: ['dashboard.view'] }).expect(200);
    await t.http().get('/admin/notifications').set(bearer(supportToken)).expect(403);

    await t.http().patch('/admin/roles/SUPPORT').set(bearer(token)).send({ permissions: ['dashboard.view', 'audit.view'] }).expect(200);
    await t.http().get('/admin/audit').set(bearer(supportToken)).expect(200);
  });

  it('will not let anyone strip permissions from their own role, or delete a role in use', async () => {
    const token = await staffToken(t, owner);
    const role = await t.http().post('/admin/roles').set(bearer(token)).send({ name: 'Temp', permissions: ['audit.view'] }).expect(201);
    const member = await createStaff(t, 'temp@sokoni.ng', role.body.key);
    await t.http().delete(`/admin/roles/${role.body.key}`).set(bearer(token)).expect(409);
    await t.prisma.adminUser.update({ where: { id: member.id }, data: { roleKey: 'SUPPORT' } });
    await t.http().delete(`/admin/roles/${role.body.key}`).set(bearer(token)).expect(204);

    await t.http().patch('/admin/roles/OPERATIONS').set(bearer(token)).send({ permissions: ['dashboard.view'] }).expect(200);
    const ownRole = await t.prisma.adminUser.findUniqueOrThrow({ where: { id: owner.id } });
    expect(ownRole.roleKey).toBe('SUPER_ADMIN');
    await t.http().patch('/admin/roles/SUPER_ADMIN').set(bearer(token)).send({ permissions: [] }).expect(409);
  });

  it('pages long lists and reports the total', async () => {
    const token = await staffToken(t, owner);
    for (const email of ['a@example.com', 'b@example.com', 'c@example.com']) await signIn(t, email, email);
    const first = (await t.http().get('/admin/customers?pageSize=2&page=1').set(bearer(token)).expect(200)).body;
    expect(first).toMatchObject({ total: 3, page: 1, pageSize: 2 });
    expect(first.items).toHaveLength(2);
    const second = (await t.http().get('/admin/customers?pageSize=2&page=2').set(bearer(token)).expect(200)).body;
    expect(second.items).toHaveLength(1);
    await t.http().get('/admin/customers?pageSize=500').set(bearer(token)).expect(400);
  });

  it('exports a list as CSV, and records the export', async () => {
    const token = await staffToken(t, owner);
    await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const res = await t.http().get('/admin/exports/customers').set(bearer(token)).expect(200);
    expect(res.headers['content-type']).toMatch(/text\/csv/);
    expect(res.text.startsWith('﻿')).toBe(true);
    expect(res.text).toContain('id,name,email,phone,city,orderCount,spendKobo,status,joinedAt');
    expect(res.text).toContain('Ada Nwosu');

    const audit = await t.prisma.auditLog.findFirstOrThrow({ where: { action: 'export' } });
    expect(audit.entityId).toBe('customers');
  });

  it('delivers a push notification to each registered device, and records every attempt', async () => {
    const token = await staffToken(t, owner);
    const device = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    await t.http().post('/me/push-devices').set(bearer(device.token)).send({ token: 'fcm-token-ada-device-1', platform: 'android' }).expect(204);
    await signIn(t, 'tunde@example.com', 'Tunde Buyer');

    const sent = await t.http()
      .post('/admin/notifications')
      .set(bearer(token))
      .send({ title: 'Weekend sale', body: 'Free listings for 48 hours.', audience: 'ALL_BUYERS', channel: 'PUSH' })
      .expect(201);
    expect(sent.body.status).toBe('QUEUED');

    const finished = await waitForDispatch(t, sent.body.id);
    expect(finished).toMatchObject({ status: 'SENT', deliveredCount: 1, failedCount: 0 });
    const deliveries = await t.prisma.notificationDelivery.findMany({ where: { notificationId: sent.body.id } });
    expect(deliveries.filter((d) => d.status === 'SENT')).toHaveLength(1);
    expect(deliveries.filter((d) => d.status === 'SKIPPED')).toHaveLength(1);

    const sender = t.app.get<DevNotificationSender>(NOTIFICATION_SENDER);
    expect(sender.sent.at(-1)).toMatchObject({ channel: 'PUSH', target: 'fcm-token-ada-device-1', title: 'Weekend sale' });
  });

  it('keeps a message as a draft and does not send it', async () => {
    const token = await staffToken(t, owner);
    await signIn(t, 'ada@example.com', 'Ada Nwosu');
    const draft = await t.http()
      .post('/admin/notifications')
      .set(bearer(token))
      .send({ title: 'Later', body: 'Not yet.', audience: 'ALL_BUYERS', channel: 'EMAIL', draft: true })
      .expect(201);
    expect(draft.body.status).toBe('DRAFT');
    await t.app.get(NotificationsDispatcher).tick();
    expect((await t.prisma.notification.findUniqueOrThrow({ where: { id: draft.body.id } })).status).toBe('DRAFT');
  });

  it('refuses delivery to a state with no region, and uses the region for the courier and the fee', async () => {
    const token = await staffToken(t, owner);
    const { seller, buyer, listingId } = await liveListingAndBuyer(t);
    await t.http().post('/me/addresses').set(bearer(seller.token)).send(address('Shop2', 'Seller One')).expect(201);
    const lagos = await t.http().post('/me/addresses').set(bearer(buyer.token)).send(address('Home', 'Buyer One')).expect(201);
    const kano = await t.http().post('/me/addresses').set(bearer(buyer.token)).send(address('Kano', 'Buyer One', 'Kano', 'Kano Municipal')).expect(201);

    await t.http()
      .post('/admin/delivery-regions')
      .set(bearer(token))
      .send({ name: 'Lagos metro', states: ['Lagos'], couriers: ['GIG Logistics'], baseFeeKobo: 500_000, etaText: '1 to 2 days' })
      .expect(201);

    const quotes = await t.http().post('/shipping/quotes').set(bearer(buyer.token)).send({ listingId, deliveryAddressId: lagos.body.id }).expect(201);
    expect(quotes.body).toHaveLength(1);
    expect(quotes.body[0]).toMatchObject({ courierName: 'GIG Logistics', feeKobo: 500_000 });

    await t.http().post('/shipping/quotes').set(bearer(buyer.token)).send({ listingId, deliveryAddressId: kano.body.id }).expect(422);
  });

  it('registers and removes a push device for the signed-in user', async () => {
    const buyer = await signIn(t, 'ada@example.com', 'Ada Nwosu');
    await t.http().post('/me/push-devices').set(bearer(buyer.token)).send({ token: 'short', platform: 'ios' }).expect(400);
    await t.http().post('/me/push-devices').set(bearer(buyer.token)).send({ token: 'fcm-token-ada-iphone-22', platform: 'ios' }).expect(204);
    await t.http().delete('/me/push-devices/fcm-token-ada-iphone-22').set(bearer(buyer.token)).expect(204);
    expect(await t.prisma.pushDevice.count()).toBe(0);
  });
});

/** Dispatch runs in the background after a send. Waits for the message to leave the queue, then returns it. */
async function waitForDispatch(t: TestApp, id: string) {
  for (let attempt = 0; attempt < 50; attempt += 1) {
    const row = await t.prisma.notification.findUniqueOrThrow({ where: { id } });
    if (row.status !== 'QUEUED' && row.dispatchedAt) return row;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error('The message never left the queue');
}
