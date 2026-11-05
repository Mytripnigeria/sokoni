import { BadRequestException, ConflictException, ForbiddenException, Inject, Injectable, NotFoundException } from '@nestjs/common';

import { FIELD_CIPHER } from '../crypto/crypto.module.js';
import type { FieldCipher } from '../crypto/field-cipher.js';
import { lockOrder, moveOrder } from '../orders/order-transitions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OpenDisputeDto, ReportDto, SellerVerificationDto } from '../admin/admin.dto.js';

export interface SellerVerificationView {
  id: string;
  idType: string;
  status: string;
  rejectionReason: string | null;
  submittedAt: string;
}

/** The customer side of trust and safety: reporting, seller verification, and opening disputes. */
@Injectable()
export class TrustService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(FIELD_CIPHER) private readonly cipher: FieldCipher,
  ) {}

  /** Reports one advertisement or one account. Staff see it in the reports queue. */
  async report(reporterId: string, input: ReportDto): Promise<{ id: string }> {
    if (Boolean(input.listingId) === Boolean(input.targetUserId)) {
      throw new BadRequestException('Report one advertisement or one account');
    }
    if (input.listingId) {
      const listing = await this.prisma.listing.findUnique({ where: { id: input.listingId } });
      if (!listing) throw new NotFoundException('Advertisement not found');
      if (listing.sellerId === reporterId) throw new BadRequestException('You cannot report your own advertisement');
    } else {
      if (input.targetUserId === reporterId) throw new BadRequestException('You cannot report yourself');
      if (!(await this.prisma.user.findUnique({ where: { id: input.targetUserId! } }))) throw new NotFoundException('Account not found');
    }
    const report = await this.prisma.report.create({
      data: {
        reporterId,
        listingId: input.listingId ?? null,
        targetUserId: input.targetUserId ?? null,
        reason: input.reason,
      },
    });
    return { id: report.id };
  }

  async verificationStatus(userId: string): Promise<SellerVerificationView | null> {
    const latest = await this.prisma.sellerVerification.findFirst({ where: { userId }, orderBy: { submittedAt: 'desc' } });
    return latest ? toVerificationView(latest) : null;
  }

  /** A seller sends their ID for review. Only the ID number is kept, encrypted. Approval is a staff decision. */
  async submitVerification(userId: string, input: SellerVerificationDto): Promise<SellerVerificationView> {
    const profile = await this.prisma.sellerProfile.findUnique({ where: { userId } });
    if (!profile) throw new BadRequestException('Set up your shop before you verify it');
    if (await this.prisma.sellerVerification.findFirst({ where: { userId, status: 'PENDING' } })) {
      throw new ConflictException('Your verification is already waiting for review');
    }
    const created = await this.prisma.sellerVerification.create({
      data: {
        userId,
        idType: input.idType,
        idNumberEnc: this.cipher.encrypt(input.idNumber.replace(/\s+/g, '')),
        bankAccountName: input.bankAccountName,
      },
    });
    return toVerificationView(created);
  }

  /** The buyer raises a problem after delivery. The order holds its money until staff settle the dispute. */
  async openDispute(buyerId: string, orderId: string, input: OpenDisputeDto): Promise<{ id: string }> {
    return this.prisma.$transaction(async (tx) => {
      const order = await lockOrder(tx, orderId);
      if (!order) throw new NotFoundException('Order not found');
      if (order.buyerId !== buyerId) throw new ForbiddenException('Only the buyer can open a dispute');
      if (order.status !== 'DELIVERED') throw new ConflictException('You can open a dispute once the item has been delivered');
      if (await tx.dispute.findFirst({ where: { orderId, status: 'OPEN' } })) {
        throw new ConflictException('A dispute is already open for this order');
      }
      const dispute = await tx.dispute.create({ data: { orderId, openedBy: 'BUYER', reason: input.reason, status: 'OPEN' } });
      await moveOrder(tx, order, 'DISPUTED', { type: 'BUYER', id: buyerId });
      return { id: dispute.id };
    });
  }
}

function toVerificationView(row: { id: string; idType: string; status: string; rejectionReason: string | null; submittedAt: Date }): SellerVerificationView {
  return { id: row.id, idType: row.idType, status: row.status, rejectionReason: row.rejectionReason, submittedAt: row.submittedAt.toISOString() };
}
