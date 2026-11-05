import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AuthedRequest } from './auth-request.js';

/** The id of the signed-in user, set by AuthGuard. */
export const CurrentUserId = createParamDecorator((_data: unknown, context: ExecutionContext): string => {
  const request = context.switchToHttp().getRequest<AuthedRequest>();
  return request.user.id;
});
