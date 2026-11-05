import { PrismaClient } from '@prisma/client';

import { hashToken, newToken } from './credentials.js';
import { seedSystemRoles } from './roles.seed.js';

const SETUP_VALID_MS = 72 * 60 * 60 * 1000;

/**
 * Creates the first super admin. Run it once, on the server, after the database is migrated.
 * Usage: npm run admin:bootstrap -- "Full name" you@example.com
 * It prints a setup token to open in the dashboard, where the new owner chooses a password. It is shown once.
 */
async function main(): Promise<void> {
  const [name, email] = process.argv.slice(2);
  if (!name || !email) {
    console.error('Usage: npm run admin:bootstrap -- "Full name" you@example.com');
    process.exit(1);
  }

  
  const prisma = new PrismaClient();
  try {
    await seedSystemRoles(prisma);
    if ((await prisma.adminUser.count({ where: { roleKey: 'SUPER_ADMIN' } })) > 0) {
      console.error('A super admin already exists. Invite more staff from the dashboard instead.');
      process.exit(1);
    }
    const token = newToken();
    const expiresAt = new Date(Date.now() + SETUP_VALID_MS);
    await prisma.adminUser.create({
      data: {
        name,
        email: email.toLowerCase(),
        roleKey: 'SUPER_ADMIN',
        status: 'INVITED',
        inviteTokenHash: hashToken(token),
        inviteExpiresAt: expiresAt,
      },
    });
    console.log(`Super admin invited: ${email}`);
    console.log(`Setup token (valid until ${expiresAt.toISOString()}):\n${token}`);
  } finally {
    await prisma.$disconnect();
  }
}

void main();
