import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';
import { recordAudit } from './audit.js';
import type { DeliveryRegionInput, LocationInput } from './admin.dto.js';

export interface AdminCountry {
  id: string;
  name: string;
  code: string;
  active: boolean;
  stateCount: number;
}

export interface AdminState {
  id: string;
  name: string;
  countryName: string;
  cityCount: number;
  active: boolean;
}

export interface AdminCity {
  id: string;
  name: string;
  stateName: string;
  areaCount: number;
  active: boolean;
}

export interface AdminArea {
  id: string;
  name: string;
  cityName: string;
  stateName: string;
  deliveryZone: string;
  deliverable: boolean;
}

export interface AdminDeliveryRegion {
  id: string;
  name: string;
  states: string[];
  couriers: string[];
  baseFeeKobo: number;
  etaText: string;
  active: boolean;
}

type Actor = { id: string };

@Injectable()
export class AdminLocationsService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Countries ---

  async listCountries(): Promise<AdminCountry[]> {
    const countries = await this.prisma.country.findMany({ include: { _count: { select: { states: true } } }, orderBy: { name: 'asc' } });
    return countries.map((country) => ({ id: country.id, name: country.name, code: country.code, active: country.active, stateCount: country._count.states }));
  }

  async createCountry(actor: Actor, input: LocationInput): Promise<AdminCountry> {
    if (!input.name || !input.code) throw new BadRequestException('Give the country a name and a code');
    const code = input.code.toUpperCase();
    const country = await this.guardUnique(() =>
      this.prisma.$transaction(async (tx) => {
        const created = await tx.country.create({ data: { name: input.name!, code, active: input.active ?? true } });
        await recordAudit(tx, { actorId: actor.id, action: 'country.create', entityType: 'Country', entityId: created.id, label: created.name });
        return created;
      }),
      'A country with this code already exists',
    );
    return { id: country.id, name: country.name, code: country.code, active: country.active, stateCount: 0 };
  }

  async updateCountry(actor: Actor, id: string, input: LocationInput): Promise<AdminCountry> {
    const existing = await this.prisma.country.findUnique({ where: { id }, include: { _count: { select: { states: true } } } });
    if (!existing) throw new NotFoundException('Country not found');
    const updated = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.country.update({
            where: { id },
            data: { name: input.name, code: input.code?.toUpperCase(), active: input.active },
          });
          await recordAudit(tx, { actorId: actor.id, action: 'country.update', entityType: 'Country', entityId: id, label: row.name, details: { active: row.active } });
          return row;
        }),
      'A country with this code already exists',
    );
    return { id: updated.id, name: updated.name, code: updated.code, active: updated.active, stateCount: existing._count.states };
  }

  // --- States ---

  async listStates(): Promise<AdminState[]> {
    const states = await this.prisma.state.findMany({ include: { country: true, _count: { select: { cities: true } } }, orderBy: { name: 'asc' } });
    return states.map((state) => ({ id: state.id, name: state.name, countryName: state.country.name, cityCount: state._count.cities, active: state.active }));
  }

  async createState(actor: Actor, input: LocationInput): Promise<AdminState> {
    if (!input.name || !input.parentId) throw new BadRequestException('Give the state a name and a country');
    await this.requireRow(this.prisma.country.findUnique({ where: { id: input.parentId } }), 'Country not found');
    const state = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const created = await tx.state.create({ data: { name: input.name!, countryId: input.parentId!, active: input.active ?? true } });
          await recordAudit(tx, { actorId: actor.id, action: 'state.create', entityType: 'State', entityId: created.id, label: created.name });
          return created;
        }),
      'That state already exists in this country',
    );
    return this.stateView(state.id);
  }

  async updateState(actor: Actor, id: string, input: LocationInput): Promise<AdminState> {
    await this.requireRow(this.prisma.state.findUnique({ where: { id } }), 'State not found');
    await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.state.update({ where: { id }, data: { name: input.name, active: input.active } });
          await recordAudit(tx, { actorId: actor.id, action: 'state.update', entityType: 'State', entityId: id, label: row.name, details: { active: row.active } });
        }),
      'That state already exists in this country',
    );
    return this.stateView(id);
  }

  async deleteState(actor: Actor, id: string): Promise<void> {
    const state = await this.prisma.state.findUnique({ where: { id }, include: { _count: { select: { cities: true } } } });
    if (!state) throw new NotFoundException('State not found');
    if (state._count.cities > 0) throw new ConflictException('Remove its cities first, or switch the state off');
    await this.prisma.$transaction(async (tx) => {
      await tx.state.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'state.delete', entityType: 'State', entityId: id, label: state.name });
    });
  }

  // --- Cities ---

  async listCities(): Promise<AdminCity[]> {
    const cities = await this.prisma.city.findMany({ include: { state: true, _count: { select: { areas: true } } }, orderBy: { name: 'asc' } });
    return cities.map((city) => ({ id: city.id, name: city.name, stateName: city.state.name, areaCount: city._count.areas, active: city.active }));
  }

  async createCity(actor: Actor, input: LocationInput): Promise<AdminCity> {
    if (!input.name || !input.parentId) throw new BadRequestException('Give the city a name and a state');
    await this.requireRow(this.prisma.state.findUnique({ where: { id: input.parentId } }), 'State not found');
    const city = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const created = await tx.city.create({ data: { name: input.name!, stateId: input.parentId!, active: input.active ?? true } });
          await recordAudit(tx, { actorId: actor.id, action: 'city.create', entityType: 'City', entityId: created.id, label: created.name });
          return created;
        }),
      'That city already exists in this state',
    );
    return this.cityView(city.id);
  }

  async updateCity(actor: Actor, id: string, input: LocationInput): Promise<AdminCity> {
    await this.requireRow(this.prisma.city.findUnique({ where: { id } }), 'City not found');
    await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.city.update({ where: { id }, data: { name: input.name, active: input.active } });
          await recordAudit(tx, { actorId: actor.id, action: 'city.update', entityType: 'City', entityId: id, label: row.name, details: { active: row.active } });
        }),
      'That city already exists in this state',
    );
    return this.cityView(id);
  }

  async deleteCity(actor: Actor, id: string): Promise<void> {
    const city = await this.prisma.city.findUnique({ where: { id }, include: { _count: { select: { areas: true } } } });
    if (!city) throw new NotFoundException('City not found');
    if (city._count.areas > 0) throw new ConflictException('Remove its areas first, or switch the city off');
    await this.prisma.$transaction(async (tx) => {
      await tx.city.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'city.delete', entityType: 'City', entityId: id, label: city.name });
    });
  }

  // --- Areas ---

  async listAreas(): Promise<AdminArea[]> {
    const areas = await this.prisma.area.findMany({
      include: { city: { include: { state: true } }, deliveryRegion: true },
      orderBy: { name: 'asc' },
    });
    return areas.map((area) => ({
      id: area.id,
      name: area.name,
      cityName: area.city.name,
      stateName: area.city.state.name,
      deliveryZone: area.deliveryRegion?.name ?? '',
      deliverable: area.deliverable,
    }));
  }

  async createArea(actor: Actor, input: LocationInput): Promise<AdminArea> {
    if (!input.name || !input.parentId) throw new BadRequestException('Give the area a name and a city');
    await this.requireRow(this.prisma.city.findUnique({ where: { id: input.parentId } }), 'City not found');
    const area = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const created = await tx.area.create({
            data: {
              name: input.name!,
              cityId: input.parentId!,
              deliveryRegionId: input.deliveryRegionId ?? null,
              deliverable: input.deliverable ?? true,
            },
          });
          await recordAudit(tx, { actorId: actor.id, action: 'area.create', entityType: 'Area', entityId: created.id, label: created.name });
          return created;
        }),
      'That area already exists in this city',
    );
    return this.areaView(area.id);
  }

  async updateArea(actor: Actor, id: string, input: LocationInput): Promise<AdminArea> {
    await this.requireRow(this.prisma.area.findUnique({ where: { id } }), 'Area not found');
    await this.prisma.$transaction(async (tx) => {
      const row = await tx.area.update({
        where: { id },
        data: { name: input.name, deliverable: input.deliverable, deliveryRegionId: input.deliveryRegionId },
      });
      await recordAudit(tx, { actorId: actor.id, action: 'area.update', entityType: 'Area', entityId: id, label: row.name, details: { deliverable: row.deliverable } });
    });
    return this.areaView(id);
  }

  async deleteArea(actor: Actor, id: string): Promise<void> {
    const area = await this.prisma.area.findUnique({ where: { id } });
    if (!area) throw new NotFoundException('Area not found');
    await this.prisma.$transaction(async (tx) => {
      await tx.area.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'area.delete', entityType: 'Area', entityId: id, label: area.name });
    });
  }

  // --- Delivery regions ---

  async listDeliveryRegions(): Promise<AdminDeliveryRegion[]> {
    const regions = await this.prisma.deliveryRegion.findMany({ orderBy: { name: 'asc' } });
    return regions.map(toRegionView);
  }

  async createDeliveryRegion(actor: Actor, input: DeliveryRegionInput): Promise<AdminDeliveryRegion> {
    if (!input.name || input.baseFeeKobo === undefined || !input.etaText) {
      throw new BadRequestException('Give the region a name, a base fee and a delivery time');
    }
    const region = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const created = await tx.deliveryRegion.create({
            data: {
              name: input.name!,
              states: input.states ?? [],
              couriers: input.couriers ?? [],
              baseFeeKobo: BigInt(input.baseFeeKobo!),
              etaText: input.etaText!,
              active: input.active ?? true,
            },
          });
          await recordAudit(tx, { actorId: actor.id, action: 'delivery_region.create', entityType: 'DeliveryRegion', entityId: created.id, label: created.name });
          return created;
        }),
      'A delivery region with this name already exists',
    );
    return toRegionView(region);
  }

  async updateDeliveryRegion(actor: Actor, id: string, input: DeliveryRegionInput): Promise<AdminDeliveryRegion> {
    await this.requireRow(this.prisma.deliveryRegion.findUnique({ where: { id } }), 'Delivery region not found');
    const region = await this.guardUnique(
      () =>
        this.prisma.$transaction(async (tx) => {
          const row = await tx.deliveryRegion.update({
            where: { id },
            data: {
              name: input.name,
              states: input.states,
              couriers: input.couriers,
              baseFeeKobo: input.baseFeeKobo === undefined ? undefined : BigInt(input.baseFeeKobo),
              etaText: input.etaText,
              active: input.active,
            },
          });
          await recordAudit(tx, { actorId: actor.id, action: 'delivery_region.update', entityType: 'DeliveryRegion', entityId: id, label: row.name, details: { active: row.active } });
          return row;
        }),
      'A delivery region with this name already exists',
    );
    return toRegionView(region);
  }

  async deleteDeliveryRegion(actor: Actor, id: string): Promise<void> {
    const region = await this.prisma.deliveryRegion.findUnique({ where: { id }, include: { _count: { select: { areas: true } } } });
    if (!region) throw new NotFoundException('Delivery region not found');
    if (region._count.areas > 0) throw new ConflictException('Areas still use this region. Switch the region off instead.');
    await this.prisma.$transaction(async (tx) => {
      await tx.deliveryRegion.delete({ where: { id } });
      await recordAudit(tx, { actorId: actor.id, action: 'delivery_region.delete', entityType: 'DeliveryRegion', entityId: id, label: region.name });
    });
  }

  private async stateView(id: string): Promise<AdminState> {
    const state = (await this.listStates()).find((item) => item.id === id);
    if (!state) throw new NotFoundException('State not found');
    return state;
  }

  private async cityView(id: string): Promise<AdminCity> {
    const city = (await this.listCities()).find((item) => item.id === id);
    if (!city) throw new NotFoundException('City not found');
    return city;
  }

  private async areaView(id: string): Promise<AdminArea> {
    const area = (await this.listAreas()).find((item) => item.id === id);
    if (!area) throw new NotFoundException('Area not found');
    return area;
  }

  private async requireRow<T>(lookup: Promise<T | null>, message: string): Promise<T> {
    const row = await lookup;
    if (!row) throw new NotFoundException(message);
    return row;
  }

  /** Turns a unique-constraint failure into a readable conflict. Any other error passes through. */
  private async guardUnique<T>(write: () => Promise<T>, message: string): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException(message);
      throw error;
    }
  }
}

export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}

function toRegionView(region: { id: string; name: string; states: string[]; couriers: string[]; baseFeeKobo: bigint; etaText: string; active: boolean }): AdminDeliveryRegion {
  return {
    id: region.id,
    name: region.name,
    states: region.states,
    couriers: region.couriers,
    baseFeeKobo: Number(region.baseFeeKobo),
    etaText: region.etaText,
    active: region.active,
  };
}
