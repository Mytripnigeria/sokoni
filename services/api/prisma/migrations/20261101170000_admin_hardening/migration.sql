-- Roles become data, so staff roles can be created and edited from the dashboard.
CREATE TABLE "Role" (
    "key" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "permissions" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    "system" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Role_pkey" PRIMARY KEY ("key")
);

-- The five system roles, with the permissions they had when they were fixed in code.
INSERT INTO "Role" ("key", "name", "description", "permissions", "system", "updatedAt") VALUES
('SUPER_ADMIN', 'Super admin', 'Full access, including staff and money settings.',
  ARRAY['dashboard.view','listings.moderate','catalogue.manage','packages.manage','sellers.verify','reports.resolve','customers.manage','orders.manage','disputes.resolve','payouts.approve','settings.manage','notifications.send','staff.manage','audit.view']::TEXT[], true, CURRENT_TIMESTAMP),
('OPERATIONS', 'Operations', 'Runs the catalogue, listings, packages, orders and deliveries.',
  ARRAY['dashboard.view','listings.moderate','catalogue.manage','packages.manage','orders.manage','customers.manage','audit.view']::TEXT[], true, CURRENT_TIMESTAMP),
('TRUST_AND_SAFETY', 'Trust and safety', 'Verifies sellers and works through reports and disputes.',
  ARRAY['dashboard.view','listings.moderate','sellers.verify','reports.resolve','customers.manage','disputes.resolve','audit.view']::TEXT[], true, CURRENT_TIMESTAMP),
('FINANCE', 'Finance', 'Approves payouts and reviews transactions.',
  ARRAY['dashboard.view','payouts.approve','orders.manage','audit.view']::TEXT[], true, CURRENT_TIMESTAMP),
('SUPPORT', 'Support', 'Answers buyers and sellers. Read-only on money.',
  ARRAY['dashboard.view','orders.manage','notifications.send']::TEXT[], true, CURRENT_TIMESTAMP);

-- Staff keep their role: the enum value becomes the role key.
ALTER TABLE "AdminUser" ADD COLUMN "roleKey" TEXT;
UPDATE "AdminUser" SET "roleKey" = "role"::TEXT;
ALTER TABLE "AdminUser" ALTER COLUMN "roleKey" SET NOT NULL;
ALTER TABLE "AdminUser" DROP COLUMN "role";
DROP TYPE "AdminRole";
ALTER TABLE "AdminUser" ADD CONSTRAINT "AdminUser_roleKey_fkey" FOREIGN KEY ("roleKey") REFERENCES "Role"("key") ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "AdminUser_roleKey_idx" ON "AdminUser"("roleKey");

-- Sign-in lockout, shared by every API instance.
ALTER TABLE "AdminUser" ADD COLUMN "failedLogins" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "lockedUntil" TIMESTAMP(3);

-- Push devices.
CREATE TABLE "PushDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "platform" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "PushDevice_token_key" ON "PushDevice"("token");
CREATE INDEX "PushDevice_userId_idx" ON "PushDevice"("userId");
ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Notification delivery, one row per attempt.
CREATE TYPE "NotificationDeliveryStatus" AS ENUM ('PENDING', 'SENT', 'FAILED', 'SKIPPED');
CREATE TABLE "NotificationDelivery" (
    "id" TEXT NOT NULL,
    "notificationId" TEXT NOT NULL,
    "userId" TEXT,
    "channel" "NotificationChannel" NOT NULL,
    "deviceToken" TEXT,
    "status" "NotificationDeliveryStatus" NOT NULL DEFAULT 'PENDING',
    "error" TEXT,
    "attemptedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "NotificationDelivery_pkey" PRIMARY KEY ("id")
);
CREATE INDEX "NotificationDelivery_notificationId_status_idx" ON "NotificationDelivery"("notificationId", "status");
ALTER TABLE "NotificationDelivery" ADD CONSTRAINT "NotificationDelivery_notificationId_fkey" FOREIGN KEY ("notificationId") REFERENCES "Notification"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TYPE "NotificationStatus" ADD VALUE 'SENT';
ALTER TYPE "NotificationStatus" ADD VALUE 'PARTIAL';
ALTER TYPE "NotificationStatus" ADD VALUE 'FAILED';
ALTER TABLE "Notification" ADD COLUMN "deliveredCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "failedCount" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "dispatchedAt" TIMESTAMP(3);
