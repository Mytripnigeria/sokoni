import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthedRequest } from './auth-request.js';

/** The signed-in user's id, or undefined for a visitor. Use on @Public() routes that personalise their response. */
export const OptionalUserId = createParamDecorator((_data: unknown, context: ExecutionContext): string | undefined => {
  const request = context.switchToHttp().getRequest<AuthedRequest>();
  return request.user?.id;
});
