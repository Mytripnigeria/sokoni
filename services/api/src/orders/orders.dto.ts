import { IsIn, IsInt, IsNotEmpty, IsOptional, IsString, Length, Max, Min } from 'class-validator';

export class CreateOrderDto {
  @IsString()
  @IsNotEmpty()
  listingId!: string;

  /** The accepted offer to buy at. Without one, the buyer pays the listed price. */
  @IsOptional()
  @IsString()
  offerId?: string;
}

export class SetDeliveryDto {
  /** A quote from POST /shipping/quotes. */
  @IsString()
  @IsNotEmpty()
  shippingQuoteId!: string;
}

export class ReviewDto {
  @IsInt()
  @Min(1)
  @Max(5)
  rating!: number;

  @IsOptional()
  @IsString()
  @Length(0, 500)
  comment?: string;
}

export class ListOrdersDto {
  @IsIn(['buyer', 'seller'])
  role!: 'buyer' | 'seller';
}
