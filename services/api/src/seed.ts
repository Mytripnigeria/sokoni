import 'reflect-metadata';

import { PrismaClient } from '@prisma/client';

import { seedCatalogue } from './catalogue/catalogue.seed.js';

// `npm run db:seed` writes the starting catalogue into DATABASE_URL.
const prisma = new PrismaClient();
seedCatalogue(prisma)
  .then(() => console.log('Catalogue seeded'))
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
