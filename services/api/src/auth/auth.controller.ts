import { Body, Controller, HttpCode, Post } from '@nestjs/common';

import { Public } from '../common/public.decorator.js';
import { AuthService, type SignInResult } from './auth.service.js';
import { EmailLoginDto, EmailSignUpDto, GoogleSignInDto } from './auth.dto.js';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  /** Exchanges a Google ID token for a Sokoni session token. */
  @Public()
  @Post('google')
  signInWithGoogle(@Body() body: GoogleSignInDto): Promise<SignInResult> {
    return this.auth.signInWithGoogle(body.idToken);
  }

  /** Creates an account with an email and password and returns a session. */
  @Public()
  @Post('signup')
  signUp(@Body() body: EmailSignUpDto): Promise<SignInResult> {
    return this.auth.signUpWithEmail(body);
  }

  /** Signs in with an email and password and returns a session. */
  @Public()
  @Post('login')
  @HttpCode(200)
  logIn(@Body() body: EmailLoginDto): Promise<SignInResult> {
    return this.auth.signInWithEmail(body.email, body.password);
  }
}
