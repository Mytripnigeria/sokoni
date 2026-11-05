import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { bootTestApp, resetDatabase, signIn, type TestApp } from './harness.js';

describe('Addresses', () => {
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

  it('edits an address and moves the default flag to it', async () => {
    const user = await signIn(t, 'addr@example.com', 'Addr Owner');
    const auth = { Authorization: `Bearer ${user.token}` };
    const home = await t.http().post('/me/addresses').set(auth).send(body('Home')).expect(201);
    const office = await t.http().post('/me/addresses').set(auth).send(body('Office')).expect(201);
    expect(home.body.isDefault).toBe(true);
    expect(office.body.isDefault).toBe(false);

    const edited = await t.http()
      .patch(`/me/addresses/${office.body.id}`)
      .set(auth)
      .send({ label: 'Work', isDefault: true, street: '8 Allen Avenue' })
      .expect(200);
    expect(edited.body).toMatchObject({ label: 'Work', isDefault: true, street: '8 Allen Avenue' });

    const list = await t.http().get('/me/addresses').set(auth).expect(200);
    expect(list.body.filter((a: { isDefault: boolean }) => a.isDefault).map((a: { id: string }) => a.id)).toEqual([office.body.id]);
  });

  it('refuses to edit another user\'s address', async () => {
    const owner = await signIn(t, 'owner@example.com', 'Owner');
    const other = await signIn(t, 'other@example.com', 'Other');
    const created = await t.http().post('/me/addresses').set({ Authorization: `Bearer ${owner.token}` }).send(body('Home')).expect(201);
    await t.http()
      .patch(`/me/addresses/${created.body.id}`)
      .set({ Authorization: `Bearer ${other.token}` })
      .send({ label: 'Stolen' })
      .expect(404);
  });
});

function body(label: string) {
  return { label, fullName: 'Addr Owner', phone: '08035550100', street: '12 Allen Avenue', lga: 'Ikeja', city: 'Lagos', state: 'Lagos' };
}
