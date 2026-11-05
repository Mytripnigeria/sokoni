import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsString, Length, MaxLength } from 'class-validator';

/** Pasted addresses often carry spaces. Trim before the email check. */
const trimmed = Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value));

export class GoogleSignInDto {
  /** The ID token from Google Sign-In on the device. In DEV_MOCKS mode, `dev:<email>|<name>`. */
  @IsString()
  @IsNotEmpty()
  idToken!: string;
}

export class EmailSignUpDto {
  @trimmed
  @IsEmail()
  @MaxLength(254)
  email!: string;

  /** At least 8 characters. Length is the only rule, which is what current guidance recommends. */
  @IsString()
  @Length(8, 128)
  password!: string;

  @IsString()
  @Length(2, 80)
  fullName!: string;
}

export class EmailLoginDto {
  @trimmed
  @IsEmail()
  @MaxLength(254)
  email!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(128)
  password!: string;
}
