import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  Max,
  MaxLength,
  Min,
} from 'class-validator';

export enum ParcelSizeDto {
  SMALL = 'SMALL',
  MEDIUM = 'MEDIUM',
  LARGE = 'LARGE',
}

export class CreateListingDto {
  @IsString()
  @Length(3, 120)
  title!: string;

  @IsString()
  @Length(10, 2000)
  description!: string;

  @IsString()
  @IsNotEmpty()
  categoryId!: string;

  @IsOptional()
  @IsString()
  brandId?: string;

  @IsOptional()
  @IsString()
  sizeId?: string;

  @IsString()
  @IsNotEmpty()
  conditionId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  colour?: string;

  /** Asking price in kobo. Minimum ₦100. */
  @IsInt()
  @Min(10_000)
  @Max(100_000_000_000)
  priceKobo!: number;

  @IsInt()
  @Min(1)
  @Max(100_000)
  weightGrams!: number;

  @IsEnum(ParcelSizeDto)
  parcelSize!: ParcelSizeDto;

  /** Nigerian state where the item is. Shown on the listing. */
  @IsString()
  @Length(2, 60)
  state!: string;
}

export class UpdateListingDto {
  @IsOptional()
  @IsString()
  @Length(3, 120)
  title?: string;

  @IsOptional()
  @IsString()
  @Length(10, 2000)
  description?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  brandId?: string | null;

  @IsOptional()
  @IsString()
  sizeId?: string | null;

  @IsOptional()
  @IsString()
  conditionId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  colour?: string | null;

  @IsOptional()
  @IsInt()
  @Min(10_000)
  @Max(100_000_000_000)
  priceKobo?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(100_000)
  weightGrams?: number;

  @IsOptional()
  @IsEnum(ParcelSizeDto)
  parcelSize?: ParcelSizeDto;

  @IsOptional()
  @IsString()
  @Length(2, 60)
  state?: string;
}

export class SearchListingsDto {
  @IsOptional()
  @IsString()
  @MaxLength(100)
  q?: string;

  /** Nigerian state the item is in, exactly as listed (for example "Lagos"). */
  @IsOptional()
  @IsString()
  @MaxLength(60)
  state?: string;

  /** featured: Sokoni picks. boosted: paid promotions still running. */
  @IsOptional()
  @IsEnum(['featured', 'boosted'])
  section?: 'featured' | 'boosted';

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  conditionId?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  minPriceKobo?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  maxPriceKobo?: number;

  @IsOptional()
  @IsEnum(['newest', 'price_asc', 'price_desc'])
  sort?: 'newest' | 'price_asc' | 'price_desc';

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(50)
  take?: number;

  @IsOptional()
  @IsString()
  cursor?: string;
}
