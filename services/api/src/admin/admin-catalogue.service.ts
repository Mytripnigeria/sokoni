import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import type { CustomFieldType } from '@prisma/client';

import { slugify } from '../catalogue/seed-data.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import type { BrandInput, CategoryInput, ConditionInput, CustomFieldInput, SizeInput } from './admin.dto.js';

export interface AdminCategory {
  id: string;
  name: string;
  slug: string;
  parentId: string | null;
  parentName: string | null;
  listingCount: number;
  active: boolean;
}

export interface AdminBrand {
  id: string;
  name: string;
  listingCount: number;
  active: boolean;
}

export interface AdminSize {
  id: string;
  label: string;
  group: string;
  position: number;
}

export interface AdminCondition {
  id: string;
  name: string;
  rank: number;
  listingCount: number;
}

export interface AdminCustomField {
  id: string;
  name: string;
  type: string;
  required: boolean;
  helpText: string | null;
  options: string[];
  categoryIds: string[];
  categoryNames: string;
  optionCount: number;
}

const FIELD_TYPE_LABEL: Record<CustomFieldType, string> = {
  TEXT: 'Text',
  NUMBER: 'Number',
  SELECT: 'Select',
  MULTI_SELECT: 'Multi-select',
  YES_NO: 'Yes / no',
};

type Actor = { id: string };

