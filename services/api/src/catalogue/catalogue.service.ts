import { Injectable } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

export interface CatalogueView {
  categories: { id: string; name: string; slug: string; parentId: string | null }[];
  brands: { id: string; name: string }[];
  sizes: { id: string; label: string; groupKey: string }[];
  conditions: { id: string; name: string; rank: number }[];
}

@Injectable()
export class CatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  /** Everything the sell and search screens need to render their pickers, in one call. */
  async getCatalogue(): Promise<CatalogueView> {
    const [categories, brands, sizes, conditions] = await Promise.all([
      this.prisma.category.findMany({ where: { active: true }, orderBy: [{ parentId: 'asc' }, { name: 'asc' }] }),
      this.prisma.brand.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.size.findMany({ orderBy: [{ groupKey: 'asc' }, { position: 'asc' }] }),
      this.prisma.condition.findMany({ orderBy: { rank: 'asc' } }),
    ]);
    return {
      categories: categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, parentId: c.parentId })),
      brands: brands.map((b) => ({ id: b.id, name: b.name })),
      sizes: sizes.map((s) => ({ id: s.id, label: s.label, groupKey: s.groupKey })),
      conditions: conditions.map((c) => ({ id: c.id, name: c.name, rank: c.rank })),
    };
  }
}
