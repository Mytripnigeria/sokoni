import { IsInt, Max, Min } from 'class-validator';

export class MakeOfferDto {
  /** Proposed price in kobo. Must be at least ₦100 and no more than the listed price. */
  @IsInt()
  @Min(10_000)
  @Max(100_000_000_000)
  amountKobo!: number;
}