@Injectable()
export class AdminCatalogueService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Categories ---

  async listCategories(): Promise<AdminCategory[]> {
    const categories = await this.prisma.category.findMany({
      include: { parent: true, _count: { select: { listings: true } } },
      orderBy: [{ parentId: 'asc' }, { name: 'asc' }],
    });
    return categories.map((category) => ({
      id: category.id,
      name: category.name,
      slug: category.slug,
      parentId: category.parentId,
      parentName: category.parent?.name ?? null,
      listingCount: category._count.listings,
      active: category.active,
    }));
  }

  async createCategory(actor: Actor, input: CategoryInput): Promise<AdminCategory> {
    if (!input.name) throw new BadRequestException('Give the category a name');
    const slug = slugify(input.name);
    if (await this.prisma.category.findUnique({ where: { slug } })) {
      throw new ConflictException('A category with this name already exists');
    }
    const parentId = await this.validParent(input.parentId ?? null);
    const created = await this.prisma.$transaction(async (tx) => {
      const category = await tx.category.create({
        data: { name: input.name!, slug, parentId, active: input.active ?? true },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'category.create', entityType: 'Category', entityId: category.id, label: category.name });
      return category;
    });
    return this.categoryView(created.id);
  }

  async updateCategory(actor: Actor, id: string, input: CategoryInput): Promise<AdminCategory> {
    const current = await this.prisma.category.findUnique({ where: { id }, include: { children: true } });
    if (!current) throw new NotFoundException('Category not found');
    let parentId: string | null | undefined;
    if (input.parentId !== undefined) {
      parentId = await this.validParent(input.parentId);
      if (parentId === id) throw new BadRequestException('A category cannot be its own parent');
      if (parentId && current.children.length > 0) {
        throw new BadRequestException('Move this category’s subcategories first. The browse menu has two levels.');
      }
    }
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.category.update({
        where: { id },
        data: {
          name: input.name,
          slug: input.name ? slugify(input.name) : undefined,
          parentId,
          active: input.active,
        },
      });
      await recordAudit(tx, {
        actorId: actor.id,
        action: 'category.update',
        entityType: 'Category',
        entityId: id,
        label: updated.name,
        details: { before: { name: current.name, active: current.active }, after: { name: updated.name, active: updated.active } },
      });
    });
    return this.categoryView(id);
  }

  async deleteCategory(actor: Actor, id: string): Promise<void> {
    const category = await this.prisma.category.findUnique({
      where: { id },
      include: { _count: { select: { listings: true, children: true } } },
    });
    if (!category) throw new NotFoundException('Category not found');
    if (category._count.listings > 0) throw new ConflictException('Listings still use this category. Hide it instead.');
    if (category._count.children > 0) throw new ConflictException('Remove its subcategories first');
    await this.prisma.$transaction(async (tx) => {
      await tx.category.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'category.delete', entityType: 'Category', entityId: id, label: category.name });
    });
  }

  // --- Brands ---

  async listBrands(): Promise<AdminBrand[]> {
    const brands = await this.prisma.brand.findMany({ include: { _count: { select: { listings: true } } }, orderBy: { name: 'asc' } });
    return brands.map((brand) => ({ id: brand.id, name: brand.name, listingCount: brand._count.listings, active: brand.active }));
  }

  async createBrand(actor: Actor, input: BrandInput): Promise<AdminBrand> {
    if (!input.name) throw new BadRequestException('Give the brand a name');
    const slug = slugify(input.name);
    if (await this.prisma.brand.findUnique({ where: { slug } })) throw new ConflictException('That brand already exists');
    const brand = await this.prisma.$transaction(async (tx) => {
      const created = await tx.brand.create({ data: { name: input.name!, slug, active: input.active ?? true } });
      await recordAudit(tx, { actorId: actor.id, action: 'brand.create', entityType: 'Brand', entityId: created.id, label: created.name });
      return created;
    });
    return { id: brand.id, name: brand.name, listingCount: 0, active: brand.active };
  }

  async updateBrand(actor: Actor, id: string, input: BrandInput): Promise<AdminBrand> {
    const existing = await this.prisma.brand.findUnique({ where: { id }, include: { _count: { select: { listings: true } } } });
    if (!existing) throw new NotFoundException('Brand not found');
    const brand = await this.prisma.$transaction(async (tx) => {
      const updated = await tx.brand.update({
        where: { id },
        data: { name: input.name, slug: input.name ? slugify(input.name) : undefined, active: input.active },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'brand.update', entityType: 'Brand', entityId: id, label: updated.name, details: { active: updated.active } });
      return updated;
    });
    return { id: brand.id, name: brand.name, listingCount: existing._count.listings, active: brand.active };
  }

  async deleteBrand(actor: Actor, id: string): Promise<void> {
    const brand = await this.prisma.brand.findUnique({ where: { id }, include: { _count: { select: { listings: true } } } });
    if (!brand) throw new NotFoundException('Brand not found');
    if (brand._count.listings > 0) throw new ConflictException('Listings use this brand. Hide it instead.');
    await this.prisma.$transaction(async (tx) => {
      await tx.brand.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'brand.delete', entityType: 'Brand', entityId: id, label: brand.name });
    });
  }

  // --- Sizes ---

  async listSizes(): Promise<AdminSize[]> {
    const sizes = await this.prisma.size.findMany({ orderBy: [{ groupKey: 'asc' }, { position: 'asc' }] });
    return sizes.map((size) => ({ id: size.id, label: size.label, group: size.groupKey, position: size.position }));
  }

  async createSize(actor: Actor, input: SizeInput): Promise<AdminSize> {
    if (!input.label || !input.group) throw new BadRequestException('Give the size a label and a group');
    if (await this.prisma.size.findUnique({ where: { groupKey_label: { groupKey: input.group, label: input.label } } })) {
      throw new ConflictException('That size already exists in this group');
    }
    const size = await this.prisma.$transaction(async (tx) => {
      const created = await tx.size.create({
        data: { label: input.label!, groupKey: input.group!, position: input.position ?? 0 },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'size.create', entityType: 'Size', entityId: created.id, label: `${created.groupKey} ${created.label}` });
      return created;
    });
    return { id: size.id, label: size.label, group: size.groupKey, position: size.position };
  }

  async updateSize(actor: Actor, id: string, input: SizeInput): Promise<AdminSize> {
    const size = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.size.findUnique({ where: { id } });
      if (!existing) throw new NotFoundException('Size not found');
      const updated = await tx.size.update({
        where: { id },
        data: { label: input.label, groupKey: input.group, position: input.position },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'size.update', entityType: 'Size', entityId: id, label: `${updated.groupKey} ${updated.label}` });
      return updated;
    });
    return { id: size.id, label: size.label, group: size.groupKey, position: size.position };
  }

  async deleteSize(actor: Actor, id: string): Promise<void> {
    const size = await this.prisma.size.findUnique({ where: { id }, include: { _count: { select: { listings: true } } } });
    if (!size) throw new NotFoundException('Size not found');
    if (size._count.listings > 0) throw new ConflictException('Listings use this size');
    await this.prisma.$transaction(async (tx) => {
      await tx.size.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'size.delete', entityType: 'Size', entityId: id, label: `${size.groupKey} ${size.label}` });
    });
  }

  // --- Conditions ---

  async listConditions(): Promise<AdminCondition[]> {
    const conditions = await this.prisma.condition.findMany({ include: { _count: { select: { listings: true } } }, orderBy: { rank: 'asc' } });
    return conditions.map((condition) => ({ id: condition.id, name: condition.name, rank: condition.rank, listingCount: condition._count.listings }));
  }

  async createCondition(actor: Actor, input: ConditionInput): Promise<AdminCondition> {
    if (!input.name || input.rank === undefined) throw new BadRequestException('Give the condition a name and a rank');
    if (await this.prisma.condition.findUnique({ where: { name: input.name } })) throw new ConflictException('That condition already exists');
    const condition = await this.prisma.$transaction(async (tx) => {
      const created = await tx.condition.create({ data: { name: input.name!, rank: input.rank! } });
      await recordAudit(tx, { actorId: actor.id, action: 'condition.create', entityType: 'Condition', entityId: created.id, label: created.name });
      return created;
    });
    return { id: condition.id, name: condition.name, rank: condition.rank, listingCount: 0 };
  }

  async updateCondition(actor: Actor, id: string, input: ConditionInput): Promise<AdminCondition> {
    const condition = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.condition.findUnique({ where: { id }, include: { _count: { select: { listings: true } } } });
      if (!existing) throw new NotFoundException('Condition not found');
      const updated = await tx.condition.update({ where: { id }, data: { name: input.name, rank: input.rank } });
      await recordAudit(tx, { actorId: actor.id, action: 'condition.update', entityType: 'Condition', entityId: id, label: updated.name });
      return { ...updated, listingCount: existing._count.listings };
    });
    return { id: condition.id, name: condition.name, rank: condition.rank, listingCount: condition.listingCount };
  }

  async deleteCondition(actor: Actor, id: string): Promise<void> {
    const condition = await this.prisma.condition.findUnique({ where: { id }, include: { _count: { select: { listings: true } } } });
    if (!condition) throw new NotFoundException('Condition not found');
    if (condition._count.listings > 0) throw new ConflictException('Listings use this condition');
    await this.prisma.$transaction(async (tx) => {
      await tx.condition.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'condition.delete', entityType: 'Condition', entityId: id, label: condition.name });
    });
  }

  // --- Custom fields ---

  async listCustomFields(): Promise<AdminCustomField[]> {
    const [fields, categories] = await Promise.all([
      this.prisma.customField.findMany({ orderBy: { name: 'asc' } }),
      this.prisma.category.findMany({ select: { id: true, name: true } }),
    ]);
    const names = new Map(categories.map((category) => [category.id, category.name]));
    return fields.map((field) => toCustomFieldView(field, names));
  }

  async createCustomField(actor: Actor, input: CustomFieldInput): Promise<AdminCustomField> {
    if (!input.name || !input.type) throw new BadRequestException('Give the field a name and an input type');
    const field = await this.prisma.$transaction(async (tx) => {
      const created = await tx.customField.create({
        data: {
          name: input.name!,
          type: input.type!,
          required: input.required ?? false,
          helpText: input.helpText || null,
          options: input.options ?? [],
          categoryIds: input.categoryIds ?? [],
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'custom_field.create', entityType: 'CustomField', entityId: created.id, label: created.name });
      return created;
    });
    return this.customFieldView(field.id);
  }

  async updateCustomField(actor: Actor, id: string, input: CustomFieldInput): Promise<AdminCustomField> {
    await this.prisma.$transaction(async (tx) => {
      const updated = await tx.customField.update({
        where: { id },
        data: {
          name: input.name,
          type: input.type,
          required: input.required,
          helpText: input.helpText === undefined ? undefined : input.helpText || null,
          options: input.options,
          categoryIds: input.categoryIds,
        },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'custom_field.update', entityType: 'CustomField', entityId: id, label: updated.name });
    }).catch((error: unknown) => {
      if (isNotFound(error)) throw new NotFoundException('Custom field not found');
      throw error;
    });
    return this.customFieldView(id);
  }

  async deleteCustomField(actor: Actor, id: string): Promise<void> {
    const field = await this.prisma.customField.findUnique({ where: { id } });
    if (!field) throw new NotFoundException('Custom field not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.customField.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'custom_field.delete', entityType: 'CustomField', entityId: id, label: field.name });
    });
  }

  private async customFieldView(id: string): Promise<AdminCustomField> {
    const [field, categories] = await Promise.all([
      this.prisma.customField.findUniqueOrThrow({ where: { id } }),
      this.prisma.category.findMany({ select: { id: true, name: true } }),
    ]);
    return toCustomFieldView(field, new Map(categories.map((category) => [category.id, category.name])));
  }

  private async categoryView(id: string): Promise<AdminCategory> {
    const category = (await this.listCategories()).find((item) => item.id === id);
    if (!category) throw new NotFoundException('Category not found');
    return category;
  }

  /** A parent must exist and be top level. The browse menu has two levels, so a grandchild is refused. */
  private async validParent(parentId: string | null): Promise<string | null> {
    if (!parentId) return null;
    const parent = await this.prisma.category.findUnique({ where: { id: parentId } });
    if (!parent) throw new BadRequestException('The parent category does not exist');
    if (parent.parentId) throw new BadRequestException('Pick a top-level category. The browse menu has two levels.');
    return parentId;
  }
}

function toCustomFieldView(field: { id: string; name: string; type: CustomFieldType; required: boolean; helpText: string | null; options: string[]; categoryIds: string[] }, names: Map<string, string>): AdminCustomField {
  return {
    id: field.id,
    name: field.name,
    type: FIELD_TYPE_LABEL[field.type],
    required: field.required,
    helpText: field.helpText,
    options: field.options,
    categoryIds: field.categoryIds,
    categoryNames: field.categoryIds.length === 0 ? 'All categories' : field.categoryIds.map((id) => names.get(id) ?? 'Removed').join(', '),
    optionCount: field.options.length,
  };
}

function isNotFound(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2025';
}
