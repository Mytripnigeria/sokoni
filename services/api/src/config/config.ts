import { createHash } from 'node:crypto';

export interface AppConfig {
  nodeEnv: string;
  port: number;
  databaseUrl: string;
  jwtSecret: string;
  /** Session lifetime in seconds. */
  jwtTtlSeconds: number;
  /** Admin dashboard session lifetime in seconds. Shorter than customer sessions. */
  adminTtlSeconds: number;
  /** Browser origins allowed to call the API in production (the admin dashboard). */
  corsOrigins: string[];
  /** Public base URL of this API. Used to build image URLs and the Flutterwave webhook URL. */
  publicBaseUrl: string;
  /** Where Flutterwave sends the buyer after checkout. */
  paymentRedirectUrl: string;
  uploadDir: string;
  googleClientIds: string[];
  /**
   * Local development only. Replaces Google, Flutterwave and Shipbubble with in-process fakes so the
   * whole flow can run without provider keys. Refused in production.
   */
  devMocks: boolean;
  /** Payments use the in-process mock instead of Flutterwave. Defaults to DEV_MOCKS. Set MOCK_PAYMENTS to change it. */
  mockPayments: boolean;
  /** Shipping quotes come from the in-process mock instead of Shipbubble. Defaults to DEV_MOCKS. Set MOCK_SHIPPING to change it. */
  mockShipping: boolean;
  /** Runs the background sweep for expired checkouts and auto-confirmed deliveries. */
  jobsEnabled: boolean;
  /** 32-byte key, base64 encoded. Encrypts seller bank account numbers. */
  payoutEncryptionKey: Buffer;
  flutterwave: { secretKey?: string; webhookSecret?: string; baseUrl: string };
  notifications: NotificationSettings;
  shipbubble: { apiKey?: string; baseUrl: string };
}

/** Provider keys for the three ways a message reaches someone. A channel without its keys reports that it is not set up. */
export interface NotificationSettings {
  /** Firebase project for app push. The service account JSON, raw or base64, authorises the send. */
  fcmProjectId?: string;
  fcmServiceAccount?: string;
  /** Termii, for SMS. */
  termiiApiKey?: string;
  termiiSenderId?: string;
  /** Resend, for email. */
  resendApiKey?: string;
  emailFrom?: string;
}

const DEV_PAYOUT_KEY_SEED = 'sokoni-dev-only-payout-key';

/** Reads and checks the environment once at boot. Missing or unsafe settings fail here, not at the first request. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const nodeEnv = env.NODE_ENV ?? 'development';
  const devMocks = env.DEV_MOCKS === 'true';
  const mockPayments = flag(env.MOCK_PAYMENTS, devMocks);
  const mockShipping = flag(env.MOCK_SHIPPING, devMocks);
  if ((devMocks || mockPayments || mockShipping) && nodeEnv === 'production') {
    throw new Error('DEV_MOCKS, MOCK_PAYMENTS and MOCK_SHIPPING cannot be enabled when NODE_ENV=production');
  }

  const databaseUrl = required(env, 'DATABASE_URL');
  const jwtSecret = env.JWT_SECRET ?? (devMocks ? 'dev-only-jwt-secret-change-me' : required(env, 'JWT_SECRET'));
  if (nodeEnv === 'production' && jwtSecret.length < 32) {
    throw new Error('JWT_SECRET must be at least 32 characters in production');
  }

  const payoutKeyBase64 = env.PAYOUT_ENCRYPTION_KEY;
  if (!payoutKeyBase64 && !devMocks) {
    throw new Error('PAYOUT_ENCRYPTION_KEY is required (base64, 32 bytes)');
  }
  const payoutEncryptionKey = payoutKeyBase64
    ? Buffer.from(payoutKeyBase64, 'base64')
    : createHash('sha256').update(DEV_PAYOUT_KEY_SEED).digest();
  if (payoutEncryptionKey.length !== 32) {
    throw new Error('PAYOUT_ENCRYPTION_KEY must decode to exactly 32 bytes');
  }

  return {
    nodeEnv,
    port: Number(env.PORT ?? 3000),
    databaseUrl,
    jwtSecret,
    jwtTtlSeconds: Number(env.JWT_TTL_SECONDS ?? 60 * 60 * 24 * 30),
    adminTtlSeconds: Number(env.ADMIN_TTL_SECONDS ?? 60 * 60 * 8),
    corsOrigins: (env.CORS_ORIGINS ?? '').split(',').map((origin) => origin.trim()).filter(Boolean),
    publicBaseUrl: env.PUBLIC_BASE_URL ?? `http://localhost:${env.PORT ?? 3000}`,
    paymentRedirectUrl: env.PAYMENT_REDIRECT_URL ?? 'https://sokoni.app/payment-complete',
    uploadDir: env.UPLOAD_DIR ?? 'uploads',
    googleClientIds: (env.GOOGLE_CLIENT_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean),
    devMocks,
    mockPayments,
    mockShipping,
    jobsEnabled: env.JOBS_ENABLED !== 'false',
    payoutEncryptionKey,
    flutterwave: {
      secretKey: env.FLW_SECRET_KEY,
      webhookSecret: env.FLW_WEBHOOK_SECRET,
      baseUrl: env.FLW_BASE_URL ?? 'https://api.flutterwave.com/v3',
    },
    shipbubble: {
      apiKey: env.SHIPBUBBLE_API_KEY,
      baseUrl: env.SHIPBUBBLE_BASE_URL ?? 'https://api.shipbubble.com/v1',
    },
    notifications: {
      fcmProjectId: env.FCM_PROJECT_ID,
      fcmServiceAccount: env.FCM_SERVICE_ACCOUNT,
      termiiApiKey: env.TERMII_API_KEY,
      termiiSenderId: env.TERMII_SENDER_ID,
      resendApiKey: env.RESEND_API_KEY,
      emailFrom: env.EMAIL_FROM,
    },
  };
}

/** A true/false setting. Empty means use the fallback. */
function flag(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === '') return fallback;
  return value === 'true';
}

function required(env: NodeJS.ProcessEnv, name: string): string {
  const value = env[name];
  if (!value) throw new Error(`${name} is required`);
  return value;
}
