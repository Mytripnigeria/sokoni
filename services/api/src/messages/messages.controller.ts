import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { SendMessageDto } from './messages.dto.js';
import { MessagesService, type ConversationView, type MessageView } from './messages.service.js';

@Controller()
export class MessagesController {
  constructor(private readonly messages: MessagesService) {}

  /** Opens the buyer's chat about a listing, or returns the existing one. */
  @Post('listings/:listingId/conversation')
  open(@CurrentUserId() buyerId: string, @Param('listingId') listingId: string): Promise<ConversationView> {
    return this.messages.openConversation(buyerId, listingId);
  }

  @Get('me/conversations')
  list(@CurrentUserId() userId: string): Promise<ConversationView[]> {
    return this.messages.listConversations(userId);
  }

  @Get('conversations/:id/messages')
  listMessages(
    @CurrentUserId() userId: string,
    @Param('id') id: string,
    @Query('before') before?: string,
  ): Promise<MessageView[]> {
    return this.messages.listMessages(userId, id, before);
  }

  @Post('conversations/:id/messages')
  send(@CurrentUserId() userId: string, @Param('id') id: string, @Body() body: SendMessageDto): Promise<MessageView> {
    return this.messages.sendMessage(userId, id, body.body);
  }
}
