import { describe, expect, it } from 'vitest';

import { RateLimiter } from '../src/common/rate-limit.js';
import { toCsv } from '../src/admin/csv.js';
import { DeliveryError, DevNotificationSender, HttpNotificationSender } from '../src/notifications/senders.js';
import { audienceWhere } from '../src/notifications/audience.js';

describe('rate limiter', () => {
  it('allows the limit inside a window, then refuses until the window passes', () => {
    const limiter = new RateLimiter(3, 1000);
    expect([limiter.allow('ip', 0), limiter.allow('ip', 10), limiter.allow('ip', 20)]).toEqual([true, true, true]);
    expect(limiter.allow('ip', 30)).toBe(false);
    expect(limiter.allow('other', 30)).toBe(true);
    expect(limiter.allow('ip', 1100)).toBe(true);
  });
});

describe('CSV export', () => {
  it('quotes values with commas, quotes and line breaks, and leads with a byte order mark for Excel', () => {
    const csv = toCsv([{ name: 'Ada, "Ada"', note: 'line\nbreak', amount: 1500000 }], ['name', 'note', 'amount']);
    expect(csv.startsWith('﻿')).toBe(true);
    expect(csv).toContain('"Ada, ""Ada"""');
    expect(csv).toContain('"line\nbreak"');
    expect(csv).toContain(',1500000');
  });
});

describe('notification senders', () => {
  it('sends SMS through Termii with the sender id and key', async () => {
    const calls: { url: string; body: unknown }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init.body)) });
      return new Response('{}', { status: 200 });
    }) as typeof fetch;
    const sender = new HttpNotificationSender({ termiiApiKey: 'key-1', termiiSenderId: 'Sokoni' }, fetcher);
    await sender.send({ channel: 'SMS', target: '2348035550142', title: 'Payout', body: 'Your payout settled' });
    expect(calls[0]!.url).toBe('https://api.ng.termii.com/api/sms/send');
    expect(calls[0]!.body).toMatchObject({ to: '2348035550142', from: 'Sokoni', api_key: 'key-1', type: 'plain' });
  });

  it('sends email through Resend', async () => {
    const seen: { url: string; auth: string | null }[] = [];
    const fetcher = (async (url: string, init: RequestInit) => {
      seen.push({ url, auth: new Headers(init.headers).get('Authorization') });
      return new Response('{}', { status: 200 });
    }) as typeof fetch;
    const sender = new HttpNotificationSender({ resendApiKey: 're_1', emailFrom: 'Sokoni <hi@sokoni.ng>' }, fetcher);
    await sender.send({ channel: 'EMAIL', target: 'ada@example.com', title: 'Welcome', body: 'Hi' });
    expect(seen[0]).toEqual({ url: 'https://api.resend.com/emails', auth: 'Bearer re_1' });
  });

  it('reports a channel that is not set up instead of pretending to send', async () => {
    const sender = new HttpNotificationSender({});
    await expect(sender.send({ channel: 'SMS', target: '1', title: 't', body: 'b' })).rejects.toThrow(DeliveryError);
    await expect(sender.send({ channel: 'PUSH', target: 'token', title: 't', body: 'b' })).rejects.toThrow('Push notifications are not set up');
    await expect(sender.send({ channel: 'EMAIL', target: 'a@b.c', title: 't', body: 'b' })).rejects.toThrow('Email is not set up');
  });

  it('marks a push token the provider no longer knows as unregistered', async () => {
    const fetcher = (async () => new Response('{"error":{"status":"UNREGISTERED"}}', { status: 404 })) as typeof fetch;
    const sender = new HttpNotificationSender({ fcmProjectId: 'sokoni', fcmServiceAccount: '{}' }, fetcher, async () => 'access-token');
    await expect(sender.send({ channel: 'PUSH', target: 'gone', title: 't', body: 'b' })).rejects.toMatchObject({ unregistered: true });
  });

  it('records every message in mock mode', async () => {
    const sender = new DevNotificationSender();
    await sender.send({ channel: 'PUSH', target: 'token', title: 'Hi', body: 'There' });
    expect(sender.sent).toEqual([{ channel: 'PUSH', target: 'token', title: 'Hi', body: 'There' }]);
  });

  it('builds the audience rules for every group', () => {
    expect(audienceWhere('ALL_SELLERS')).toMatchObject({ status: 'ACTIVE', sellerProfile: { isNot: null } });
    expect(audienceWhere('UNVERIFIED_SELLERS')).toMatchObject({ sellerProfile: { is: { verified: false } } });
    expect(audienceWhere('PAYOUT_RECIPIENTS')).toMatchObject({ payouts: { some: {} } });
  });
});
