import { Body, Controller, Get, HttpCode, Param, Patch, Post, Query } from '@nestjs/common';

import { CurrentUserId } from '../common/current-user.decorator.js';
import { CreateOrderDto, ListOrdersDto, ReviewDto, SetDeliveryDto } from './orders.dto.js';
import { OrdersService, type OrderDetailView, type OrderSummaryView } from './orders.service.js';

@Controller('orders')
export class OrdersController {
  constructor(private readonly orders: OrdersService) {}

  /** Starts a checkout for a listing, or for the buyer's accepted offer on it. */
  @Post()
  create(@CurrentUserId() buyerId: string, @Body() body: CreateOrderDto): Promise<OrderDetailView> {
    return this.orders.createOrder(buyerId, body);
  }

  /** `?role=buyer` for purchases, `?role=seller` for sales. */
  @Get()
  list(@CurrentUserId() userId: string, @Query() query: ListOrdersDto): Promise<OrderSummaryView[]> {
    return this.orders.listFor(userId, query.role);
  }

  @Get(':id')
  get(@CurrentUserId() userId: string, @Param('id') id: string): Promise<OrderDetailView> {
    return this.orders.getDetail(userId, id);
  }

  @Patch(':id/delivery')
  setDelivery(
    @CurrentUserId() buyerId: string,
    @Param('id') id: string,
    @Body() body: SetDeliveryDto,
  ): Promise<OrderDetailView> {
    return this.orders.setDelivery(buyerId, id, body);
  }

  @Post(':id/cancel')
  @HttpCode(200)
  cancel(@CurrentUserId() buyerId: string, @Param('id') id: string): Promise<OrderDetailView> {
    return this.orders.cancel(buyerId, id);
  }

  @Post(':id/confirm-delivery')
  @HttpCode(200)
  confirmDelivery(@CurrentUserId() buyerId: string, @Param('id') id: string): Promise<OrderDetailView> {
    return this.orders.confirmDelivery(buyerId, id);
  }

  @Post(':id/review')
  review(@CurrentUserId() buyerId: string, @Param('id') id: string, @Body() body: ReviewDto): Promise<OrderDetailView> {
    return this.orders.review(buyerId, id, body);
  }
}
