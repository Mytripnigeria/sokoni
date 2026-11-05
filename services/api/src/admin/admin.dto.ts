import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsEmail,
  IsIn,
  IsInt,
  IsISO8601,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

const CUSTOM_FIELD_TYPES = ['TEXT', 'NUMBER', 'SELECT', 'MULTI_SELECT', 'YES_NO'] as const;
const ACCOUNT_STATUSES = ['ACTIVE', 'SUSPENDED', 'BANNED'] as const;

/**
 * Query string for the list screens. `status` takes a comma separated list, for example `PAID,IN_TRANSIT`.
 * The filter fields are read by the screen they belong to and ignored everywhere else.
 */
export class AdminListQuery {
  @IsOptional() @IsString() @MaxLength(200) status?: string;
  @IsOptional() @IsString() @MaxLength(200) q?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) pageSize?: number;
  @IsOptional() @IsString() @MaxLength(10) verified?: string;
  @IsOptional() @IsString() @MaxLength(10) hidden?: string;
  @IsOptional() @IsString() @MaxLength(10) reported?: string;
  @IsOptional() @IsString() @MaxLength(10) featured?: string;
  @IsOptional() @IsString() @MaxLength(20) type?: string;
  @IsOptional() @IsString() @MaxLength(2) maxRating?: string;
}

// --- Sign in and staff setup ---

export class AdminLoginDto {
  @IsEmail() @MaxLength(200) email!: string;
  @IsString() @MaxLength(200) password!: string;
}

export class AdminActivateDto {
  @IsString() setupToken!: string;
  @IsString() @MinLength(12) @MaxLength(200) password!: string;
}

// --- Catalogue ---

export class CategoryInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsString() parentId?: string | null;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class BrandInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class SizeInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(40) label?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(40) group?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(10_000) position?: number;
}

export class ConditionInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) rank?: number;
}

export class CustomFieldInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsIn(CUSTOM_FIELD_TYPES) type?: (typeof CUSTOM_FIELD_TYPES)[number];
  @IsOptional() @IsBoolean() required?: boolean;
  @IsOptional() @IsString() @MaxLength(400) helpText?: string | null;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) @MaxLength(80, { each: true }) options?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(500) @IsString({ each: true }) categoryIds?: string[];
}

// --- Locations and delivery regions ---

export class LocationInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(3) code?: string;
  @IsOptional() @IsBoolean() active?: boolean;
  @IsOptional() @IsBoolean() deliverable?: boolean;
  @IsOptional() @IsString() parentId?: string;
  @IsOptional() @IsString() deliveryRegionId?: string | null;
}

export class DeliveryRegionInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) name?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(100) @IsString({ each: true }) states?: string[];
  @IsOptional() @IsArray() @ArrayMaxSize(20) @IsString({ each: true }) couriers?: string[];
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) baseFeeKobo?: number;
  @IsOptional() @IsString() @MaxLength(80) etaText?: string;
  @IsOptional() @IsBoolean() active?: boolean;
}

// --- Listings and packages ---

export class FeatureListingDto {
  @IsBoolean() featured!: boolean;
}

export class ListingPackageInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(10_000) listingCredits?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(3650) durationDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) priceKobo?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class FeaturedPackageInput {
  @IsOptional() @IsString() @MinLength(1) @MaxLength(80) name?: string;
  @IsOptional() @IsString() @MinLength(1) @MaxLength(120) placement?: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(365) durationDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) priceKobo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(1000) slots?: number;
  @IsOptional() @IsBoolean() active?: boolean;
}

export class PlaceFeaturedDto {
  @IsString() listingId!: string;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(365) days?: number;
}

export class GrantUserPackageDto {
  @IsString() userId!: string;
  @IsString() listingPackageId!: string;
}

// --- Sellers, reviews and reports ---

export class AccountStatusDto {
  @IsIn(ACCOUNT_STATUSES) status!: (typeof ACCOUNT_STATUSES)[number];
}

export class VerifiedDto {
  @IsBoolean() verified!: boolean;
}

