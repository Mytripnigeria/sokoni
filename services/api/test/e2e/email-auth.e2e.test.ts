import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { bootTestApp, resetDatabase, signIn, type TestApp } from './harness.js';

describe('Email sign-up and sign-in', () => {
  let t: TestApp;

  beforeAll(async () => {
    t = await bootTestApp();
  });
  afterAll(async () => {
    await t.close();
  });
  beforeEach(async () => {
    await resetDatabase(t.prisma);
  });

  it('creates an account, returns a working session, and signs in again', async () => {
    const signup = await t
      .http()
      .post('/auth/signup')
      .send({ email: ' Amara@Example.com ', password: 'correct horse battery', fullName: 'Amara Okafor' })
      .expect(201);
    expect(signup.body.user).toMatchObject({ email: 'amara@example.com', fullName: 'Amara Okafor', hasPhone: false });

    const me = await t.http().get('/me').set(auth(signup.body.accessToken)).expect(200);
    expect(me.body.email).toBe('amara@example.com');

    const login = await t
      .http()
      .post('/auth/login')
      .send({ email: 'AMARA@example.com', password: 'correct horse battery' })
      .expect(200);
    expect(login.body.user.id).toBe(signup.body.user.id);
  });

  it('gives the same answer for a wrong password and an unknown email', async () => {
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'amara@example.com', password: 'correct horse battery', fullName: 'Amara Okafor' })
      .expect(201);

    const wrongPassword = await t
      .http()
      .post('/auth/login')
      .send({ email: 'amara@example.com', password: 'wrong password here' })
      .expect(401);
    const unknownEmail = await t
      .http()
      .post('/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong password here' })
      .expect(401);
    expect(wrongPassword.body.message).toBe('Email or password is incorrect');
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
  });

  it('refuses a second account for the same email, in any letter case', async () => {
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'amara@example.com', password: 'correct horse battery', fullName: 'Amara Okafor' })
      .expect(201);
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'Amara@Example.com', password: 'another password', fullName: 'Someone Else' })
      .expect(409);
  });

  it('validates the sign-up fields', async () => {
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'amara@example.com', password: 'short', fullName: 'Amara Okafor' })
      .expect(400);
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'not-an-email', password: 'correct horse battery', fullName: 'Amara Okafor' })
      .expect(400);
    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'amara@example.com', password: 'correct horse battery', fullName: 'A' })
      .expect(400);
  });

  it('does not let a password sign-in into a Google-only account', async () => {
    await signIn(t, 'eve@example.com', 'Eve Stranger');

    await t
      .http()
      .post('/auth/signup')
      .send({ email: 'eve@example.com', password: 'correct horse battery', fullName: 'Eve Stranger' })
      .expect(409);
    await t
      .http()
      .post('/auth/login')
      .send({ email: 'eve@example.com', password: 'correct horse battery' })
      .expect(401);
  });

  it('clears a password set without verification when the owner signs in with Google', async () => {
    const squatter = await t
      .http()
      .post('/auth/signup')
      .send({ email: 'victim@example.com', password: 'squatter password', fullName: 'Not Victim' })
      .expect(201);

    // Google has proved the owner of this email. The account is linked and the unverified password is dropped.
    const owner = await signIn(t, 'victim@example.com', 'Victim Owner');
    expect(owner.userId).toBe(squatter.body.user.id);

    await t
      .http()
      .post('/auth/login')
      .send({ email: 'victim@example.com', password: 'squatter password' })
      .expect(401);
  });
});

function auth(token: string) {
  return { Authorization: `Bearer ${token}` };
}
