import { applyDecorators, SetMetadata, UseGuards } from '@nestjs/common';

import { ADMIN_PERMISSION, IS_ADMIN } from '../common/public.decorator.js';
import { AdminGuard } from './admin.guard.js';
import type { AdminPermission } from './permissions.js';

/** Marks a controller as staff-only. Requests need an admin session, checked by AdminGuard. */
export const AdminArea = () => applyDecorators(SetMetadata(IS_ADMIN, true), UseGuards(AdminGuard));

/** The permission a route needs. A route without one only needs an active staff account. */
export const Can = (permission: AdminPermission) => SetMetadata(ADMIN_PERMISSION, permission);
