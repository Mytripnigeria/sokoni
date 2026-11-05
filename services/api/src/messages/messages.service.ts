import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '@prisma/client';

import { ImageStorage } from '../listings/image-storage.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { initialsOf } from '../listings/listing.view.js';

const PAGE_SIZE = 50;

export interface ConversationView {
  id: string;
  listingId: string;
  listingTitle: string;
  listingImageUrl: string | null;
  counterparty: { id: string; name: string; initials: string };
  lastMessage: { body: string; fromMe: boolean; createdAt: string } | null;
  updatedAt: string;
}

export interface MessageView {
  id: string;
  body: string;
  fromMe: boolean;
  createdAt: string;
}

const conversationInclude = {
  listing: { include: { images: { orderBy: { position: 'asc' }, take: 1 } } },
  buyer: true,
  seller: true,
  messages: { orderBy: { createdAt: 'desc' }, take: 1 },
} satisfies Prisma.ConversationInclude;

type ConversationRecord = Prisma.ConversationGetPayload<{ include: typeof conversationInclude }>;

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: ImageStorage,
  ) {}

  /** Opens (or finds) the buyer's conversation about a listing. Only buyers start one. */
  async openConversation(buyerId: string, listingId: string): Promise<ConversationView> {
    const listing = await this.prisma.listing.findUnique({ where: { id: listingId } });
    if (!listing || listing.status === 'REMOVED' || listing.status === 'DRAFT') {
      throw new NotFoundException('Listing not found');
    }
    if (listing.sellerId === buyerId) throw new BadRequestException('You cannot message yourself about your own listing');

    const conversation = await this.prisma.conversation.upsert({
      where: { listingId_buyerId: { listingId, buyerId } },
      create: { listingId, buyerId, sellerId: listing.sellerId },
      update: {},
      include: conversationInclude,
    });
    return this.toView(conversation, buyerId);
  }

  async listConversations(userId: string): Promise<ConversationView[]> {
    const rows = await this.prisma.conversation.findMany({
      where: { OR: [{ buyerId: userId }, { sellerId: userId }] },
      include: conversationInclude,
      orderBy: { updatedAt: 'desc' },
    });
    return rows.map((row) => this.toView(row, userId));
  }

  /** Messages in a conversation, oldest first. Pass `before` (a message id) to load earlier pages. */
  async listMessages(userId: string, conversationId: string, before?: string): Promise<MessageView[]> {
    await this.requireParticipant(userId, conversationId);
    const rows = await this.prisma.message.findMany({
      where: { conversationId },
      orderBy: { createdAt: 'desc' },
      take: PAGE_SIZE,
      ...(before ? { cursor: { id: before }, skip: 1 } : {}),
    });
    return rows.reverse().map((message) => ({
      id: message.id,
      body: message.body,
      fromMe: message.senderId === userId,
      createdAt: message.createdAt.toISOString(),
    }));
  }

  async sendMessage(userId: string, conversationId: string, body: string): Promise<MessageView> {
    await this.requireParticipant(userId, conversationId);
    const trimmed = body.trim();
    if (!trimmed) throw new BadRequestException('Write a message before sending');

    const [message] = await this.prisma.$transaction([
      this.prisma.message.create({ data: { conversationId, senderId: userId, body: trimmed } }),
      this.prisma.conversation.update({ where: { id: conversationId }, data: { updatedAt: new Date() } }),
    ]);
    return {
      id: message.id,
      body: message.body,
      fromMe: true,
      createdAt: message.createdAt.toISOString(),
    };
  }

  private async requireParticipant(userId: string, conversationId: string) {
    const conversation = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conversation) throw new NotFoundException('Conversation not found');
    if (conversation.buyerId !== userId && conversation.sellerId !== userId) {
      throw new ForbiddenException('You are not part of this conversation');
    }
    return conversation;
  }

  private toView(conversation: ConversationRecord, viewerId: string): ConversationView {
    const other = conversation.buyerId === viewerId ? conversation.seller : conversation.buyer;
    const otherName = other.fullName ?? other.email ?? 'Sokoni user';
    const last = conversation.messages[0];
    const cover = conversation.listing.images[0];
    return {
      id: conversation.id,
      listingId: conversation.listingId,
      listingTitle: conversation.listing.title,
      listingImageUrl: cover ? this.storage.urlFor(cover.storageKey) : null,
      counterparty: { id: other.id, name: otherName, initials: initialsOf(otherName) },
      lastMessage: last
        ? { body: last.body, fromMe: last.senderId === viewerId, createdAt: last.createdAt.toISOString() }
        : null,
      updatedAt: conversation.updatedAt.toISOString(),
    };
  }
}
