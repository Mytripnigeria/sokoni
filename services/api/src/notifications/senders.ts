import { GoogleAuth } from 'google-auth-library';

import type { NotificationSettings } from '../config/config.js';

export type Channel = 'PUSH' | 'SMS' | 'EMAIL';

export interface OutgoingMessage {
  channel: Channel;
  /** A device token for push, a phone number for SMS, an email address for email. */
  target: string;
  title: string;
  body: string;
}

/** A send that did not go through. `unregistered` means the device token is no longer valid and should be dropped. */
export class DeliveryError extends Error {
  constructor(
    message: string,
    readonly unregistered = false,
  ) {
    super(message);
    this.name = 'DeliveryError';
  }
}

/** Sends one message on one channel. The dispatcher records each result. */
export abstract class NotificationSender {
  abstract send(message: OutgoingMessage): Promise<void>;
}

const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';

/**
 * Real providers over HTTP: Firebase Cloud Messaging for app push, Termii for SMS, Resend for email.
 * A channel whose keys are missing fails with a clear reason, so nothing is ever reported as delivered when it was not.
 */
export class HttpNotificationSender extends NotificationSender {
  private auth: GoogleAuth | undefined;

  constructor(
    private readonly settings: NotificationSettings,
    private readonly fetcher: typeof fetch = fetch,
    private readonly accessToken: () => Promise<string> = () => this.fcmAccessToken(),
  ) {
    super();
  }

  async send(message: OutgoingMessage): Promise<void> {
    if (message.channel === 'PUSH') return this.push(message);
    if (message.channel === 'SMS') return this.sms(message);
    return this.email(message);
  }

  private async push(message: OutgoingMessage): Promise<void> {
    const { fcmProjectId } = this.settings;
    if (!fcmProjectId || !this.settings.fcmServiceAccount) {
      throw new DeliveryError('Push notifications are not set up (FCM_PROJECT_ID and FCM_SERVICE_ACCOUNT)');
    }
    const token = await this.accessToken();
    const response = await this.fetcher(`https://fcm.googleapis.com/v1/projects/${fcmProjectId}/messages:send`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token: message.target, notification: { title: message.title, body: message.body } } }),
    });
    if (!response.ok) {
      const text = await response.text();
      throw new DeliveryError(`Push failed (${response.status}): ${text.slice(0, 200)}`, text.includes('UNREGISTERED'));
    }
  }

  private async sms(message: OutgoingMessage): Promise<void> {
    const { termiiApiKey, termiiSenderId } = this.settings;
    if (!termiiApiKey || !termiiSenderId) throw new DeliveryError('SMS is not set up (TERMII_API_KEY and TERMII_SENDER_ID)');
    const response = await this.fetcher('https://api.ng.termii.com/api/sms/send', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: message.target,
        from: termiiSenderId,
        sms: `${message.title}\n${message.body}`,
        type: 'plain',
        channel: 'generic',
        api_key: termiiApiKey,
      }),
    });
    if (!response.ok) throw new DeliveryError(`SMS failed (${response.status})`);
  }

  private async email(message: OutgoingMessage): Promise<void> {
    const { resendApiKey, emailFrom } = this.settings;
    if (!resendApiKey || !emailFrom) throw new DeliveryError('Email is not set up (RESEND_API_KEY and EMAIL_FROM)');
    const response = await this.fetcher('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendApiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: emailFrom, to: [message.target], subject: message.title, text: message.body }),
    });
    if (!response.ok) throw new DeliveryError(`Email failed (${response.status})`);
  }

  private async fcmAccessToken(): Promise<string> {
    const raw = this.settings.fcmServiceAccount!.trim();
    const json = raw.startsWith('{') ? raw : Buffer.from(raw, 'base64').toString('utf8');
    this.auth ??= new GoogleAuth({ credentials: JSON.parse(json) as Record<string, unknown>, scopes: [FCM_SCOPE] });
    const client = await this.auth.getClient();
    const { token } = await client.getAccessToken();
    if (!token) throw new DeliveryError('Could not get a push access token');
    return token;
  }
}

/** Mock mode. Records what would have been sent, so the rest of the flow runs without provider keys. */
export class DevNotificationSender extends NotificationSender {
  readonly sent: OutgoingMessage[] = [];

  async send(message: OutgoingMessage): Promise<void> {
    this.sent.push(message);
  }
}
