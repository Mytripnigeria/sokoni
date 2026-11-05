import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import type { Address, SellerProfile, User } from '@prisma/client';

import { PrismaService } from '../prisma/prisma.service.js';
import type { AddressDto, SellerProfileDto, UpdateAddressDto, UpdateMeDto } from './users.dto.js';
import { normalisePhone } from './phone.js';

export interface MeView {
  id: string;
  email: string | null;
  fullName: string | null;
  phone: string | null;
  hasPhone: boolean;
  sellerProfile: { shopName: string; bio: string | null; pickupAddressId: string | null } | null;
}

export interface AddressView {
  id: string;
  label: string;
  isDefault: boolean;
  fullName: string;
  phone: string;
  street: string;
  landmark: string | null;
  lga: string;
  city: string;
  state: string;
}

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  async getMe(userId: string): Promise<MeView> {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { sellerProfile: true },
    });
    if (!user) throw new NotFoundException('User not found');
    return toMeView(user, user.sellerProfile);
  }

  async updateMe(userId: string, input: UpdateMeDto): Promise<MeView> {
    let phone: string | undefined;
    if (input.phone !== undefined) {
      const normalised = normalisePhone(input.phone);
      if (!normalised) throw new BadRequestException('Enter a Nigerian phone number, such as 0803 000 0000');
      phone = normalised;
    }

    try {
      const user = await this.prisma.user.update({
        where: { id: userId },
        data: { fullName: input.fullName, phone },
        include: { sellerProfile: true },
      });
      return toMeView(user, user.sellerProfile);
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictException('That phone number is already used by another account');
      throw error;
    }
  }

  async listAddresses(userId: string): Promise<AddressView[]> {
    const addresses = await this.prisma.address.findMany({
      where: { userId },
      orderBy: [{ isDefault: 'desc' }, { createdAt: 'asc' }],
    });
    return addresses.map(toAddressView);
  }

  async addAddress(userId: string, input: AddressDto): Promise<AddressView> {
    const phone = normalisePhone(input.phone);
    if (!phone) throw new BadRequestException('Enter a Nigerian phone number for the address');

    const created = await this.prisma.$transaction(async (tx) => {
      const existing = await tx.address.count({ where: { userId } });
      const makeDefault = input.isDefault === true || existing === 0;
      if (makeDefault) {
        await tx.address.updateMany({ where: { userId }, data: { isDefault: false } });
      }
      return tx.address.create({
        data: {
          userId,
          label: input.label,
          fullName: input.fullName,
          phone,
          street: input.street,
          landmark: input.landmark || null,
          lga: input.lga,
          city: input.city,
          state: input.state,
          isDefault: makeDefault,
        },
      });
    });
    return toAddressView(created);
  }

  /** Updates an address the user owns. Setting isDefault clears the flag on the user's other addresses. */
  async updateAddress(userId: string, addressId: string, input: UpdateAddressDto): Promise<AddressView> {
    await this.requireOwnedAddress(userId, addressId);
    let phone: string | undefined;
    if (input.phone !== undefined) {
      const normalised = normalisePhone(input.phone);
      if (!normalised) throw new BadRequestException('Enter a Nigerian phone number for the address');
      phone = normalised;
    }
    const updated = await this.prisma.$transaction(async (tx) => {
      if (input.isDefault === true) {
        await tx.address.updateMany({ where: { userId, NOT: { id: addressId } }, data: { isDefault: false } });
      }
      return tx.address.update({
        where: { id: addressId },
        data: {
          label: input.label,
          fullName: input.fullName,
          phone,
          street: input.street,
          landmark: input.landmark === undefined ? undefined : input.landmark || null,
          lga: input.lga,
          city: input.city,
          state: input.state,
          isDefault: input.isDefault,
        },
      });
    });
    return toAddressView(updated);
  }

  async deleteAddress(userId: string, addressId: string): Promise<void> {
    const address = await this.requireOwnedAddress(userId, addressId);
    await this.prisma.address.delete({ where: { id: address.id } });
  }

  async getSellerProfile(userId: string): Promise<SellerProfile | null> {
    return this.prisma.sellerProfile.findUnique({ where: { userId } });
  }

  /** Creates or updates the seller profile. Shipping needs a pickup address, which must belong to the seller. */
  async upsertSellerProfile(userId: string, input: SellerProfileDto): Promise<SellerProfile> {
    await this.requireOwnedAddress(userId, input.pickupAddressId);
    try {
      return await this.prisma.sellerProfile.upsert({
        where: { userId },
        create: {
          userId,
          shopName: input.shopName,
          bio: input.bio ?? null,
          pickupAddressId: input.pickupAddressId,
        },
        update: {
          shopName: input.shopName,
          bio: input.bio ?? null,
          pickupAddressId: input.pickupAddressId,
        },
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException('That address is already the pickup address for another shop');
      }
      throw error;
    }
  }

  /** Throws unless the seller has a pickup address on file, which listings need before they go live. */
  async requireSellerPickup(userId: string): Promise<Address> {
    const profile = await this.prisma.sellerProfile.findUnique({
      where: { userId },
      include: { pickupAddress: true },
    });
    if (!profile?.pickupAddress) {
      throw new UnprocessableEntityException('Set a shop name and pickup address before you list an item');
    }
    return profile.pickupAddress;
  }

  private async requireOwnedAddress(userId: string, addressId: string): Promise<Address> {
    const address = await this.prisma.address.findUnique({ where: { id: addressId } });
    if (!address || address.userId !== userId) throw new NotFoundException('Address not found');
    return address;
  }
}

export function toMeView(user: User, profile: SellerProfile | null): MeView {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    hasPhone: Boolean(user.phone),
    sellerProfile: profile
      ? { shopName: profile.shopName, bio: profile.bio, pickupAddressId: profile.pickupAddressId }
      : null,
  };
}

export function toAddressView(address: Address): AddressView {
  return {
    id: address.id,
    label: address.label,
    isDefault: address.isDefault,
    fullName: address.fullName,
    phone: address.phone,
    street: address.street,
    landmark: address.landmark,
    lga: address.lga,
    city: address.city,
    state: address.state,
  };
}

/** Prisma reports unique-constraint failures with code P2002. */
export function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: string }).code === 'P2002';
}
