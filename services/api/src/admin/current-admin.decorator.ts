import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { AdminRequest, AdminSession } from './admin.guard.js';

/** The signed-in staff member, set by AdminGuard. */
export const CurrentAdmin = createParamDecorator((_data: unknown, context: ExecutionContext): AdminSession => {
  return context.switchToHttp().getRequest<AdminRequest>().admin;
});