export class RejectVerificationDto {
  @IsString() @MinLength(3) @MaxLength(400) reason!: string;
}

export class HideReviewDto {
  @IsBoolean() hidden!: boolean;
}

export class ReportActionDto {
  @IsIn(['HIDE_LISTING', 'REMOVE_LISTING', 'SUSPEND_USER', 'NONE'] as const) action!: 'HIDE_LISTING' | 'REMOVE_LISTING' | 'SUSPEND_USER' | 'NONE';
  @IsOptional() @IsString() @MaxLength(400) note?: string;
}

export class NoteDto {
  @IsOptional() @IsString() @MaxLength(400) note?: string;
}

// --- Orders, disputes and money ---

export class ResolveDisputeDto {
  @IsIn(['BUYER', 'SELLER', 'PARTIAL'] as const) resolution!: 'BUYER' | 'SELLER' | 'PARTIAL';
  /** Required for a partial resolution: the part of the item price the seller gives back, in kobo. */
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) refundKobo?: number;
  @IsString() @MinLength(3) @MaxLength(400) note!: string;
}

export class RejectPayoutDto {
  @IsString() @MinLength(3) @MaxLength(400) reason!: string;
}

export class FeeSettingsDto {
  @IsOptional() @IsNumber() @Min(0) @Max(100) sellerCommissionPercent?: number;
  @IsOptional() @IsNumber() @Min(0) @Max(100) buyerProtectionPercent?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minimumProtectionFeeKobo?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(30) shipByDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(30) autoConfirmDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) @Max(90) payoutHoldDays?: number;
  @IsOptional() @Type(() => Number) @IsInt() @Min(0) minimumPayoutKobo?: number;
}

// --- Staff ---

export class StaffInviteDto {
  @IsString() @MinLength(2) @MaxLength(120) name!: string;
  @IsEmail() @MaxLength(200) email!: string;
  @IsString() @MaxLength(60) role!: string;
}

export class StaffUpdateDto {
  @IsOptional() @IsString() @MaxLength(60) role?: string;
  @IsOptional() @IsIn(['ACTIVE', 'DISABLED'] as const) status?: 'ACTIVE' | 'DISABLED';
}

export class RoleInput {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(60) name?: string;
  @IsOptional() @IsString() @MaxLength(240) description?: string;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @IsString({ each: true }) @MaxLength(60, { each: true }) permissions?: string[];
}

// --- Notifications ---

export class NotificationDto {
  @IsString() @MinLength(1) @MaxLength(60) title!: string;
  @IsString() @MinLength(1) @MaxLength(240) body!: string;
  @IsIn(['ALL_BUYERS', 'ALL_SELLERS', 'LAGOS_CUSTOMERS', 'UNVERIFIED_SELLERS', 'PAYOUT_RECIPIENTS'] as const)
  audience!: 'ALL_BUYERS' | 'ALL_SELLERS' | 'LAGOS_CUSTOMERS' | 'UNVERIFIED_SELLERS' | 'PAYOUT_RECIPIENTS';
  @IsIn(['PUSH', 'SMS', 'EMAIL'] as const) channel!: 'PUSH' | 'SMS' | 'EMAIL';
  @IsOptional() @IsISO8601() scheduledAt?: string;
  @IsOptional() @IsBoolean() draft?: boolean;
}

// --- Customer side: reports, seller verification and disputes ---

export class ReportDto {
  @IsOptional() @IsString() listingId?: string;
  @IsOptional() @IsString() targetUserId?: string;
  @IsString() @MinLength(3) @MaxLength(400) reason!: string;
}

export class SellerVerificationDto {
  @IsString() @MinLength(2) @MaxLength(60) idType!: string;
  @Matches(/^[0-9A-Za-z\-\s]{4,40}$/) idNumber!: string;
  @IsString() @MinLength(2) @MaxLength(120) bankAccountName!: string;
}

export class OpenDisputeDto {
  @IsString() @MinLength(10) @MaxLength(400) reason!: string;
}

