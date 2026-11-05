import '../../src/common/bigint.js';
import 'reflect-metadata';

import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';

import { seedCatalogue } from '../../src/catalogue/catalogue.seed.js';
import { AppModule } from '../../src/app.module.js';
import { APP_CONFIG } from '../../src/config/config.module.js';
import { loadConfig, type AppConfig } from '../../src/config/config.js';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { seedSystemRoles } from '../../src/admin/roles.seed.js';

export const TEST_DATABASE_URL = 'postgresql://postgres@localhost:5432/sokoni_test';

/** Refuse to touch any database other than the disposable test one. */
function assertTestDatabase(url: string) {
  if (!url.endsWith('/sokoni_test')) throw new Error(`E2E tests only run against sokoni_test, got ${url}`);
}

export interface TestApp {
  app: INestApplication;
  prisma: PrismaService;
  config: AppConfig;
  http: () => ReturnType<typeof request>;
  close: () => Promise<void>;
}

/** Boots the full app with DEV_MOCKS on, a clean test database, and the starting catalogue. */
export async function bootTestApp(overrides: Partial<AppConfig> = {}): Promise<TestApp> {
  // Prisma reads DATABASE_URL from the process environment, so point it at the test database too.
  process.env.DATABASE_URL = TEST_DATABASE_URL;
  const env = {
    ...process.env,
    DATABASE_URL: TEST_DATABASE_URL,
    DEV_MOCKS: 'true',
    JWT_SECRET: 'test-secret-that-is-long-enough-for-hs256',
    JOBS_ENABLED: 'false',
    NODE_ENV: 'test',
    UPLOAD_DIR: '.test-uploads',
    PUBLIC_BASE_URL: 'http://localhost:3999',
    FLW_WEBHOOK_SECRET: 'test-webhook-secret',
  };
  assertTestDatabase(env.DATABASE_URL);
  const config: AppConfig = { ...loadConfig(env), ...overrides };

  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    .overrideProvider(APP_CONFIG)
    .useValue(config)
    .compile();

  const app = moduleRef.createNestApplication<NestExpressApplication>({ logger: false });
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
  app.useStaticAssets(config.uploadDir, { prefix: '/uploads' });
  await app.init();
  // Listen once, so every request goes to the same live server rather than one that supertest starts and stops.
  await app.listen(0);

  const prisma = app.get(PrismaService);
  await resetDatabase(prisma);
  await seedCatalogue(prisma);

  return {
    app,
    prisma,
    config,
    http: () => request(app.getHttpServer()),
    close: () => app.close(),
  };
}

/** Empties every table, keeping the migrations table, so each test starts from nothing. */
export async function resetDatabase(prisma: PrismaService): Promise<void> {
  const rows = await prisma.$queryRaw<{ tablename: string }[]>`
    SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  const names = rows.map((r) => `"${r.tablename}"`).join(', ');
  await prisma.$executeRawUnsafe(`TRUNCATE ${names} RESTART IDENTITY CASCADE`);
  await seedSystemRoles(prisma);
}

/** Signs in through the dev identity path and returns the session token and user id. */
export async function signIn(t: TestApp, email: string, name: string): Promise<{ token: string; userId: string }> {
  const res = await t.http().post('/auth/google').send({ idToken: `dev:${email}|${name}` }).expect(201);
  return { token: res.body.accessToken as string, userId: res.body.user.id as string };
}

/** A 1x1 PNG-signature buffer. The upload check reads magic bytes, so this passes as a photo. */
export function photoBytes(): Buffer {
  return Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
}
