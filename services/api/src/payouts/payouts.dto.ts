import { IsInt, IsNotEmpty, IsString, Matches, Max, Min } from 'class-validator';

export class AddBankAccountDto {
  @IsString()
  @IsNotEmpty()
  bankCode!: string;

  /** NUBAN: 10 digits. */
  @IsString()
  @Matches(/^\d{10}$/, { message: 'Account number must be 10 digits' })
  accountNumber!: string;
}

export class RequestPayoutDto {
  @IsString()
  @IsNotEmpty()
  bankAccountId!: string;

  /** Amount to withdraw, in kobo. The transfer fee is taken from this amount. */
  @IsInt()
  @Min(1)
  @Max(100_000_000_000)
  amountKobo!: number;
}
