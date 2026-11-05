import type { PrismaClient } from '@prisma/client';

import { BRANDS, CATEGORY_TREE, CONDITIONS, SIZE_GROUPS, slugify } from './seed-data.js';

/** Writes the starting catalogue. Running it twice changes nothing. */
export async function seedCatalogue(prisma: PrismaClient): Promise<void> {
  for (const parent of CATEGORY_TREE) {
    const parentRow = await prisma.category.upsert({
      where: { slug: parent.slug },
      create: { name: parent.name, slug: parent.slug },
      update: { name: parent.name },
    });
    for (const child of parent.children) {
      const slug = `${parent.slug}-${slugify(child)}`;
      await prisma.category.upsert({
        where: { slug },
        create: { name: child, slug, parentId: parentRow.id },
        update: { name: child, parentId: parentRow.id },
      });
    }
  }

  for (const condition of CONDITIONS) {
    await prisma.condition.upsert({
      where: { name: condition.name },
      create: condition,
      update: { rank: condition.rank },
    });
  }

  for (const brand of BRANDS) {
    const slug = slugify(brand);
    await prisma.brand.upsert({ where: { slug }, create: { name: brand, slug }, update: { name: brand } });
  }

  for (const [groupKey, labels] of Object.entries(SIZE_GROUPS)) {
    for (const [position, label] of labels.entries()) {
      await prisma.size.upsert({
        where: { groupKey_label: { groupKey, label } },
        create: { groupKey, label, position },
        update: { position },
      });
    }
  }
}
