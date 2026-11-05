import { IsNotEmpty, IsString } from 'class-validator';

export class QuoteRequestDto {
  @IsString()
  @IsNotEmpty()
  listingId!: string;

  /** One of the buyer's saved addresses. */
  @IsString()
  @IsNotEmpty()
  deliveryAddressId!: string;
}
